import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import AuthForms from "@/components/AuthForms";
import { GAME_SIZE, MAX_CITY_SCORE, MAX_GAME_SCORE } from "@/lib/constants";
import { TOTAL_CITIES } from "@/lib/cities";

export default async function LandingPage() {
  const session = await getSession();
  if (session) redirect("/play");

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-10 px-4 py-10 lg:flex-row lg:items-center lg:gap-16">
      <div className="max-w-lg">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          Guess the city.{" "}
          <span className="text-blue-600">Beat your friends.</span>
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          MapDash drops you a city name — you pin where it is on the world map.
          The closer your guess, the higher your score.
        </p>

        <ul className="mt-6 space-y-3 text-slate-700">
          <li className="flex gap-3">
            <span>🎯</span>
            <span>
              Each game is <strong>{GAME_SIZE} cities</strong>, one at a time.
              We start with the biggest, most famous cities and ramp up the
              difficulty as you go — {TOTAL_CITIES.toLocaleString()} cities in
              all.
            </span>
          </li>
          <li className="flex gap-3">
            <span>📏</span>
            <span>
              Score is based on great-circle distance: a perfect guess is{" "}
              <strong>{MAX_CITY_SCORE} points</strong>, up to{" "}
              <strong>{MAX_GAME_SCORE.toLocaleString()}</strong> per game.
            </span>
          </li>
          <li className="flex gap-3">
            <span>🏆</span>
            <span>
              No repeats — you keep advancing through new cities. Climb the
              leaderboard for total, best, and average score.
            </span>
          </li>
        </ul>
      </div>

      <div className="flex w-full max-w-sm flex-col items-center">
        <AuthForms />
        <p className="mt-3 px-2 text-center text-xs text-slate-400">
          Just pick a username and a 4-digit PIN — no email needed. Use a
          throwaway PIN you don&apos;t reuse anywhere else.
        </p>
      </div>
    </div>
  );
}
