

https://github.com/user-attachments/assets/f7bd2e68-d596-49c9-a9a2-dcbc4c3ea0fe

# 🗺️ MapDash

A fast, mobile-friendly geography guessing game — a clone of [maptap.gg](https://maptap.gg).
You're shown a city name; you drop a pin on the world map; you score by how close
you were. Five cities per game, no repeats, ramping difficulty, and a leaderboard.

Built with **Next.js (App Router, TypeScript)**, **react-leaflet** on free
**OpenStreetMap** tiles (no API key, no paid tile provider), **Tailwind CSS**,
and **Supabase Postgres** (database only — *not* Supabase Auth). Designed to run
entirely on free tiers (Supabase Free + Vercel Hobby).

---

## How it plays

- A game is **5 cities**, shown one at a time (e.g. *"Find: Lisbon, Portugal"*).
- Click/tap the map to drop one pin, then **Confirm guess**.
- The true location is revealed with a second marker, a line to your guess, the
  **great-circle distance (km)**, and the **points** for that city.
- After 5 cities you get a results screen, the game is saved, and you can
  **Play next 5** or **view the leaderboard**.
- **No repeats:** you always get your next-easiest unplayed cities. Cities are
  ordered by population (biggest/most famous = easiest first) and get harder as
  you advance. When you've played them all, you're told *"More coming soon."*

### Scoring

```
distance   = haversine great-circle distance (km) between guess and true location
city score = round(1000 * exp(-distance / 750))     # 0 km -> 1000 pts
game score = sum of the 5 city scores               # max 5000
```

The decay constant `750` lives in one place — `SCORE_DECAY_KM` in
[`lib/constants.ts`](lib/constants.ts) — so it's easy to tune.

---

## Security model (please read)

- **The browser never talks to Supabase.** All database access happens
  server-side in Next.js Route Handlers (`app/api/**`) using the Supabase
  **service role key**.
- The service role key is **server-only** and is never prefixed `NEXT_PUBLIC`.
  `lib/supabase.ts` and `lib/db.ts` `import "server-only"`, so any accidental
  import into client code fails the build.
- **Row-Level Security is enabled on every table with no policies**, so the
  public/anon key can read or write nothing. Only the server (service role,
  which bypasses RLS) can touch the data.
- **Auth is a custom username + 4-digit PIN** (no email, no OAuth, no Supabase
  Auth). On login the server sets an **HTTP-only, signed JWT cookie** (via
  [`jose`](https://github.com/panva/jose)) identifying the user. The PIN is
  never put in the cookie.
- **PINs are stored in plain text on purpose** so you (the owner) can look up a
  friend's forgotten PIN in the Supabase dashboard. They're unreadable from the
  browser because of the RLS lockdown above. **Tell players to use a throwaway
  PIN they don't reuse anywhere else.**
- Score submission is server-validated (the *Cheat guard*): a valid session is
  required, the submitted city ids must exactly match the player's expected next
  unplayed set, every guess coordinate is validated, and the **score is
  recomputed on the server** — the client's number is never trusted.

---

## Local setup

### 1. Prerequisites
- Node.js 18.18+ (Node 20+ recommended) and npm.
- A free Supabase project (see the checklist at the bottom).

### 2. Install
```bash
npm install
```

### 3. Configure environment
```bash
cp .env.local.example .env.local
```
Fill in `.env.local` (all **server-only**, none `NEXT_PUBLIC`):

| Variable | Where to get it |
| --- | --- |
| `SUPABASE_URL` | Supabase → Project Settings → Data API → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → `service_role` (reveal & copy) |
| `SESSION_SECRET` | Any long random string. Generate one: `openssl rand -base64 32` |

### 4. Create the database
Open the **Supabase SQL Editor**, paste the entire contents of
[`supabase/schema.sql`](supabase/schema.sql), and run it. This creates the
`users`, `scores`, and `played_cities` tables, enables RLS with no policies, and
creates the `leaderboard` view.

### 5. Run
```bash
npm run dev
```
Open http://localhost:3000, create an account, and play.

> **Optional — run Supabase locally (no cloud account needed):** this repo
> includes a `supabase/config.toml`, so contributors can spin up a full local
> Supabase in Docker:
> ```bash
> npx supabase start                       # prints a Project URL + Secret key
> psql "$(npx supabase status -o env | grep DB_URL | cut -d= -f2-)" -f supabase/schema.sql
> ```
> Put the printed Project URL in `SUPABASE_URL` and the **Secret** key in
> `SUPABASE_SERVICE_ROLE_KEY`, then `npm run dev`. Stop it with `npx supabase stop`.

---

## Database schema

The full SQL is in [`supabase/schema.sql`](supabase/schema.sql). Summary:

- **`users`** — `id uuid pk`, `username text unique not null`, `pin text not null`
  (plain text, intentional), `created_at timestamptz`.
- **`scores`** — `id uuid pk`, `user_id uuid → users`, `score int (0–7500)`,
  `max_score int` (max possible for that game, used for accuracy),
  `city_ids jsonb` (the 5 ids played), `created_at timestamptz`.
- **`played_cities`** — `user_id uuid → users`, `city_id text`,
  `played_at timestamptz`, **primary key `(user_id, city_id)`** (tracks what each
  player has seen so games never repeat).
- **`leaderboard`** (view) — per player: `username`, `games_played`,
  `total_score`, `best_single_score`, `accuracy` (= total score ÷ total
  max-possible × 100). Created with `security_invoker = true` so it respects RLS
  for client roles.

RLS is enabled on all three tables with **no policies**, and privileges are
revoked from `anon`/`authenticated`. Only the service role can access data.

### Leaderboard ranking note
The leaderboard is sortable by every column (default: total score, descending),
and your own row is highlighted. The headline skill metric is **accuracy** —
total score ÷ max-possible score — so it reflects how good your guesses are,
not how many games you've played. **Accuracy only ranks players with 5+ games**
(`ACCURACY_RANK_MIN_GAMES` in `lib/constants.ts`); players below that show as
*"needs 5 games"* so a tiny sample can't top the ranking.

---

## Adding more cities

City data is a committed JSON file: [`data/cities.json`](data/cities.json). Each
entry is:

```json
{ "id": "lisbon-pt", "name": "Lisbon", "country": "Portugal", "lat": 38.72, "lng": -9.13, "population": 506654 }
```

To add cities, **append new objects to the array** and redeploy. Rules:

- **`id` must be a stable, unique slug** (e.g. `"lisbon-pt"`) — *not* an array
  index. The app keys played-history off this id, so never reuse or renumber ids.
- You don't need to sort the file. The app re-sorts by `population` descending at
  load time, so new cities **slot into difficulty order automatically** (bigger
  population = easier = appears sooner).
- Coordinates are decimal degrees (`lat`, `lng`). `country` is the display name
  shown next to the city.

That's it — append, commit, redeploy, and the new cities become available to
players once they reach that difficulty.

### Regenerating from the source dataset (optional)
`data/cities.json` was generated from the free, redistributable
[GeoNames `cities15000`](https://download.geonames.org/export/dump/) dataset
(licensed **CC BY 4.0**), filtered to population > 300,000. To regenerate or
widen the filter:

```bash
# Download the two source files into ./.geonames/ (git-ignored):
curl -sL https://download.geonames.org/export/dump/cities15000.zip -o /tmp/c.zip
unzip -o /tmp/c.zip -d ./.geonames
curl -sL https://download.geonames.org/export/dump/countryInfo.txt -o ./.geonames/countryInfo.txt

# Generate data/cities.json:
node scripts/generate-cities.mjs
```
The game never calls any external API at runtime — it only reads the committed
JSON. See [`scripts/generate-cities.mjs`](scripts/generate-cities.mjs) (the
`MIN_POPULATION` constant controls the filter).

---

## Deploying to Vercel (Hobby / free)

1. Push this repo to GitHub.
2. In [Vercel](https://vercel.com/new), **Import** the repo. It auto-detects
   Next.js; keep the defaults.
3. Before deploying, add the three environment variables under
   **Settings → Environment Variables** (apply to Production, Preview, and
   Development): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`.
   **Do not** prefix any of them with `NEXT_PUBLIC`.
4. **Deploy.** That's it — OpenStreetMap tiles need no key.

> Use the **same Supabase project** (and therefore the same SQL) for local and
> production. You can use a different `SESSION_SECRET` per environment; changing
> it just invalidates existing login cookies.

To add cities later: edit `data/cities.json`, commit, and push — Vercel
redeploys automatically.

---

## Project structure

```
app/
  page.tsx              Landing page (rules + login/register); redirects to /play if logged in
  play/page.tsx         The game (requires a session)
  leaderboard/page.tsx  Sortable leaderboard
  api/
    register, login, logout, me   Custom username+PIN auth (session cookie)
    game                          GET the player's next 5 unplayed cities
    score                         POST a finished game (server-validated + server-scored)
    leaderboard                   GET the leaderboard view
components/             AuthForms, GameClient, GuessMap (Leaflet), Leaderboard, Header, LogoutButton
lib/
  constants.ts          Tunables: GAME_SIZE, SCORE_DECAY_KM, AVG_RANK_MIN_GAMES, session config
  scoring.ts            haversine distance + score function
  cities.ts             Loads & sorts data/cities.json
  db.ts                 All Supabase access (server-only)
  supabase.ts           Service-role client (server-only)
  session.ts            Signed-JWT HTTP-only cookie session
  validation.ts         Username / PIN validation
data/cities.json        Bundled city dataset (sorted by population at load time)
supabase/schema.sql     Tables + RLS + leaderboard view — paste into Supabase SQL Editor
scripts/generate-cities.mjs   Regenerates data/cities.json from GeoNames
```

## Tech / attribution
- Map tiles: Esri "World Imagery" satellite basemap (Imagery © Esri, Maxar,
  Earthstar Geographics) — free, no key. Pure imagery with no labels or roads.
- Country borders overlay: Natural Earth (public domain) 1:50m admin-0
  countries, stripped to borders only and served from `public/country-borders.json`.
  Regenerate with `scripts/generate-borders.mjs` (see the script header).
- City data: GeoNames (CC BY 4.0).
- Built with Next.js, react-leaflet/Leaflet, Tailwind CSS, Supabase, and jose.

## License
MIT — see [`LICENSE`](LICENSE).
