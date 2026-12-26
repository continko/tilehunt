"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { makeRoomCode } from "@/lib/game/board";
import { usePlayer } from "@/lib/player/usePlayer";

export default function HomePage() {
  const router = useRouter();
  const { playerName, hasNickname, hydrated, updateName } = usePlayer();
  const [joinCode, setJoinCode] = useState("");
  const [nameError, setNameError] = useState(false);

  const requireNickname = () => {
    if (!hasNickname) {
      setNameError(true);
      document.getElementById("nickname")?.focus();
      return false;
    }
    setNameError(false);
    return true;
  };

  const startSolo = () => {
    if (!requireNickname()) return;
    router.push("/play");
  };

  const createPvpRoom = () => {
    if (!requireNickname()) return;
    const code = makeRoomCode(5);
    router.push(`/room/${code}?host=1`);
  };

  const joinPvpRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireNickname()) return;
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/room/${cleaned}`);
  };

  return (
    <main className="mx-auto max-w-md px-5 py-14 space-y-8">
      <header className="text-center space-y-2">
        <div className="inline-block px-3 py-1 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--accent-bright)]">
          4×4 Word Duel
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-[var(--text-main)]">
          Tile<span className="text-[var(--accent-bright)]">Hunt</span>
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Solo practice with a local dictionary or live 1v1 duels with a friend.
        </p>
      </header>

      <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
        <label
          htmlFor="nickname"
          className="block text-xs uppercase tracking-wider text-[var(--text-muted)]"
        >
          Your nickname
        </label>
        <input
          id="nickname"
          value={playerName}
          onChange={(e) => {
            updateName(e.target.value);
            if (nameError && e.target.value.trim().length >= 2) {
              setNameError(false);
            }
          }}
          placeholder="e.g. Alex, Maya..."
          maxLength={20}
          className={`w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-elevated)] border text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)]/60 focus:outline-none ${
            nameError
              ? "border-red-500 focus:border-red-400"
              : "border-[var(--border-subtle)] focus:border-[var(--border-accent)]"
          }`}
        />
        {nameError ? (
          <p className="text-xs text-red-400">
            Enter a nickname (at least 2 characters) before starting a game.
          </p>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            Required for solo runs, 1v1 rooms, and the leaderboard.
          </p>
        )}
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={startSolo}
          disabled={!hydrated}
          className={`block w-full text-center py-3.5 rounded-xl font-semibold bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition cursor-pointer ${
            hydrated && !hasNickname ? "opacity-60" : ""
          }`}
        >
          Solo / Offline Practice
        </button>

        <button
          type="button"
          onClick={createPvpRoom}
          disabled={!hydrated}
          className={`w-full py-3.5 rounded-xl font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white shadow-[0_0_24px_var(--tile-active-glow)] transition cursor-pointer ${
            hydrated && !hasNickname ? "opacity-60" : ""
          }`}
        >
          Create 1v1 Room
        </button>
      </div>

      <form onSubmit={joinPvpRoom} className="flex gap-2 pt-1">
        <input
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value)}
          placeholder="Room code (e.g. X7B4R)"
          maxLength={8}
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm uppercase text-[var(--text-main)] placeholder:normal-case placeholder:text-[var(--text-muted)]/60 focus:outline-none focus:border-[var(--border-accent)]"
        />
        <button
          type="submit"
          disabled={!hydrated}
          className={`px-4 py-2.5 rounded-xl text-sm font-semibold bg-[var(--bg-elevated)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition cursor-pointer ${
            hydrated && !hasNickname ? "opacity-60" : ""
          }`}
        >
          Join
        </button>
      </form>
    </main>
  );
}