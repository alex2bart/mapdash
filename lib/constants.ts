// Central, documented tunables for MapDash gameplay & scoring.

/** Number of cities presented per game. */
export const GAME_SIZE = 5;

/**
 * Max cities from the same country allowed in a single game of GAME_SIZE.
 * Keeps a batch from being, say, four Chinese megacities in a row. If the cap
 * can't be satisfied (few countries left), it's relaxed to still fill a game.
 */
export const MAX_PER_COUNTRY_PER_GAME = 2;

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
