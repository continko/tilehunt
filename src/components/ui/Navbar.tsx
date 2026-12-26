"use client";

import Link from "next/link";
import { useTheme } from "@/lib/theme/useTheme";

export function Navbar() {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md">
      <div className="mx-auto max-w-4xl px-4 h-14 flex items-center justify-between">
        <Link
          href="/"
          className="font-extrabold tracking-tight text-lg text-[var(--text-main)]"
        >
          Tile<span className="text-[var(--accent-bright)]">Hunt</span>
        </Link>

        <nav className="flex items-center gap-4 text-sm text-[var(--text-muted)]">
          <Link href="/play" className="hover:text-[var(--text-main)] transition">
            Solo
          </Link>
          <Link href="/leaderboard" className="hover:text-[var(--text-main)] transition">
            Leaderboard
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle light or dark mode"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition cursor-pointer"
          >
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
        </nav>
      </div>
    </header>
  );
}