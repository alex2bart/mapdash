import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// SERVER-ONLY Supabase client using the SERVICE ROLE key.
//
// SECURITY: The service role key bypasses Row-Level Security. It must NEVER be
// exposed to the browser. This module imports "server-only", so any accidental
// import from a Client Component will fail the build. The browser never talks to
// Supabase directly — all DB access flows through Next.js Route Handlers.

let cached: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cached) return cached;

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.",
    );
  }

  cached = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
