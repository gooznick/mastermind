import { score } from './game.js';

/**
 * Partitions the candidate pool by the score each candidate would produce
 * against `guess`.
 *
 * @param {import('./game.js').Code[]} candidates - Current possible secrets.
 * @param {import('./game.js').Code}   guess      - The player's guess.
 * @returns {Object.<string, { scoreResult: import('./game.js').Score, candidates: import('./game.js').Code[] }>}
 */
function partitionByScore(candidates, guess) {
    const buckets = {};
    for (const c of candidates) {
        const s = score(c, guess);
        const key = `${s.bulls},${s.cows}`;
        if (!buckets[key]) buckets[key] = { scoreResult: s, candidates: [] };
        buckets[key].candidates.push(c);
    }
    return buckets;
}

/**
 * Creates a cheating game session. The computer never commits to a fixed secret
 * upfront. After each guess it picks whichever score leaves the most candidates
 * alive, deferring a win for as long as possible.
 *
 * The game ends naturally when only 1 candidate remains: the player has
 * cornered the computer and will guess it on the next turn, so `respond`
 * returns the honest score (bulls === length).
 *
 * If `respond` is called when no candidates remain — an impossible state that
 * cannot arise through normal play — it returns `null`.
 *
 * @param {import('./game.js').Code[]} allPossible - Full code space (from allCodes()).
 * @returns {{ respond: Function, candidateCount: Function }}
 */
export function createCheatGame(allPossible) {
    /** @type {import('./game.js').Code[]} */
    let candidates = [...allPossible];

    /**
     * Processes the player's guess and returns a score.
     *
     * - 0 candidates: impossible state, returns `null`.
     * - 1 candidate:  responds honestly — the player has cornered the computer.
     * - >1 candidates: cheats by picking the score that maximises the surviving pool,
     *                  never returning bulls === length unless forced.
     *
     * @param {import('./game.js').Code} guess - The player's guess.
     * @returns {import('./game.js').Score | null}
     */
    function respond(guess) {
        if (candidates.length === 0) {
            return null;
        }

        if (candidates.length === 1) {
            const result = score(candidates[0], guess);
            if (result.bulls === guess.length) candidates = [];
            return result;
        }

        // Cheat: prefer the largest bucket that does not hand the player a win.
        const buckets = partitionByScore(candidates, guess);
        const codeLength = guess.length;

        let best = null;
        let bestCount = -1;
        for (const bucket of Object.values(buckets)) {
            if (bucket.scoreResult.bulls === codeLength) continue;
            if (bucket.candidates.length > bestCount) {
                bestCount = bucket.candidates.length;
                best = bucket;
            }
        }

        // Forced win: every remaining candidate matches the guess exactly.
        if (best === null) {
            best = Object.values(buckets).find(b => b.scoreResult.bulls === codeLength);
        }

        candidates = best.candidates;
        return best.scoreResult;
    }

    /**
     * Returns the number of candidates still consistent with all responses
     * given so far.
     *
     * @returns {number}
     */
    function candidateCount() {
        return candidates.length;
    }

    return { respond, candidateCount };
}
