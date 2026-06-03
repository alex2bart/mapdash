import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from "./constants";

// HTTP-only, signed-JWT session. The cookie holds ONLY the user id + username.
// The PIN is NEVER stored in the session. The signing key (SESSION_SECRET) is
// server-only and is what makes the cookie tamper-proof.

export interface SessionUser {
  uid: string;
  username: string;
}

function getSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "SESSION_SECRET is missing or too short (set a long random string).",
    );
  }
  return new TextEncoder().encode(secret);
}

/** Create the signed JWT and set it as an HTTP-only cookie. */
export async function createSession(user: SessionUser): Promise<void> {
  const token = await new SignJWT({ username: user.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.uid)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Read & verify the session cookie. Returns null if missing/invalid/expired. */
export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.username !== "string") return null;
    return { uid: payload.sub, username: payload.username };
  } catch {
    return null;
  }
}

/** Clear the session cookie (log out). */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
