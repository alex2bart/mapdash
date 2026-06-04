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
 * Base per-city score = round(BASE_CITY_SCORE * exp(-distanceKm / SCORE_DECAY_KM)).
 * A guess 0 km away scores the base max; the score halves roughly every
 * SCORE_DECAY_KM * ln(2) ≈ 1400 km. Increase this to be more forgiving of
 * distant guesses; decrease it to make precision matter more.
 */
export const SCORE_DECAY_KM = 2000;

/** Points for a perfect (0 km) guess BEFORE the difficulty multiplier. */
export const BASE_CITY_SCORE = 1000;

/**
 * Difficulty multiplier: smaller (harder) cities are worth slightly more.
 * The multiplier scales on a log-population curve from 1.0x for the biggest
 * cities (>= POP_REF_LARGE) up to (1 + DIFFICULTY_WEIGHT) for the smallest
 * (<= POP_REF_SMALL). With the defaults below, a perfect guess is worth 1000
 * for a ~25M city and up to 1400 for a 300k city. Set DIFFICULTY_WEIGHT = 0 to
 * make every city equal again.
 *
 * NOTE: raising DIFFICULTY_WEIGHT raises the max game score (see MAX_GAME_SCORE)
 * and the scores table CHECK constraint must allow it (default cap: 7500).
 */
export const DIFFICULTY_WEIGHT = 0.4;
export const POP_REF_LARGE = 25_000_000;
export const POP_REF_SMALL = 300_000;

/** Maximum points for a single city (smallest-city perfect guess). */
export const MAX_CITY_SCORE = Math.round(BASE_CITY_SCORE * (1 + DIFFICULTY_WEIGHT));

/** Maximum points for a full game of GAME_SIZE perfect guesses. */
export const MAX_GAME_SCORE = MAX_CITY_SCORE * GAME_SIZE;

/**
 * Minimum games a player must complete before they are ranked by accuracy.
 * Accuracy = total score / total max-possible score. Players below this
 * threshold are shown as "unranked" so a tiny sample can't top the ranking.
 */
export const ACCURACY_RANK_MIN_GAMES = 5;

/** Session cookie name for the signed-JWT login session. */
export const SESSION_COOKIE = "mapdash_session";

/** Session lifetime in seconds (7 days). */
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
