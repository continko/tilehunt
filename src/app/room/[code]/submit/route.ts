import { NextResponse } from "next/server";
import { z } from "zod";
import { generateBoard } from "@/lib/game/board";
import { scoreWord } from "@/lib/game/validator";
import { getServerDictionary } from "@/lib/dict/serverDict";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const SubmitSchema = z.object({
  seed: z.string().min(1).max(128),
  playerId: z.string().min(1).max(64),
  playerName: z.string().min(1).max(24).default("Player"),
  words: z.array(z.string().min(3).max(16)).max(300),
});

function canFormWordOnBoard(board: string, word: string, size = 4): boolean {
  const target = word.toUpperCase();
  const used = new Uint8Array(size * size);

  function dfs(idx: number, pos: number): boolean {
    if (pos === target.length) return true;
    const r = Math.floor(idx / size);
    const c = idx % size;

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;

        const nIdx = nr * size + nc;
        if (used[nIdx]) continue;
        if (board[nIdx] !== target[pos]) continue;

        used[nIdx] = 1;
        if (dfs(nIdx, pos + 1)) return true;
        used[nIdx] = 0;
      }
    }
    return false;
  }

  for (let i = 0; i < board.length; i++) {
    if (board[i] === target[0]) {
      used[i] = 1;
      if (dfs(i, 1)) return true;
      used[i] = 0;
    }
  }
  return false;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const roomCode = code.toUpperCase();

  const parsed = SubmitSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const { seed, playerId, playerName, words } = parsed.data;
  const board = generateBoard(seed, "en");
  const dict = await getServerDictionary();

  const unique = Array.from(new Set(words.map((w) => w.trim().toUpperCase())));
  const validWords: { word: string; points: number }[] = [];

  for (const word of unique) {
    if (word.length < 3 || !/^[A-Z]+$/.test(word)) continue;
    if (!dict.has(word)) continue;
    if (!canFormWordOnBoard(board, word)) continue;
    validWords.push({ word, points: scoreWord(word.length) });
  }

  const totalScore = validWords.reduce((sum, item) => sum + item.points, 0);
  const bestWord =
    [...validWords].sort((a, b) => b.points - a.points)[0]?.word ?? null;

  try {
    const supabase = getSupabaseAdmin();

    const { data: match, error: matchErr } = await supabase
      .from("matches")
      .upsert(
        {
          room_code: roomCode,
          seed,
          mode: "live_1v1",
          dict_lang: "en",
          duration_sec: 80,
          status: "finished",
        },
        { onConflict: "seed" }
      )
      .select("id")
      .single();

    if (!matchErr && match) {
      await supabase.from("match_results").upsert(
        {
          match_id: match.id,
          player_id: playerId,
          player_name: playerName,
          score: totalScore,
          words_count: validWords.length,
          best_word: bestWord,
          words_json: validWords,
        },
        { onConflict: "match_id,player_id" }
      );
    }
  } catch (err) {
    console.error("Failed to persist match result:", err);
  }

  return NextResponse.json({
    score: totalScore,
    wordsCount: validWords.length,
    words: validWords,
  });
}