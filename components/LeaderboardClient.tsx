"use client";

import { useMemo, useState } from "react";
import { AVG_RANK_MIN_GAMES } from "@/lib/constants";

interface Row {
  username: string;
  games_played: number;
  total_score: number;
  best_single_score: number;
  avg_score: number;
}

type SortKey =
  | "total_score"
  | "games_played"
  | "best_single_score"
  | "avg_score";
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string; short: string }[] = [
  { key: "games_played", label: "Games", short: "Games" },
  { key: "total_score", label: "Total score", short: "Total" },
  { key: "best_single_score", label: "Best game", short: "Best" },
  { key: "avg_score", label: "Avg score", short: "Avg" },
];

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

    if (sortKey === "avg_score") {
      // Average-score ranking threshold: only players with >= AVG_RANK_MIN_GAMES
      // are ranked; everyone else is "unranked" and always sorts to the bottom.
      const ranked = rows.filter((r) => r.games_played >= AVG_RANK_MIN_GAMES);
      const unranked = rows.filter((r) => r.games_played < AVG_RANK_MIN_GAMES);
      ranked.sort((a, b) => (a.avg_score - b.avg_score) * dir);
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
            const avgUnranked =
              sortKey === "avg_score" && r.games_played < AVG_RANK_MIN_GAMES;
            return (
              <tr
                key={r.username}
                className={`border-b border-slate-100 last:border-0 ${
                  isMe ? "bg-blue-50" : "hover:bg-slate-50"
                }`}
              >
                <td className="px-3 py-2.5 text-slate-400 tabular-nums">
                  {avgUnranked ? "—" : i + 1}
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
                  {avgUnranked ? (
                    <span className="text-xs text-slate-400">
                      needs {AVG_RANK_MIN_GAMES} games
                    </span>
                  ) : (
                    r.avg_score.toLocaleString()
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="px-3 py-2 text-xs text-slate-400">
        Average score ranks only players with {AVG_RANK_MIN_GAMES}+ games.
      </p>
    </div>
  );
}
