"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BoardGrid } from "@/components/game/BoardGrid";
import { loadLocalDictionary } from "@/lib/dict/localDict";
import { generateBoard, makeRoomCode } from "@/lib/game/board";
import type { WordEntry } from "@/lib/game/types";
import { scoreWord } from "@/lib/game/validator";
import { usePlayer } from "@/lib/player/usePlayer";

const ROUND_SECONDS = 90;
const INITIAL_SEED = "SOLO01";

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

export default function PlayPage() {
  const { playerName, hasNickname, hydrated, updateName } = usePlayer();

  const [nicknameDraft, setNicknameDraft] = useState("");
  const [seed, setSeed] = useState<string>(INITIAL_SEED);
  const [phase, setPhase] = useState<"ready" | "playing" | "finished">("ready");
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [found, setFound] = useState<WordEntry[]>([]);
  const [status, setStatus] = useState<string>("Loading /dicts/en.txt...");
  const [dictionary, setDictionary] = useState<Set<string> | null>(null);
  const [dictError, setDictError] = useState<string | null>(null);

  const savedForSeedRef = useRef<string | null>(null);

  const board = useMemo(() => generateBoard(seed, "en"), [seed]);

  useEffect(() => {
    setSeed(makeRoomCode(5));
  }, []);

  useEffect(() => {
    if (playerName && !nicknameDraft) {
      setNicknameDraft(playerName);
    }
  }, [playerName, nicknameDraft]);

  useEffect(() => {
    let active = true;

    loadLocalDictionary()
      .then((words) => {
        if (!active) return;
        setDictionary(words);
        setDictError(null);
        setStatus("Type or tap words (3+ letters) and hit Send.");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setDictionary(null);
        setDictError(
          err instanceof Error ? err.message : "Failed to load /dicts/en.txt"
        );
        setStatus("Dictionary unavailable.");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    if (secondsLeft <= 0) {
      setPhase("finished");
      setStatus("Time is up!");
      return;
    }

    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft]);

  const totalScore = useMemo(
    () => found.reduce((sum, item) => sum + item.points, 0),
    [found]
  );

  useEffect(() => {
    if (phase !== "finished") return;
    if (savedForSeedRef.current === seed) return;
    savedForSeedRef.current = seed;
  }, [phase, seed]);

  const startRound = useCallback(
    (nextSeed?: string) => {
      if (!hasNickname) return;
      savedForSeedRef.current = null;
      if (nextSeed) {
        setSeed(nextSeed);
      }
      setFound([]);
      setSecondsLeft(ROUND_SECONDS);
      setPhase("playing");
      setStatus(
        dictionary
          ? "Go! Type or tap words before the timer hits 0."
          : "Waiting for /dicts/en.txt to load..."
      );
    },
    [dictionary, hasNickname]
  );

  const newBoard = useCallback(() => {
    if (!hasNickname) return;
    const freshSeed = makeRoomCode(5);
    savedForSeedRef.current = null;
    setSeed(freshSeed);
    setFound([]);
    setSecondsLeft(ROUND_SECONDS);
    setPhase("ready");
    setStatus("New board ready. Hit Start Round.");
  }, [hasNickname]);

  const handleSubmitWord = useCallback(
    (rawWord: string) => {
      if (phase !== "playing") return;
      if (!dictionary || dictionary.size === 0) {
        setStatus("Dictionary still loading — word not submitted.");
        return;
      }

      const word = rawWord.trim().toUpperCase();
      if (word.length < 3 || !/^[A-Z]+$/.test(word)) {
        setStatus("Words need at least 3 letters.");
        return;
      }

      if (!canBuildWordFromBoard(board, word)) {
        setStatus(`${word} cannot be built from this board.`);
        return;
      }

      if (found.some((item) => item.word === word)) {
        setStatus(`${word} is already on your list.`);
        return;
      }

      if (!dictionary.has(word)) {
        setStatus(`${word} is not in /dicts/en.txt.`);
        return;
      }

      const points = scoreWord(word.length);
      setFound((prev) => [{ word, points }, ...prev]);
      setStatus(`+${points} for ${word}`);
    },
    [phase, board, found, dictionary]
  );

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nicknameDraft.trim();
    if (cleaned.length < 2) return;
    updateName(cleaned);
  };

  if (hydrated && !hasNickname) {
    return (
      <main className="mx-auto w-full max-w-md min-h-dvh px-4 py-14 pb-[max(3.5rem,env(safe-area-inset-bottom))] space-y-6">
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-[var(--text-main)]">
              Set your nickname first
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Enter at least 2 characters to unlock Solo practice.
            </p>
          </div>

          <form onSubmit={handleSaveNickname} className="space-y-3">
            <input
              value={nicknameDraft}
              onChange={(e) => setNicknameDraft(e.target.value)}
              placeholder="e.g. Alex, Maya..."
              maxLength={20}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm text-[var(--text-main)] focus:outline-none focus:border-[var(--border-accent)]"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={nicknameDraft.trim().length < 2}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white transition cursor-pointer disabled:opacity-45"
              >
                Save &amp; continue
              </button>
              <Link
                href="/"
                className="px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-elevated)] text-[var(--text-main)] border border-[var(--border-subtle)] transition"
              >
                Home
              </Link>
            </div>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-lg min-h-dvh px-3.5 sm:px-4 py-5 sm:py-8 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text-main)] truncate">
            Solo Practice
          </h1>
          <p className="text-xs text-[var(--text-muted)] font-mono truncate">
            Seed {seed} · {playerName || "Player"}
            {dictionary ? ` · ${dictionary.size.toLocaleString()} words` : ""}
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Link
            href="/leaderboard"
            className="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition"
          >
            Leaderboard
          </Link>
          <Link
            href="/"
            className="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition"
          >
            ← Home
          </Link>
        </div>
      </div>

      {dictError && (
        <div className="px-3.5 py-2.5 rounded-xl text-xs bg-amber-500/10 border border-amber-500/40 text-amber-300">
          {dictError}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase text-[var(--text-muted)]">Score</div>
          <div className="text-xl font-extrabold text-[var(--accent-bright)]">
            {totalScore}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase text-[var(--text-muted)]">Words</div>
          <div className="text-xl font-extrabold text-[var(--text-main)]">
            {found.length}
          </div>
        </div>
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase text-[var(--text-muted)]">Time</div>
          <div className="text-xl font-extrabold text-[var(--text-main)]">
            {secondsLeft}s
          </div>
        </div>
      </div>

      <BoardGrid
        board={board}
        disabled={phase !== "playing" || !dictionary}
        onSubmitPath={() => {}}
        onSubmitWord={handleSubmitWord}
      />

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <p className="text-xs text-[var(--text-muted)] min-w-0 flex-1 truncate">
          {status}
        </p>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={newBoard}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition cursor-pointer"
          >
            New Board
          </button>
          <button
            type="button"
            onClick={() => startRound()}
            disabled={!dictionary}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white transition cursor-pointer disabled:opacity-45"
          >
            {phase === "playing" ? "Restart" : "Start Round"}
          </button>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
        <div className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
          Found words
        </div>
        {found.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No words found yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {found.map((item) => (
              <span
                key={item.word}
                className="px-2.5 py-1 rounded-lg text-xs font-mono bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-main)]"
              >
                {item.word}{" "}
                <span className="text-[var(--accent-bright)]">+{item.points}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}