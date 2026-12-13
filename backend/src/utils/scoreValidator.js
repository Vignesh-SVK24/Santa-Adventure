/**
 * ============================================================================
 * SERVER-SIDE SCORE & MECHANICS VALIDATOR
 * Validates submitted run telemetry against Santa Adventure's actual physics:
 *   - baseSpeed = 23 m/s, maxSpeed = 52 m/s, acceleration = 0.01 * speed * dt
 *   - Max multiplier = 5.0x
 *   - Distance score rate = speed * 0.6 * multiplier
 *   - Candy = 50 * multiplier, Gift = 250 * multiplier
 * ============================================================================
 */

const GAME_RULES = {
    BASE_SPEED: 23,
    MAX_SPEED: 52,
    MAX_MULTIPLIER: 5.0,
    MIN_RUN_DURATION_SEC: 1.0,
    MAX_RUN_DURATION_SEC: 7200, // 2 hours
    MAX_CANDIES_PER_SEC: 4.5,   // ~3 candies every 0.7s wave
    MAX_GIFTS_PER_SEC: 1.2,     // 1 child every 3 waves (~2s)
    DISTANCE_TOLERANCE_RATIO: 1.18,
    SCORE_TOLERANCE_RATIO: 1.15
};

function validateGameResult({ duration, distance, candies, gifts, score, maxMultiplier, events }, serverElapsedSec) {
    const reasons = [];

    if (duration < GAME_RULES.MIN_RUN_DURATION_SEC || duration > GAME_RULES.MAX_RUN_DURATION_SEC) {
        reasons.push('Duration outside valid bounds');
    }

    // Compare client-reported run duration against server-measured elapsed wall time
    // Allow small network/pause margin (+15s or pause time, but never allow 60s run in 2s wall time)
    if (serverElapsedSec !== null && duration > serverElapsedSec + 5) {
        reasons.push('Reported duration exceeds server elapsed session time');
    }

    // Effective speed cap check
    const maxPossibleDistance = GAME_RULES.MAX_SPEED * duration * GAME_RULES.DISTANCE_TOLERANCE_RATIO;
    if (distance > maxPossibleDistance + 15) {
        reasons.push('Distance exceeds maximum possible speed physics');
    }

    // Collectible rate limits
    const maxCandies = Math.ceil(duration * GAME_RULES.MAX_CANDIES_PER_SEC) + 4;
    if (candies > maxCandies) {
        reasons.push('Candy count exceeds maximum spawn rate');
    }

    const maxGifts = Math.ceil(duration * GAME_RULES.MAX_GIFTS_PER_SEC) + 2;
    if (gifts > maxGifts) {
        reasons.push('Gift count exceeds maximum spawn rate');
    }

    if (maxMultiplier > GAME_RULES.MAX_MULTIPLIER) {
        reasons.push('Multiplier exceeds maximum 5.0x cap');
    }

    // Theoretical maximum score for the given distance, candies, and gifts at 5.0x multiplier
    const maxDistanceScore = distance * 0.6 * GAME_RULES.MAX_MULTIPLIER;
    const maxCandyScore = candies * 50 * GAME_RULES.MAX_MULTIPLIER;
    const maxGiftScore = gifts * 250 * GAME_RULES.MAX_MULTIPLIER;
    const theoreticalMaxScore = Math.ceil((maxDistanceScore + maxCandyScore + maxGiftScore) * GAME_RULES.SCORE_TOLERANCE_RATIO) + 50;

    if (score > theoreticalMaxScore) {
        reasons.push('Score exceeds theoretical maximum for distance and collectibles');
    }

    // Optional checkpoint event sanity check
    if (Array.isArray(events) && events.length > 0) {
        let prevTime = -1;
        for (const ev of events) {
            if (ev.t < prevTime || ev.t > duration + 1) {
                reasons.push('Invalid checkpoint event timeline');
                break;
            }
            prevTime = ev.t;
        }
    }

    return {
        valid: reasons.length === 0,
        status: reasons.length === 0 ? 'verified' : 'rejected',
        reasons
    };
}

module.exports = {
    GAME_RULES,
    validateGameResult
};
