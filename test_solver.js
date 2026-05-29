import assert from 'assert';
import { score, allCodes, filterCandidates } from './game.js';
import { pickGuess, solve } from './solver.js';

const DEFAULT_LENGTH   = 4;
const DEFAULT_ALPHABET = [0, 1, 2, 3, 4, 5];
const ALL = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);

// Theoretical maximum guesses for entropy-based solver on this config.
const MAX_GUESSES = 7;

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`  PASS  ${name}`);
        passed++;
    } catch (err) {
        console.error(`  FAIL  ${name}`);
        console.error(`        ${err.message}`);
        failed++;
    }
}

// --- pickGuess() ---

console.log('\npickGuess()');

test('returns a valid code (correct length and alphabet)', () => {
    const candidates = ALL.slice(0, 50);
    const guess = pickGuess(candidates, ALL);
    assert.strictEqual(guess.length, DEFAULT_LENGTH);
    const set = new Set(DEFAULT_ALPHABET);
    assert(guess.every(v => set.has(v)));
});

test('with one candidate left, returns that candidate exactly', () => {
    const only = [[2, 4, 0, 1]];
    const guess = pickGuess(only, ALL);
    assert.deepStrictEqual(guess, only[0]);
});

// --- solve() ---

console.log('\nsolve()');

const FIXED_SECRETS = [
    [1, 2, 3, 4],
    [0, 5, 4, 3],
    [5, 0, 1, 2],
    [3, 1, 4, 0],
];

for (const secret of FIXED_SECRETS) {
    test(`solves [${secret}] in ≤${MAX_GUESSES} guesses`, () => {
        const guesses = solve(secret, ALL);
        assert(
            guesses.length <= MAX_GUESSES,
            `took ${guesses.length} guesses`
        );
    });

    test(`last guess scores 4 bulls on [${secret}]`, () => {
        const guesses = solve(secret, ALL);
        const last = guesses[guesses.length - 1];
        const s = score(secret, last);
        assert.strictEqual(s.bulls, DEFAULT_LENGTH);
    });
}

test('candidate pool strictly shrinks every turn', () => {
    const secret = [2, 5, 0, 3];
    let candidates = [...ALL];
    let prevSize = candidates.length;

    while (true) {
        const guess = pickGuess(candidates, ALL);
        const s = score(secret, guess);
        if (s.bulls === DEFAULT_LENGTH) break;

        candidates = filterCandidates(candidates, guess, s);
        assert(
            candidates.length < prevSize,
            `pool did not shrink: ${prevSize} → ${candidates.length}`
        );
        prevSize = candidates.length;
    }
});

test('solver never returns a code inconsistent with prior observations', () => {
    const secret = [0, 2, 4, 1];
    let candidates = [...ALL];
    const history = [];

    while (true) {
        const guess = pickGuess(candidates, ALL);
        const s = score(secret, guess);
        history.push({ guess, score: s });
        if (s.bulls === DEFAULT_LENGTH) break;

        candidates = filterCandidates(candidates, guess, s);
        // Every remaining candidate must satisfy all history entries.
        for (const { guess: g, score: expected } of history) {
            assert(candidates.every(c => {
                const actual = score(c, g);
                return actual.bulls === expected.bulls && actual.cows === expected.cows;
            }));
        }
    }
});

// --- summary ---

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
