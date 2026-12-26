"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BoardGrid } from "@/components/game/BoardGrid";
import { useSoloLeaderboard } from "@/lib/leaderboard/useSoloLeaderboard";
import { boardFromSeed, makeRoomCode } from "@/lib/game/board";
import { isValidPath, scoreWord, wordFromPath } from "@/lib/game/validator";
import { usePlayer } from "@/lib/player/usePlayer";

const ROUND_SECONDS = 90;
const INITIAL_SEED = "SOLO01";

interface FoundWord {
  word: string;
  points: number;
}

export default function PlayPage() {
  const { playerName, hasNickname, hydrated, updateName } = usePlayer();
  const { recordRun } = useSoloLeaderboard();

  const [nicknameDraft, setNicknameDraft] = useState("");
  const [seed, setSeed] = useState<string>(INITIAL_SEED);
  const [phase, setPhase] = useState<"ready" | "playing" | "finished">("ready");
  const [secondsLeft, setSecondsLeft] = useState(ROUND_SECONDS);
  const [found, setFound] = useState<FoundWord[]>([]);
  const [status, setStatus] = useState<string>("Swipe across adjacent tiles (3+ letters).");
  const [dictionary, setDictionary] = useState<Set<string> | null>(null);

  const savedForSeedRef = useRef<string | null>(null);

  const board = useMemo(() => boardFromSeed(seed), [seed]);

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
    fetch("/dictionary.txt")
      .then((r) => (r.ok ? r.text() : ""))
      .then((text) => {
        if (!active || !text) return;
        const words = new Set(
          text
            .split(/\r?\n/)
            .map((w) => w.trim().toUpperCase())
            .filter((w) => w.length >= 3)
        );
        setDictionary(words);
      })
      .catch(() => {
        // fallback if dictionary file is unavailable
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    if (secondsLeft <= 0) {
      setPhase("finished");
      setStatus("Time is up! Final solo score recorded.");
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

    recordRun({
      playerName: playerName || "Player",
      score: totalScore,
      words: found.map((item) => item.word),
      seed,
    });
  }, [phase, seed, totalScore, found, playerName, recordRun]);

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
      setStatus("Go! Swipe words before the timer hits 0.");
    },
    [hasNickname]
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

  const handleSubmitPath = useCallback(
    (path: number[]) => {
      if (phase !== "playing") return;
      if (!isValidPath(path)) {
        setStatus("Invalid swipe path.");
        return;
      }

      const word = wordFromPath(board, path);
      if (word.length < 3) {
        setStatus("Words need at least 3 letters.");
        return;
      }

      if (found.some((item) => item.word === word)) {
        setStatus(`${word} is already on your list.`);
        return;
      }

      if (dictionary && dictionary.size > 0 && !dictionary.has(word)) {
        setStatus(`${word} is not in the dictionary.`);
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
      <main className="mx-auto max-w-md px-4 py-14 space-y-6">
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-[var(--text-main)]">
              Set your nickname first
            </h1>
            <p className="text-sm text-[var(--text-muted)]">
              Enter at least 2 characters to unlock Solo practice and save offline records.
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
    <main className="mx-auto max-w-lg px-4 py-8 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--text-main)]">Solo Practice</h1>
          <p className="text-xs text-[var(--text-muted)] font-mono">
            Seed {seed} · {playerName || "Player"}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/leaderboard"
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition"
          >
            Leaderboard
          </Link>
          <Link
            href="/"
            className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition"
          >
            ← Home
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase text-[var(--text-muted)]">Score</div>
          <div className="text-xl font-extrabold text-[var(--accent-bright)]">{totalScore}</div>
        </div>
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase text-[var(--text-muted)]">Words</div>
          <div className="text-xl font-extrabold text-[var(--text-main)]">{found.length}</div>
        </div>
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
          <div className="text-[11px] uppercase text-[var(--text-muted)]">Time</div>
          <div className="text-xl font-extrabold text-[var(--text-main)]">{secondsLeft}s</div>
        </div>
      </div>

      <BoardGrid
        board={board}
        disabled={phase !== "playing"}
        onSubmitPath={handleSubmitPath}
      />

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[var(--text-muted)] truncate">{status}</p>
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
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white transition cursor-pointer"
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