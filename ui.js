import { score, allCodes, generateSecret, filterCandidates } from './game.js';
import { pickGuess } from './solver.js';
import { createCheatGame } from './cheat.js';

/** @type {number} Number of peg positions */
const LENGTH = 4;

/** @type {Array<number>} Alphabet of color indices */
const ALPHABET = [0, 1, 2, 3, 4, 5];

/** @type {string[]} CSS color values, indexed by alphabet value */
const COLORS = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6'];

/** @type {string[]} Human-readable color names, indexed by alphabet value */
const COLOR_NAMES = ['אדום', 'כתום', 'צהוב', 'ירוק', 'כחול', 'סגול'];

/** @type {import('./game.js').Code[]} All valid codes for the default config */
const ALL = allCodes(LENGTH, ALPHABET);

// ── Game state ──────────────────────────────────────────────────────────────

/**
 * @typedef {Object} TurnRecord
 * @property {import('./game.js').Code}  guess
 * @property {number} bulls
 * @property {number} cows
 */

/**
 * @typedef {Object} GameState
 * @property {import('./game.js').Code[]}  computerCandidates - Remaining candidates for the solver.
 * @property {import('./game.js').Code}    computerGuess      - Current pending guess by the solver.
 * @property {TurnRecord[]}               computerHistory    - History of solver turns.
 * @property {boolean}                    computerDone       - True once solver has found the secret.
 * @property {import('./game.js').Code}   computerSecret     - The computer's fixed secret (unknown to human).
 * @property {number[]}                   humanGuess         - Peg slots filled by the human so far (0–LENGTH).
 * @property {TurnRecord[]}              humanHistory        - History of human turns.
 * @property {boolean}                    humanDone          - True once human has found the secret.
 * @property {ReturnType<createCheatGame>|null} cheatGame   - Active cheat game instance, or null in normal mode.
 */

/** @type {GameState} */
const state = {
    computerCandidates: [...ALL],
    computerGuess:      null,
    computerHistory:    [],
    computerDone:       false,

    computerSecret:     generateSecret(LENGTH, ALPHABET),
    humanGuess:         Array(LENGTH).fill(null), // sparse: null = empty slot
    targetSlot:         0,                        // slot index that the next palette click fills
    humanHistory:       [],
    humanDone:          false,

    cheatGame:          null,
};

// ── Bootstrap ───────────────────────────────────────────────────────────────

state.computerGuess = pickGuess(state.computerCandidates, ALL);
render();
bindEvents();

// ── Rendering ───────────────────────────────────────────────────────────────

/** Rebuilds the entire UI from state. */
/**
 * Returns true if the given column element is currently collapsed (hidden).
 * @param {string} colId - Element id of the column.
 * @returns {boolean}
 */
function isHidden(colId) {
    return document.getElementById(colId).classList.contains('collapsed');
}

function render() {
    renderComputerColumn();
    renderHumanColumn();
    const allInactive =
        (state.computerDone || isHidden('col-computer')) &&
        (state.humanDone    || isHidden('col-human'));
    document.getElementById('submit-turn').disabled = allInactive;
    document.getElementById('submit-turn').textContent =
        state.computerDone && state.humanDone ? 'המשחק נגמר' : 'שלח תור';
}

/**
 * Creates a colored peg element.
 * @param {number|null} colorIndex - Alphabet index, or null for an empty slot.
 * @returns {HTMLElement}
 */
function makePeg(colorIndex) {
    const el = document.createElement('div');
    el.className = 'peg';
    if (colorIndex !== null && colorIndex !== undefined) {
        el.style.background = COLORS[colorIndex];
    } else {
        el.classList.add('empty');
    }
    return el;
}

/**
 * Creates a row of four feedback dots (bulls = solid dark, cows = solid light,
 * misses = hollow). Dots are arranged bulls-first.
 * @param {number} bulls
 * @param {number} cows
 * @returns {HTMLElement}
 */
function makeFeedbackDots(bulls, cows) {
    const el = document.createElement('div');
    el.className = 'feedback';
    for (let i = 0; i < LENGTH; i++) {
        const dot = document.createElement('div');
        dot.className = 'fb-dot ' + (i < bulls ? 'fb-bull' : i < bulls + cows ? 'fb-cow' : 'fb-miss');
        el.appendChild(dot);
    }
    return el;
}

/**
 * Creates a history row showing a guess and its feedback.
 * @param {number}                        turn  - 1-based turn number.
 * @param {import('./game.js').Code}      guess
 * @param {number}                        bulls
 * @param {number}                        cows
 * @returns {HTMLElement}
 */
