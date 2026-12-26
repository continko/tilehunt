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

function canBuildWordFromBoard(board: string, word: string): boolean {
  const counts = new Map<string, number>();
  for (const ch of board.toUpperCase()) {
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }

  for (const ch of word.toUpperCase()) {
    const remaining = counts.get(ch) ?? 0;
    if (remaining <= 0) return false;
    counts.set(ch, remaining - 1);
  }

  return true;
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

  let dict: Set<string>;
  try {
    dict = await getServerDictionary();
  } catch (err) {
    console.error("Failed to load server dictionary:", err);
    return NextResponse.json(
      { error: "Dictionary unavailable" },
      { status: 500 }
    );
  }

  const unique = Array.from(new Set(words.map((w) => w.trim().toUpperCase())));
  const validWords: { word: string; points: number }[] = [];

  for (const word of unique) {
    if (word.length < 3 || !/^[A-Z]+$/.test(word)) continue;
    if (!dict.has(word)) continue;
    if (!canBuildWordFromBoard(board, word)) continue;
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