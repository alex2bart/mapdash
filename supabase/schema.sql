-- ============================================================================
-- MapDash database schema
-- Paste this entire file into the Supabase SQL Editor and run it once.
-- ============================================================================
-- Security model:
--   * Row-Level Security is enabled on every table with NO policies, so the
--     anon/public and authenticated roles can read/write NOTHING.
--   * The app only ever connects with the SERVICE ROLE key from server-side
--     Next.js Route Handlers; the service role bypasses RLS.
--   * PINs are stored in PLAIN TEXT intentionally (so the project owner can look
--     up a forgotten PIN in the dashboard). They are unreadable from the browser
--     because of the RLS lockdown above.
-- ============================================================================

-- gen_random_uuid() comes from pgcrypto (preinstalled on Supabase, but safe to
-- ensure it exists).
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.users (
  id         uuid primary key default gen_random_uuid(),
  username   text unique not null,
  pin        text not null,                       -- plain text, intentional
  created_at timestamptz not null default now()
);

create table if not exists public.scores (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users(id) on delete cascade,
  score      int not null check (score >= 0 and score <= 5000),
  city_ids   jsonb not null,                      -- the 5 city ids played
  created_at timestamptz not null default now()
);

create table if not exists public.played_cities (
  user_id   uuid not null references public.users(id) on delete cascade,
  city_id   text not null,
  played_at timestamptz not null default now(),
  primary key (user_id, city_id)
);

create index if not exists scores_user_id_idx on public.scores (user_id);

-- ---------------------------------------------------------------------------
-- Row-Level Security: ENABLE, add NO policies => all client roles denied.
-- ---------------------------------------------------------------------------

alter table public.users         enable row level security;
alter table public.scores        enable row level security;
alter table public.played_cities enable row level security;

-- Belt-and-suspenders: also revoke table privileges from the API roles.
revoke all on public.users         from anon, authenticated;
revoke all on public.scores        from anon, authenticated;
revoke all on public.played_cities from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Leaderboard view
-- security_invoker = true makes the view run with the QUERYING role's
-- permissions, so anon/authenticated still hit RLS (and get nothing), while the
-- service role bypasses RLS as normal.
-- ---------------------------------------------------------------------------

create or replace view public.leaderboard
with (security_invoker = true) as
select
  u.username,
  count(*)::int            as games_played,
  sum(s.score)::int        as total_score,
  max(s.score)::int        as best_single_score,
  round(avg(s.score))::int as avg_score
from public.scores s
join public.users u on u.id = s.user_id
group by u.id, u.username;

revoke all on public.leaderboard from anon, authenticated;
