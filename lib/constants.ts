// Central, documented tunables for MapDash gameplay & scoring.

/** Number of cities presented per game. */
export const GAME_SIZE = 5;

/**
 * Country name (as it appears in data/cities.json) to guarantee one of per game.
 * One US city is included in each game while US cities remain, since US players
 * find them easiest. Set to null to disable the guarantee.
 */
export const GUARANTEED_COUNTRY: string | null = "United States";

/**
 * Minimum great-circle distance (km) between any two cities in a single game,
 * so a batch is spread across the map rather than clustered (e.g. five European
 * capitals). Relaxed automatically if it can't be satisfied late in the list.
 */
export const DISPERSION_MIN_KM = 1500;

/**
 * Scoring decay constant (in kilometers).
 *
 * Per-city score = round(MAX_CITY_SCORE * exp(-distanceKm / SCORE_DECAY_KM)).
 * A guess 0 km away scores the max; the score halves roughly every
 * SCORE_DECAY_KM * ln(2) ≈ 520 km. Increase this to be more forgiving of
 * distant guesses; decrease it to make precision matter more.
 */
export const SCORE_DECAY_KM = 750;

/** Maximum points for a single perfect (0 km) guess. */
export const MAX_CITY_SCORE = 1000;

/** Maximum points for a full game of GAME_SIZE perfect guesses. */
export const MAX_GAME_SCORE = MAX_CITY_SCORE * GAME_SIZE;

/**
 * Minimum games a player must complete before they are ranked by average score.
 * Players below this threshold are shown as "unranked" for the average column
 * so a single lucky game can't top the average leaderboard.
 */
export const AVG_RANK_MIN_GAMES = 10;

/** Session cookie name for the signed-JWT login session. */
export const SESSION_COOKIE = "mapdash_session";

/** Session lifetime in seconds (7 days). */
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