function makeHistoryRow(turn, guess, bulls, cows) {
    const row = document.createElement('div');
    row.className = 'history-row';

    const num = document.createElement('span');
    num.className = 'turn-num';
    num.textContent = turn;

    const pegs = document.createElement('div');
    pegs.className = 'pegs';
    guess.forEach(c => pegs.appendChild(makePeg(c)));

    row.appendChild(num);
    row.appendChild(pegs);
    row.appendChild(makeFeedbackDots(bulls, cows));
    return row;
}

/** Redraws the computer (solver) column. */
function renderComputerColumn() {
    const histEl   = document.getElementById('computer-history');
    const inputEl  = document.getElementById('computer-input');
    histEl.innerHTML  = '';
    inputEl.innerHTML = '';

    state.computerHistory.forEach(({ guess, bulls, cows }, i) => {
        histEl.appendChild(makeHistoryRow(i + 1, guess, bulls, cows));
    });

    if (state.computerDone) {
        inputEl.appendChild(makeBanner(`המחשב פיצח ב־${state.computerHistory.length} ניחושים!`, 'win'));
        return;
    }

    const turnNum = state.computerHistory.length + 1;

    const label = el('div', 'input-label', `תור ${turnNum} — ניחוש המחשב:`);
    const pegRow = el('div', 'computer-guess-pegs');
    state.computerGuess.forEach(c => pegRow.appendChild(makePeg(c)));

    const scoreDiv = el('div', 'score-inputs');
    scoreDiv.appendChild(makeScoreField('bulls', 'input-bulls', '♦ בול'));
    scoreDiv.appendChild(makeScoreField('cows',  'input-cows',  '◇ פגיעה'));

    inputEl.append(label, pegRow, scoreDiv);
}

/** Redraws the human (player) column. */
function renderHumanColumn() {
    const histEl  = document.getElementById('human-history');
    const inputEl = document.getElementById('human-input');
    histEl.innerHTML  = '';
    inputEl.innerHTML = '';

    state.humanHistory.forEach(({ guess, bulls, cows }, i) => {
        histEl.appendChild(makeHistoryRow(i + 1, guess, bulls, cows));
    });

    if (state.humanDone) {
        inputEl.appendChild(makeBanner(`פיצחת ב־${state.humanHistory.length} ניחושים!`, 'win'));
        return;
    }

    const turnNum = state.humanHistory.length + 1;

    const label = el('div', 'input-label', `תור ${turnNum} — בחר ניחוש (ללא חזרות):`);

    // Color palette
    const palette = el('div', 'palette');
    ALPHABET.forEach(i => {
        const peg = document.createElement('div');
        peg.className = 'palette-peg';
        peg.style.background = COLORS[i];
        peg.title = COLOR_NAMES[i];
        peg.dataset.color = i;
        if (state.humanGuess.includes(i)) peg.classList.add('used'); // null entries never match a color index
        peg.addEventListener('click', () => onPaletteClick(i));
        palette.appendChild(peg);
    });

    // Filled slots
    const slots = el('div', 'guess-slots');
    for (let i = 0; i < LENGTH; i++) {
        const slot = document.createElement('div');
        slot.className = 'guess-slot';
        if (state.humanGuess[i] !== null) {
            slot.style.background = COLORS[state.humanGuess[i]];
            slot.classList.add('filled');
        }
        if (i === state.targetSlot) slot.classList.add('targeted');
        slot.addEventListener('click', () => onSlotClick(i));
        slots.appendChild(slot);
    }

    inputEl.append(label, palette, slots);
}

// ── Event handlers ───────────────────────────────────────────────────────────

/**
 * Fills the targeted slot with the chosen color, then advances the target to
 * the next empty slot. Ignores clicks if the color is already used.
 * @param {number} colorIndex
 */
function onPaletteClick(colorIndex) {
    if (state.humanDone) return;
    if (state.humanGuess.includes(colorIndex)) return;
    if (state.targetSlot === null) return;

    state.humanGuess[state.targetSlot] = colorIndex;

    // Advance target to the next empty slot (wrap around if needed).
    const next = nextEmptySlot(state.targetSlot + 1) ?? nextEmptySlot(0);
    state.targetSlot = next;

    renderHumanColumn();
}

/**
 * Clicking a filled slot clears it and retargets it.
 * Clicking an empty slot moves the target cursor to that slot.
 * @param {number} slotIndex
 */
function onSlotClick(slotIndex) {
    if (state.humanDone) return;
    if (state.humanGuess[slotIndex] !== null) {
        state.humanGuess[slotIndex] = null;
    }
    state.targetSlot = slotIndex;
    renderHumanColumn();
}

/**
 * Returns the first empty slot index at or after `from`, or null if none.
 * @param {number} from
 * @returns {number|null}
 */
