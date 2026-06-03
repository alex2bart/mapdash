import { NextResponse } from "next/server";
import { verifyUser } from "@/lib/db";
import { createSession } from "@/lib/session";
import { parsePin, parseUsername } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { username, pin } = (body ?? {}) as Record<string, unknown>;
  const u = parseUsername(username);
  if (u.error) return NextResponse.json({ error: u.error }, { status: 400 });
  const p = parsePin(pin);
  if (p.error) return NextResponse.json({ error: p.error }, { status: 400 });

  const user = await verifyUser(u.value!, p.value!);
  if (!user) {
    return NextResponse.json(
      { error: "Wrong username or PIN." },
      { status: 401 },
    );
  }

  await createSession({ uid: user.id, username: user.username });
  return NextResponse.json({ username: user.username });
}
