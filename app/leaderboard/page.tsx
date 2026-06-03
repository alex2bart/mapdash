import Link from "next/link";
import { getSession } from "@/lib/session";
import { getLeaderboard } from "@/lib/db";
import LeaderboardClient from "@/components/LeaderboardClient";

// Always read fresh leaderboard data on request.
export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const [session, rows] = await Promise.all([getSession(), getLeaderboard()]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">Leaderboard</h1>
        <Link
          href={session ? "/play" : "/"}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {session ? "Play" : "Play now"}
        </Link>
      </div>

      <LeaderboardClient
        rows={rows}
        currentUser={session?.username ?? null}
      />
    </div>
  );
}
