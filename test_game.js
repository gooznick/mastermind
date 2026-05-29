import assert from 'assert';
import { score, allCodes, filterCandidates, generateSecret } from './game.js';

const DEFAULT_LENGTH   = 4;
const DEFAULT_ALPHABET = [0, 1, 2, 3, 4, 5];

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

function scoresEqual(a, b) {
    return a.bulls === b.bulls && a.cows === b.cows;
}

// --- score() ---

console.log('\nscore()');

test('exact match → 4 bulls, 0 cows', () => {
    assert(scoresEqual(score([1,2,3,4], [1,2,3,4]), { bulls:4, cows:0 }));
});

test('all correct values, all wrong positions → 0 bulls, 4 cows', () => {
    assert(scoresEqual(score([1,2,3,4], [4,3,2,1]), { bulls:0, cows:4 }));
});

test('two values correct but misplaced → 0 bulls, 2 cows', () => {
    assert(scoresEqual(score([1,2,3,4], [5,0,1,2]), { bulls:0, cows:2 }));
});

test('one bull, one cow', () => {
    assert(scoresEqual(score([1,2,3,4], [1,5,4,0]), { bulls:1, cows:1 }));
});

test('no match at all → 0 bulls, 0 cows', () => {
    assert(scoresEqual(score([1,2,3,4], [5,0,5,0]), { bulls:0, cows:0 }));
});

test('two bulls, no cows', () => {
    assert(scoresEqual(score([1,2,3,4], [1,2,5,0]), { bulls:2, cows:0 }));
});

// --- allCodes() ---

console.log('\nallCodes()');

test('default config (length=4, 6 values) → 360 codes', () => {
    const codes = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    assert.strictEqual(codes.length, 360); // P(6,4) = 6×5×4×3
});

test('every code has the correct length', () => {
    const codes = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    assert(codes.every(c => c.length === DEFAULT_LENGTH));
});

test('every code uses only alphabet values', () => {
    const codes = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    const set = new Set(DEFAULT_ALPHABET);
    assert(codes.every(c => c.every(v => set.has(v))));
});

test('every code has no repeated values', () => {
    const codes = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    assert(codes.every(c => new Set(c).size === c.length));
});

test('no duplicate codes in output', () => {
    const codes = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    const strs = codes.map(c => c.join(','));
    assert.strictEqual(new Set(strs).size, codes.length);
});

// --- filterCandidates() ---

console.log('\nfilterCandidates()');

test('every surviving candidate scores consistently against the guess', () => {
    const all = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    const guess = [1, 2, 3, 4];
    const target = { bulls: 1, cows: 1 };
    const filtered = filterCandidates(all, guess, target);
    assert(filtered.length > 0);
    assert(filtered.every(c => scoresEqual(score(c, guess), target)));
});

test('exact-match filter leaves exactly one candidate', () => {
    const all = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    const secret = [0, 3, 5, 1];
    const filtered = filterCandidates(all, secret, { bulls: 4, cows: 0 });
    assert.strictEqual(filtered.length, 1);
    assert.deepStrictEqual(filtered[0], secret);
});

test('zero-match filter removes the guess itself', () => {
    const all = allCodes(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    const guess = [1, 2, 3, 4];
    const filtered = filterCandidates(all, guess, { bulls: 0, cows: 0 });
    assert(!filtered.some(c => c.join(',') === guess.join(',')));
});

// --- generateSecret() ---

console.log('\ngenerateSecret()');

test('returns correct length', () => {
    const s = generateSecret(DEFAULT_LENGTH, DEFAULT_ALPHABET);
    assert.strictEqual(s.length, DEFAULT_LENGTH);
});

test('all values are from the alphabet', () => {
    const set = new Set(DEFAULT_ALPHABET);
    for (let i = 0; i < 20; i++) {
        const s = generateSecret(DEFAULT_LENGTH, DEFAULT_ALPHABET);
        assert(s.every(v => set.has(v)));
    }
});

test('no repeated values', () => {
    for (let i = 0; i < 20; i++) {
        const s = generateSecret(DEFAULT_LENGTH, DEFAULT_ALPHABET);
        assert.strictEqual(new Set(s).size, DEFAULT_LENGTH);
    }
});

// --- summary ---

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
