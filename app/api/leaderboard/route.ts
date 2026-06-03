import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getLeaderboard } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  const rows = await getLeaderboard();
  return NextResponse.json({
    rows,
    currentUser: session?.username ?? null,
  });
}
