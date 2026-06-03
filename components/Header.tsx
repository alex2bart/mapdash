import Link from "next/link";
import { getSession } from "@/lib/session";
import LogoutButton from "./LogoutButton";

export default async function Header() {
  const session = await getSession();

  return (
    <header className="z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5">
      <Link href={session ? "/play" : "/"} className="flex items-center gap-2">
        <span className="text-xl">🗺️</span>
        <span className="text-lg font-extrabold tracking-tight">MapDash</span>
      </Link>

      <nav className="flex items-center gap-1 sm:gap-2">
        {session ? (
          <>
            <Link
              href="/play"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Play
            </Link>
            <Link
              href="/leaderboard"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              Leaderboard
            </Link>
            <span className="hidden px-2 text-sm font-semibold text-slate-900 sm:inline">
              {session.username}
            </span>
            <LogoutButton />
          </>
        ) : (
          <Link
            href="/leaderboard"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            Leaderboard
          </Link>
        )}
      </nav>
    </header>
  );
}
