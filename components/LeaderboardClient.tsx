"use client";

import { useMemo, useState } from "react";
import { ACCURACY_RANK_MIN_GAMES } from "@/lib/constants";

interface Row {
  username: string;
  games_played: number;
  total_score: number;
  best_single_score: number;
  accuracy: number | null;
}

type SortKey =
  | "total_score"
  | "games_played"
  | "best_single_score"
  | "accuracy";
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string; short: string }[] = [
  { key: "games_played", label: "Games", short: "Games" },
  { key: "total_score", label: "Total score", short: "Total" },
  { key: "best_single_score", label: "Best game", short: "Best" },
  { key: "accuracy", label: "Accuracy", short: "Acc" },
];

function isRanked(r: Row): boolean {
  return r.games_played >= ACCURACY_RANK_MIN_GAMES && r.accuracy != null;
}

export default function LeaderboardClient({
  rows,
  currentUser,
}: {
  rows: Row[];
  currentUser: string | null;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("total_score");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;

    if (sortKey === "accuracy") {
      // Only players with enough games are ranked by accuracy; everyone else is
      // "unranked" and always sorts to the bottom (by total score).
      const ranked = rows.filter(isRanked);
      const unranked = rows.filter((r) => !isRanked(r));
      ranked.sort((a, b) => ((a.accuracy ?? 0) - (b.accuracy ?? 0)) * dir);
      unranked.sort((a, b) => b.total_score - a.total_score);
      return [...ranked, ...unranked];
    }

    return [...rows].sort((a, b) => (a[sortKey] - b[sortKey]) * dir);
  }, [rows, sortKey, sortDir]);

  if (rows.length === 0) {
    return (
      <p className="py-12 text-center text-slate-500">
        No games played yet. Be the first!
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left">
            <th className="px-3 py-3 font-semibold text-slate-500">#</th>
            <th className="px-3 py-3 font-semibold text-slate-700">Player</th>
            {COLUMNS.map((col) => (
              <th
                key={col.key}
                onClick={() => toggleSort(col.key)}
                className="cursor-pointer select-none px-3 py-3 text-right font-semibold text-slate-700 hover:text-blue-600"
              >
                <span className="hidden sm:inline">{col.label}</span>
                <span className="sm:hidden">{col.short}</span>
                {sortKey === col.key && (
                  <span className="ml-1">{sortDir === "desc" ? "▼" : "▲"}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => {
            const isMe = currentUser && r.username === currentUser;
            const ranked = isRanked(r);
            const accUnranked = sortKey === "accuracy" && !ranked;
            return (
              <tr
                key={r.username}
                className={`border-b border-slate-100 last:border-0 ${
                  isMe ? "bg-blue-50" : "hover:bg-slate-50"
                }`}
              >
                <td className="px-3 py-2.5 text-slate-400 tabular-nums">
                  {accUnranked ? "—" : i + 1}
                </td>
                <td className="px-3 py-2.5 font-medium text-slate-900">
                  {r.username}
                  {isMe && (
                    <span className="ml-1.5 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      YOU
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {r.games_played}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {r.total_score.toLocaleString()}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {r.best_single_score.toLocaleString()}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                  {ranked ? (
                    `${r.accuracy}%`
                  ) : (
                    <span className="text-xs text-slate-400">
                      needs {ACCURACY_RANK_MIN_GAMES} games
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="px-3 py-2 text-xs text-slate-400">
        Accuracy = your total score ÷ the max possible, so it isn&apos;t inflated
        by how many games you play. Ranked after {ACCURACY_RANK_MIN_GAMES}+ games.
      </p>
    </div>
  );
}
