// Shared input validation for auth + score submission.

export const USERNAME_MAX = 20;
export const PIN_LENGTH = 4;

const USERNAME_RE = /^[A-Za-z0-9_]{2,20}$/;
const PIN_RE = /^\d{4}$/;

/** Normalize and validate a username. Returns the cleaned value or an error. */
export function parseUsername(input: unknown): { value?: string; error?: string } {
  if (typeof input !== "string") return { error: "Username is required." };
  const value = input.trim();
  if (!USERNAME_RE.test(value)) {
    return {
      error:
        "Username must be 2–20 characters: letters, numbers, or underscores only.",
    };
  }
  return { value };
}

/** Validate a 4-digit numeric PIN. */
export function parsePin(input: unknown): { value?: string; error?: string } {
  if (typeof input !== "string") return { error: "PIN is required." };
  const value = input.trim();
  if (!PIN_RE.test(value)) {
    return { error: "PIN must be exactly 4 digits." };
  }
  return { value };
}
