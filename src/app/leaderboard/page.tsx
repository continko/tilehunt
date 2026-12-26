import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const instant = false;

interface LeaderboardRow {
  id: string;
  player_name: string;
  score: number;
  words_count: number;
  best_word: string | null;
  submitted_at: string;
}

async function OnlineLeaderboardTable() {
  await connection();

  let rows: LeaderboardRow[] = [];

  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("match_results")
      .select("id, player_name, score, words_count, best_word, submitted_at")
      .order("score", { ascending: false })
      .limit(25);

    if (data) rows = data;
  } catch {
    // keep empty state if env vars are missing or DB is empty
  }

  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
      <table className="w-full text-left text-sm">
        <thead className="bg-[var(--bg-elevated)] text-[var(--text-muted)] text-xs uppercase">
          <tr>
            <th className="px-4 py-3">#</th>
            <th className="px-4 py-3">Player</th>
            <th className="px-4 py-3">Score</th>
            <th className="px-4 py-3">Words</th>
            <th className="px-4 py-3">Best word</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-subtle)]">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={5} className="px-4 py-8 text-center text-[var(--text-muted)]">
                No 1v1 matches saved yet. Play a duel to claim the top spot.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr key={row.id} className="hover:bg-[var(--bg-elevated)]/60 transition">
                <td className="px-4 py-3 font-mono text-[var(--accent-bright)]">{idx + 1}</td>
                <td className="px-4 py-3 font-semibold text-[var(--text-main)]">
                  {row.player_name}
                </td>
                <td className="px-4 py-3 font-bold text-[var(--accent-bright)]">{row.score}</td>
                <td className="px-4 py-3 text-[var(--text-muted)]">{row.words_count}</td>
                <td className="px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                  {row.best_word ?? "—"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function LeaderboardPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold text-[var(--text-main)]">Leaderboard</h1>
          <p className="text-sm text-[var(--text-muted)]">Top 25 scores from 1v1 matches</p>
        </div>
        <Link
          href="/"
          className="px-4 py-2 rounded-xl text-sm font-medium bg-[var(--bg-surface)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-accent)] transition"
        >
          ← Back
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-8 text-center text-sm text-[var(--text-muted)]">
            Loading leaderboard...
          </div>
        }
      >
        <OnlineLeaderboardTable />
      </Suspense>
    </main>
  );
}