function nextEmptySlot(from) {
    for (let i = from; i < LENGTH; i++) {
        if (state.humanGuess[i] === null) return i;
    }
    return null;
}

/** Processes one full turn: validates inputs, updates state, re-renders. */
function onSubmitTurn() {
    const computerActive = !state.computerDone && !isHidden('col-computer');
    const humanActive    = !state.humanDone    && !isHidden('col-human');

    // Validate all active sides before modifying any state.
    let bulls, cows;
    if (computerActive) {
        bulls = inputInt('input-bulls');
        cows  = inputInt('input-cows');
        if (!validateScore(bulls, cows)) return;

        const remaining = filterCandidates(
            state.computerCandidates, state.computerGuess, { bulls, cows }
        );
        if (remaining.length === 0 && bulls !== LENGTH) {
            alert('משוב לא חוקי. נסה שנית.');
            return;
        }
    }

    if (humanActive && state.humanGuess.includes(null)) {
        alert(`יש לבחור בדיוק ${LENGTH} צבעים לפני השליחה.`);
        return;
    }

    // All active sides valid — now update state.
    if (computerActive) {
        state.computerHistory.push({ guess: state.computerGuess, bulls, cows });

        if (bulls === LENGTH) {
            state.computerDone = true;
        } else {
            state.computerCandidates = filterCandidates(
                state.computerCandidates, state.computerGuess, { bulls, cows }
            );
            state.computerGuess = pickGuess(state.computerCandidates, ALL);
        }
    }

    if (humanActive) {
        const s = state.cheatGame
            ? state.cheatGame.respond(state.humanGuess)
            : score(state.computerSecret, state.humanGuess);
        state.humanHistory.push({ guess: [...state.humanGuess], bulls: s.bulls, cows: s.cows });
        state.humanGuess  = Array(LENGTH).fill(null);
        state.targetSlot  = 0;
        if (s.bulls === LENGTH) state.humanDone = true;
    }

    render();
}

/** Wires up all static event listeners. */
function bindEvents() {
    document.getElementById('submit-turn').addEventListener('click', onSubmitTurn);

    document.getElementById('cheat-btn').addEventListener('click', () => {
        const btn = document.getElementById('cheat-btn');
        if (state.cheatGame || state.humanDone) return;

        // Build the cheat game from codes still consistent with all prior human turns.
        let remaining = [...ALL];
        for (const { guess, bulls, cows } of state.humanHistory) {
            remaining = filterCandidates(remaining, guess, { bulls, cows });
        }
        state.cheatGame = createCheatGame(remaining);

        btn.classList.add('activated');
        btn.title = '';
    });

    document.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const col = document.getElementById(btn.dataset.target);
            col.classList.toggle('collapsed');
            btn.textContent = col.classList.contains('collapsed') ? 'הצג' : 'הסתר';
            render();
        });
    });
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Creates a DOM element with optional className and textContent.
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text)      node.textContent = text;
    return node;
}

/**
 * Creates a labeled number input for bull/cow score entry.
 * @param {string} name  - Semantic name (unused beyond id).
 * @param {string} id    - Element id for the input.
 * @param {string} label - Display label text.
 * @returns {HTMLElement}
 */
function makeScoreField(_name, id, label) {
    const field = el('div', 'score-field');
    const lbl   = el('label', '', label);
    const input = document.createElement('input');
    input.type  = 'number';
    input.id    = id;
    input.min   = '0';
    input.max   = String(LENGTH);
    input.value = '0';
    lbl.appendChild(input);
    field.appendChild(lbl);
    return field;
}

/**
 * Creates a banner element with a message.
 * @param {string} text
 * @param {'win'|'lose'} type
 * @returns {HTMLElement}
 */
function makeBanner(text, type) {
    const b = el('div', `banner ${type}`, text);
    return b;
}

/**
 * Reads an integer from a number input field.
 * @param {string} id - Element id.
 * @returns {number}
 */
function inputInt(id) {
    return parseInt(document.getElementById(id).value, 10);
}

/**
 * Validates that a bulls+cows score is plausible for the current code length.
 * @param {number} bulls
 * @param {number} cows
 * @returns {boolean}
 */
function validateScore(bulls, cows) {
    if (!Number.isInteger(bulls) || !Number.isInteger(cows)) {
        alert('בול ופגיעה חייבים להיות מספרים שלמים.');
        return false;
    }
    if (bulls < 0 || cows < 0) {
        alert('בול ופגיעה לא יכולים להיות שליליים.');
        return false;
    }
    if (bulls + cows > LENGTH) {
        alert(`סך בול + פגיעה לא יכול לעלות על ${LENGTH}.`);
        return false;
    }
    return true;
}
