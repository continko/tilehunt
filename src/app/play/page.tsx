"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import Link from "next/link";
import { BoardGrid } from "@/components/game/BoardGrid";
import { generateBoard, makeRoomCode } from "@/lib/game/board";
import { isValidPath, scoreWord, wordFromPath } from "@/lib/game/validator";
import { loadLocalDictionary } from "@/lib/dict/localDict";
import type { WordEntry } from "@/lib/game/types";

const ROUND_DURATION = 80;

export default function PlayPage() {
  const [seed, setSeed] = useState(() => `solo-${makeRoomCode(6)}`);
  const [dict, setDict] = useState<Set<string> | null>(null);
  const [found, setFound] = useState<WordEntry[]>([]);
  const [timeLeft, setTimeLeft] = useState(ROUND_DURATION);
  const [phase, setPhase] = useState<"ready" | "playing" | "finished">("ready");
  const [feedback, setFeedback] = useState<string | null>(null);

  const board = useMemo(() => generateBoard(seed, "en"), [seed]);
  const totalScore = found.reduce((sum, item) => sum + item.points, 0);

  useEffect(() => {
    loadLocalDictionary().then(setDict);
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    if (timeLeft <= 0) {
      setPhase("finished");
      return;
    }

    const id = window.setTimeout(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(id);
  }, [phase, timeLeft]);

  const startRound = useCallback(() => {
    setFound([]);
    setFeedback(null);
    setTimeLeft(ROUND_DURATION);
    setPhase("playing");
  }, []);

  const newBoard = useCallback(() => {
    setSeed(`solo-${makeRoomCode(6)}`);
    setFound([]);
    setFeedback(null);
    setTimeLeft(ROUND_DURATION);
    setPhase("playing");
  }, []);

  const handleSubmitPath = (path: number[]) => {
    if (phase !== "playing" || !dict) return;
    if (!isValidPath(path)) return;

    const word = wordFromPath(board, path);

    if (found.some((w) => w.word === word)) {
      setFeedback(`Already found: ${word}`);
      return;
    }

    if (!dict.has(word)) {
      setFeedback(`Not in dictionary: ${word}`);
      return;
    }

    const points = scoreWord(word.length);
    setFound((prev) => [{ word, points }, ...prev]);
    setFeedback(`+${points} ${word}`);
  };

  const formatTime = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

  return (
    <main className="mx-auto max-w-md px-4 py-6 space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="text-sm text-[var(--text-muted)] hover:text-[var(--text-main)] transition"
        >
          ← Home
        </Link>
        <div className="px-3 py-1 rounded-full text-xs font-mono bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--accent-bright)]">
          SOLO • {dict ? "READY" : "LOADING..."}
        </div>
        <button
          type="button"
          onClick={newBoard}
          className="px-3 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition cursor-pointer"
        >
          New board
        </button>
      </div>

      <section className="grid grid-cols-3 gap-2.5">
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Score
          </div>
          <div className="text-2xl font-extrabold text-[var(--text-main)]">{totalScore}</div>
        </div>
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Words
          </div>
          <div className="text-2xl font-extrabold text-[var(--text-main)]">{found.length}</div>
        </div>
        <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Time
          </div>
          <div
            className={`text-2xl font-mono font-extrabold ${
              timeLeft <= 10 && phase === "playing"
                ? "text-red-400"
                : "text-[var(--accent-bright)]"
            }`}
          >
            {formatTime(timeLeft)}
          </div>
        </div>
      </section>

      {phase === "ready" && (
        <button
          type="button"
          onClick={startRound}
          disabled={!dict}
          className="w-full py-3.5 rounded-xl font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white shadow-[0_0_24px_var(--tile-active-glow)] disabled:opacity-45 transition cursor-pointer"
        >
          {dict ? "Start Solo Round (80s)" : "Loading dictionary..."}
        </button>
      )}

      <BoardGrid
        board={board}
        disabled={phase !== "playing" || !dict}
        onSubmitPath={handleSubmitPath}
      />

      {feedback && (
        <div className="text-center text-xs font-mono text-[var(--accent-bright)]">
          {feedback}
        </div>
      )}

      {phase === "finished" && (
        <section className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-accent)] space-y-3 text-center">
          <div className="text-lg font-extrabold text-[var(--text-main)]">
            Time&apos;s up!
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            You scored <span className="font-bold text-[var(--accent-bright)]">{totalScore}</span>{" "}
            points with <span className="font-bold text-[var(--text-main)]">{found.length}</span>{" "}
            words.
          </p>
          <button
            type="button"
            onClick={newBoard}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white transition cursor-pointer"
          >
            Play again
          </button>
        </section>
      )}

      {found.length > 0 && (
        <section className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
          <div className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
            Found words ({found.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {found.map((item) => (
              <span
                key={item.word}
                className="px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-main)]"
              >
                {item.word}{" "}
                <span className="text-[var(--accent-bright)]">+{item.points}</span>
              </span>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}