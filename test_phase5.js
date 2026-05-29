import assert from 'assert';
import { allCodes } from './game.js';
import { solve } from './solver.js';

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

// --- allCodes() with non-default configs ---

console.log('\nallCodes() — non-default configurations');

test('3 positions, 5 colors → 60 codes (P(5,3))', () => {
    assert.strictEqual(allCodes(3, [0,1,2,3,4]).length, 60);
});

test('5 positions, 6 colors → 720 codes (P(6,5))', () => {
    assert.strictEqual(allCodes(5, [0,1,2,3,4,5]).length, 720);
});

test('4 positions, 8 colors → 1680 codes (P(8,4))', () => {
    assert.strictEqual(allCodes(4, [0,1,2,3,4,5,6,7]).length, 1680);
});

test('3 positions, 3 colors → 6 codes (P(3,3))', () => {
    assert.strictEqual(allCodes(3, [0,1,2]).length, 6);
});

// --- solver works across different configs ---

console.log('\nsolve() — different configurations');

const configs = [
    { length: 3, alphabet: [0,1,2,3,4],     maxGuesses: 5,  secret: [2,0,4]     },
    { length: 5, alphabet: [0,1,2,3,4,5],   maxGuesses: 8,  secret: [0,2,4,1,3] },
    { length: 4, alphabet: [0,1,2,3,4,5,6,7], maxGuesses: 7, secret: [7,3,0,5]  },
];

for (const { length, alphabet, maxGuesses, secret } of configs) {
    const all = allCodes(length, alphabet);
    test(`solves length=${length}, colors=${alphabet.length} within ${maxGuesses} guesses`, () => {
        const guesses = solve(secret, all);
        assert(guesses.length <= maxGuesses, `took ${guesses.length} guesses`);
    });
}

// --- summary ---

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
