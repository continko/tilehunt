"use client";

import { useEffect, useMemo, useRef, useState, useCallback, Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { BoardGrid } from "@/components/game/BoardGrid";
import { generateBoard } from "@/lib/game/board";
import { scoreWord } from "@/lib/game/validator";
import { loadLocalDictionary } from "@/lib/dict/localDict";
import { useRoomChannel, type VerifiedWord } from "@/lib/realtime/useRoomChannel";
import { usePlayer } from "@/lib/player/usePlayer";
import type { WordEntry } from "@/lib/game/types";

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

function RoomContent() {
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const code = (params.code ?? "ROOM1").trim().toUpperCase();
  const isHost = searchParams.get("host") === "1";

  const { playerId, playerName } = usePlayer();
  const displayName = playerName || (isHost ? "Host" : "Challenger");

  const [dict, setDict] = useState<Set<string> | null>(null);
  const [found, setFound] = useState<WordEntry[]>([]);
  const [verifiedWords, setVerifiedWords] = useState<VerifiedWord[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<string>("Loading dictionary...");

  const submittedForSeedRef = useRef<string | null>(null);
  const prevPhaseRef = useRef<string>("waiting");
  const prevSeedRef = useRef<string>("");

  const { connected, room, setRoom, opponent, startMatch, sendScoreUpdate, sendFinished } =
    useRoomChannel(code, isHost, displayName);

  const board = useMemo(() => generateBoard(room.seed, "en"), [room.seed]);
  const myScore = found.reduce((sum, w) => sum + w.points, 0);

  useEffect(() => {
    let active = true;
    loadLocalDictionary()
      .then((words) => {
        if (!active) return;
        setDict(words);
        setStatus("Ready");
      })
      .catch(() => {
        if (!active) return;
        setDict(null);
        setStatus("Dictionary unavailable");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);

  // Re-announce presence/score when connection or opponent changes so both sides stay in sync
  useEffect(() => {
    if (!connected) return;
    const isDone = room.phase === "finished";
    sendScoreUpdate(myScore, found.length, isDone);
  }, [connected, opponent?.clientId, room.phase, myScore, found.length, sendScoreUpdate]);

  const countdownSec = room.startsAt ? Math.max(0, Math.ceil((room.startsAt - now) / 1000)) : 0;
  const timeLeftSec = room.endsAt ? Math.max(0, Math.ceil((room.endsAt - now) / 1000)) : 0;

  // Reset local round state when a new match/seed starts (including rematch)
  useEffect(() => {
    const seedChanged = prevSeedRef.current !== "" && prevSeedRef.current !== room.seed;
    const movedToCountdown = prevPhaseRef.current !== "countdown" && room.phase === "countdown";

    if (seedChanged || movedToCountdown) {
      setFound([]);
      setVerifiedWords(null);
      setSubmitting(false);
      submittedForSeedRef.current = null;
      setStatus("New round ready");
    }

    prevSeedRef.current = room.seed;
    prevPhaseRef.current = room.phase;
  }, [room.seed, room.phase]);

  useEffect(() => {
    if (room.phase === "countdown" && room.startsAt && now >= room.startsAt) {
      setRoom((prev) => ({ ...prev, phase: "playing" }));
    }
    if (room.phase === "playing" && room.endsAt && now >= room.endsAt) {
      setRoom((prev) => ({ ...prev, phase: "finished" }));
    }
  }, [now, room.phase, room.startsAt, room.endsAt, setRoom]);

  const submitRound = useCallback(async () => {
    if (submittedForSeedRef.current === room.seed) return;
    submittedForSeedRef.current = room.seed;
    setSubmitting(true);

    const wordsToVerify = found.map((w) => w.word);
    const fallbackScore = found.reduce((sum, w) => sum + w.points, 0);

    try {
      const res = await fetch(`/api/room/${code}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seed: room.seed,
          playerId: playerId || "anon",
          playerName: displayName,
          words: wordsToVerify,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          score: number;
          wordsCount: number;
          words: VerifiedWord[];
        };
        setVerifiedWords(data.words);
        sendFinished(data.score, data.wordsCount, data.words);
        setSubmitting(false);
        return;
      }
    } catch {
      // fallback if API request fails
    }

    const fallbackWords = found.map((w) => ({ word: w.word, points: w.points }));
    setVerifiedWords(fallbackWords);
    sendFinished(fallbackScore, found.length, fallbackWords);
    setSubmitting(false);
  }, [code, displayName, found, playerId, room.seed, sendFinished]);

  useEffect(() => {
    if (room.phase === "finished" && submittedForSeedRef.current !== room.seed) {
      submitRound();
    }
  }, [room.phase, room.seed, submitRound]);

  const handleSubmitWord = useCallback(
    (rawWord: string) => {
      if (room.phase !== "playing" || !dict) return;

      const word = rawWord.trim().toUpperCase();
      if (word.length < 3 || !/^[A-Z]+$/.test(word)) {
        setStatus("Min. 3 letters");
        return;
      }
      if (!canBuildWordFromBoard(board, word)) {
        setStatus(`${word} cannot be built from board`);
        return;
      }
      if (found.some((w) => w.word === word)) {
        setStatus(`${word} already found`);
        return;
      }
      if (!dict.has(word)) {
        setStatus(`${word} not in dictionary`);
        return;
      }

      const points = scoreWord(word.length);
      const next = [{ word, points }, ...found];
      const nextScore = next.reduce((sum, w) => sum + w.points, 0);
      setFound(next);
      setStatus(`+${points} for ${word}`);
      sendScoreUpdate(nextScore, next.length, false);
    },
    [room.phase, dict, board, found, sendScoreUpdate]
  );

  const copyInvite = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("host");
    await navigator.clipboard.writeText(url.toString());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleStartOrRematch = () => {
    setFound([]);
    setVerifiedWords(null);
    setSubmitting(false);
    submittedForSeedRef.current = null;
    startMatch(80);
  };

  const canPlay = room.phase === "playing" && Boolean(dict);
  const finalMyScore = verifiedWords
    ? verifiedWords.reduce((sum, w) => sum + w.points, 0)
    : myScore;
  const oppWordsSet = new Set((opponent?.words ?? []).map((w) => w.word));
  const myWordsList = verifiedWords ?? found;

  return (
    <main className="mx-auto max-w-md min-h-dvh px-3.5 sm:px-4 py-5 sm:py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="text-sm text-[var(--text-muted)] hover:text-[var(--text-main)] transition"
        >
          ← Home
        </Link>
        <div className="text-xs font-mono text-[var(--accent-bright)]">
          ROOM: {code} {connected ? "• LIVE" : "• ..."}
        </div>
        <button
          type="button"
          onClick={copyInvite}
          className="px-3 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition cursor-pointer"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>

      <section className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-accent)]">
          <div className="text-[11px] uppercase tracking-wider text-[var(--accent-bright)]">
            {displayName} (You)
          </div>
          <div className="text-2xl font-extrabold text-[var(--text-main)]">{finalMyScore}</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {myWordsList.length} words
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            {opponent ? opponent.name : "Opponent"}
          </div>
          <div className="text-2xl font-extrabold text-[var(--text-main)]">
            {opponent ? opponent.score : "—"}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {opponent
              ? opponent.done
                ? "Finished"
                : `${opponent.wordsCount} words`
              : "Waiting..."}
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm">
        <span className="text-[var(--text-muted)] truncate">
          {room.phase === "waiting" &&
            (opponent ? "Opponent joined — ready to start" : "Waiting to start")}
          {room.phase === "countdown" && `Starting in ${countdownSec}s`}
          {room.phase === "playing" && status}
          {room.phase === "finished" && (submitting ? "Verifying words..." : "Round finished")}
        </span>
        <span className="font-mono font-bold text-[var(--accent-bright)] shrink-0 ml-2">
          {Math.floor(timeLeftSec / 60)}:{String(timeLeftSec % 60).padStart(2, "0")}
        </span>
      </div>

      {room.phase === "waiting" && (
        <button
          type="button"
          onClick={handleStartOrRematch}
          disabled={!opponent}
          className="w-full py-3.5 rounded-xl font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white shadow-[0_0_24px_var(--tile-active-glow)] disabled:opacity-45 transition cursor-pointer"
        >
          {opponent ? "Start 1v1 Match" : "Waiting for opponent to join..."}
        </button>
      )}

      <BoardGrid
        board={board}
        disabled={!canPlay}
        onSubmitPath={() => {}}
        onSubmitWord={handleSubmitWord}
      />

      {room.phase === "finished" && (
        <section className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-accent)] space-y-3">
          <div className="text-center font-extrabold text-lg text-[var(--text-main)]">
            {!opponent?.done
              ? "Waiting for opponent to finish..."
              : finalMyScore > opponent.score
                ? "You won!"
                : finalMyScore < opponent.score
                  ? "You lost"
                  : "Draw"}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {myWordsList.map((item) => {
              const uniqueToMe = opponent?.done && !oppWordsSet.has(item.word);
              return (
                <span
                  key={item.word}
                  className={`px-2.5 py-1 rounded-lg text-xs border ${
                    uniqueToMe
                      ? "bg-[var(--tile-active-bg)] border-[var(--border-accent)] text-white"
                      : "bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-main)]"
                  }`}
                >
                  {item.word} +{item.points}
                </span>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleStartOrRematch}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white transition cursor-pointer"
          >
            Rematch (new board)
          </button>
        </section>
      )}
    </main>
  );
}

export default function RoomPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-4 py-12 text-center text-sm text-[var(--text-muted)]">
          Loading room...
        </main>
      }
    >
      <RoomContent />
    </Suspense>
  );
}