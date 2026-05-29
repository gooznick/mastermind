/**
 * @typedef {Array<number|string>} Code
 * A sequence of values representing a guess or secret. Values are drawn from
 * an alphabet with no repetition within a single code.
 * Example: [1, 3, 0, 5]
 */

/**
 * @typedef {Object} Score
 * @property {number} bulls - Positions where guess matches secret exactly.
 * @property {number} cows  - Values present in secret but in wrong position.
 */

/**
 * Computes the bulls-and-cows score for a guess against a secret.
 *
 * @param {Code} secret - The hidden code to guess.
 * @param {Code} guess  - The player's guess. Must be the same length as secret.
 * @returns {Score}
 */
export function score(secret, guess) {
    let bulls = 0;
    let cows = 0;
    for (let i = 0; i < secret.length; i++) {
        if (secret[i] === guess[i]) {
            bulls++;
        } else if (secret.includes(guess[i])) {
            cows++;
        }
    }
    return { bulls, cows };
}

/**
 * Generates all valid codes of a given length from an alphabet, with no
 * repeated values within a code. Order of codes is lexicographic by alphabet
 * index.
 *
 * @param {number}          length   - Number of positions in each code.
 * @param {Array<number|string>} alphabet - Pool of distinct values to draw from.
 *                                         Must have at least `length` elements.
 * @returns {Code[]} Array of all valid codes (P(alphabet.length, length) total).
 */
export function allCodes(length, alphabet) {
    const results = [];
    function build(current) {
        if (current.length === length) {
            results.push([...current]);
            return;
        }
        for (const val of alphabet) {
            if (!current.includes(val)) {
                current.push(val);
                build(current);
                current.pop();
            }
        }
    }
    build([]);
    return results;
}

/**
 * Filters a list of candidate codes, keeping only those consistent with an
 * observed (guess, score) pair. A candidate is consistent if scoring it
 * against the guess produces the same bulls and cows.
 *
 * @param {Code[]} candidates  - Current pool of possible codes.
 * @param {Code}   guess       - The guess that was scored.
 * @param {Score}  scoreResult - The score returned for that guess.
 * @returns {Code[]} Subset of candidates consistent with the observation.
 */
export function filterCandidates(candidates, guess, scoreResult) {
    return candidates.filter(c => {
        const s = score(c, guess);
        return s.bulls === scoreResult.bulls && s.cows === scoreResult.cows;
    });
}

/**
 * Generates a random secret code with no repeated values.
 *
 * @param {number}          length   - Number of positions in the code.
 * @param {Array<number|string>} alphabet - Pool of distinct values to draw from.
 *                                         Must have at least `length` elements.
 * @returns {Code} A randomly chosen valid code.
 */
export function generateSecret(length, alphabet) {
    const pool = [...alphabet].sort(() => Math.random() - 0.5);
    return pool.slice(0, length);
}
