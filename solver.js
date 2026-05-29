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
 * Picks the next guess that maximises expected information gain (entropy)
 * over the remaining candidate pool. Searches all possible codes as potential
 * guesses so that a non-candidate code can be chosen if it splits better.
 * When entropy is tied, a code that is still a valid candidate is preferred
 * (it may directly hit the secret).
 *
 * @param {import('./game.js').Code[]} candidates   - Remaining possible secrets.
 * @param {import('./game.js').Code[]} allPossible  - Full set of codes to search
 *                                                    as potential guesses.
 * @returns {import('./game.js').Code} The guess with the highest entropy.
 */
export function pickGuess(candidates, allPossible) {
    if (candidates.length === 1) return candidates[0];

    const candidateSet = new Set(candidates.map(c => c.join(',')));

    let best = null;
    let bestEntropy = -Infinity;
    let bestIsCandidate = false;

    for (const guess of allPossible) {
        const h = entropy(candidates, guess);
        const isCandidate = candidateSet.has(guess.join(','));

        const better =
            h > bestEntropy ||
            (h === bestEntropy && isCandidate && !bestIsCandidate);

        if (better) {
            best = guess;
            bestEntropy = h;
            bestIsCandidate = isCandidate;
        }
    }

    return best;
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
