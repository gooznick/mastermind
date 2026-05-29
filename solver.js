import { score, filterCandidates } from './game.js';

/**
 * Computes the Shannon entropy (in bits) of the partition induced by `guess`
 * over the remaining candidates. Higher entropy means the guess splits the
 * candidate pool into more evenly-sized groups, revealing more information.
 *
 * @param {import('./game.js').Code[]} candidates - Remaining possible secrets.
 * @param {import('./game.js').Code}   guess      - The code being evaluated.
 * @returns {number} Entropy in bits (≥ 0).
 */
function entropy(candidates, guess) {
    const buckets = {};
    for (const c of candidates) {
        const s = score(c, guess);
        const key = `${s.bulls},${s.cows}`;
        buckets[key] = (buckets[key] || 0) + 1;
    }
    const n = candidates.length;
    let h = 0;
    for (const count of Object.values(buckets)) {
        const p = count / n;
        h -= p * Math.log2(p);
    }
    return h;
}

/**
 * Picks the next guess by maximising expected information gain (entropy).
 * All codes that share the exact maximum entropy are collected into a pool
 * and one is chosen at random, so the solver varies its guesses across games.
 * Within the pool, codes that are still valid candidates are preferred
 * (they may directly hit the secret).
 *
 * @param {import('./game.js').Code[]} candidates   - Remaining possible secrets.
 * @param {import('./game.js').Code[]} allPossible  - Full set of codes to search
 *                                                    as potential guesses.
 * @returns {import('./game.js').Code} A max-entropy guess chosen at random
 *                                     among all tied codes.
 */
export function pickGuess(candidates, allPossible) {
    if (candidates.length === 1) return candidates[0];

    const candidateSet = new Set(candidates.map(c => c.join(',')));

    const scored = allPossible.map(guess => ({
        guess,
        h:           entropy(candidates, guess),
        isCandidate: candidateSet.has(guess.join(',')),
    }));

    const bestH = Math.max(...scored.map(s => s.h));

    // All guesses that share the exact maximum entropy.
    const pool = scored.filter(s => s.h === bestH);

    // Prefer guesses that are still valid candidates (may win outright).
    const candidatePool = pool.filter(s => s.isCandidate);
    const finalPool = candidatePool.length > 0 ? candidatePool : pool;

    return finalPool[Math.floor(Math.random() * finalPool.length)].guess;
}

/**
 * Runs a complete solver game loop against a known secret and returns the
 * sequence of guesses made.
 *
 * @param {import('./game.js').Code}   secret      - The secret to solve.
 * @param {import('./game.js').Code[]} allPossible - Full code space (from allCodes()).
 * @returns {import('./game.js').Code[]} Ordered list of guesses until the secret
 *                                       was found (last entry scores 4 bulls).
 */
export function solve(secret, allPossible) {
    let candidates = [...allPossible];
    const guesses = [];

    while (true) {
        const guess = pickGuess(candidates, allPossible);
        guesses.push(guess);

        const s = score(secret, guess);
        if (s.bulls === secret.length) break;

        candidates = filterCandidates(candidates, guess, s);
    }

    return guesses;
}
