import { score, allCodes, generateSecret, filterCandidates } from './game.js';
import { pickGuess } from './solver.js';
import { createCheatGame } from './cheat.js';

/** All available colors (supports up to 8). */
const ALL_COLORS      = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#3498db','#9b59b6','#1abc9c','#e91e8c'];
const ALL_COLOR_NAMES = ['אדום','כתום','צהוב','ירוק','כחול','סגול','טורקיז','ורוד'];

/**
 * @typedef {Object} Config
 * @property {number} length    - Number of peg positions.
 * @property {number} numColors - Number of colors in the palette (≥ length).
 */

/** @type {Config} Active game configuration. */
const config = { length: 4, numColors: 6 };

/**
 * Returns the current alphabet (color indices) based on config.
 * @returns {number[]}
 */
function alphabet() { return Array.from({ length: config.numColors }, (_, i) => i); }

/** Computed once when the config modal is confirmed. */
let ALL = [];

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
    computerCandidates: [],
    computerGuess:      null,
    computerHistory:    [],
    computerDone:       false,

    computerSecret:     [],
    selectedBulls:      0,
    selectedCows:       0,
    humanGuess:         [],
    targetSlot:         0,
    humanHistory:       [],
    humanDone:          false,

    cheatGame:          null,
};

// ── Bootstrap ───────────────────────────────────────────────────────────────

bindEvents();
renderSettings();
openModal();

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
        el.style.background = ALL_COLORS[colorIndex];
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
    for (let i = 0; i < config.length; i++) {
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
    scoreDiv.appendChild(makeScoreSelector('bulls', '♦ בול',   state.selectedBulls));
    scoreDiv.appendChild(makeScoreSelector('cows',  '◇ פגיעה', state.selectedCows));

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
    alphabet().forEach(i => {
        const peg = document.createElement('div');
        peg.className = 'palette-peg';
        peg.style.background = ALL_COLORS[i];
        peg.title = ALL_COLOR_NAMES[i];
        peg.dataset.color = i;
        if (state.humanGuess.includes(i)) peg.classList.add('used'); // null entries never match a color index
        peg.addEventListener('click', () => onPaletteClick(i));
        palette.appendChild(peg);
    });

    // Filled slots
    const slots = el('div', 'guess-slots');
    for (let i = 0; i < config.length; i++) {
        const slot = document.createElement('div');
        slot.className = 'guess-slot';
        if (state.humanGuess[i] !== null) {
            slot.style.background = ALL_COLORS[state.humanGuess[i]];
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
    for (let i = from; i < config.length; i++) {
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
        bulls = state.selectedBulls;
        cows  = state.selectedCows;
        if (!validateScore(bulls, cows)) return;

        const remaining = filterCandidates(
            state.computerCandidates, state.computerGuess, { bulls, cows }
        );
        if (remaining.length === 0 && bulls !== config.length) {
            alert('משוב לא חוקי. נסה שנית.');
            return;
        }
    }

    if (humanActive && state.humanGuess.includes(null)) {
        alert(`יש לבחור בדיוק ${config.length} צבעים לפני השליחה.`);
        return;
    }

    // All active sides valid — now update state.
    if (computerActive) {
        state.computerHistory.push({ guess: state.computerGuess, bulls, cows });
        state.selectedBulls = 0;
        state.selectedCows  = 0;

        if (bulls === config.length) {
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
        state.humanGuess  = Array(config.length).fill(null);
        state.targetSlot  = 0;
        if (s.bulls === config.length) state.humanDone = true;
    }

    render();
    document.getElementById('settings-toggle').style.display = 'none';
}

/**
 * Renders the config buttons inside the modal. Selecting a value updates
 * `config` immediately but does NOT start the game or compute allCodes().
 * The heavy computation happens only when the modal's start button is clicked.
 */
function renderSettings() {
    const LENGTH_OPTIONS = [3, 4, 5, 6];
    const COLOR_OPTIONS  = [4, 5, 6, 7, 8];

    function makeSettingBtns(containerId, options, current, onChange) {
        const wrap = document.getElementById(containerId);
        wrap.innerHTML = '';
        options.forEach(v => {
            const btn = el('button', 'setting-btn' + (v === current ? ' active' : ''), String(v));
            btn.addEventListener('click', () => { onChange(v); renderSettings(); });
            wrap.appendChild(btn);
        });
    }

    makeSettingBtns('setting-length', LENGTH_OPTIONS, config.length, v => {
        config.length = v;
        if (config.numColors < v) config.numColors = v;
    });

    makeSettingBtns('setting-colors', COLOR_OPTIONS, config.numColors, v => {
        config.numColors = v;
        if (config.length > v) config.length = v;
    });
}

/** Opens the config modal and refreshes its buttons. */
function openModal() {
    renderSettings();
    document.getElementById('config-modal').classList.add('open');
}

/** Closes the config modal. */
function closeModal() {
    document.getElementById('config-modal').classList.remove('open');
}

/**
 * Called when the modal's start button is clicked: computes the full code
 * space for the chosen config (the only place allCodes() is invoked), then
 * starts a fresh game.
 */
function onModalStart() {
    ALL = allCodes(config.length, alphabet());
    closeModal();
    startGame();
}

/** Resets all game state and re-renders for a fresh game. */
function startGame() {
    state.computerCandidates = [...ALL];
    state.computerGuess      = null;
    state.computerHistory    = [];
    state.computerDone       = false;

    state.computerSecret  = generateSecret(config.length, alphabet());
    state.selectedBulls   = 0;
    state.selectedCows    = 0;
    state.humanGuess      = Array(config.length).fill(null);
    state.targetSlot      = 0;
    state.humanHistory    = [];
    state.humanDone       = false;
    state.cheatGame       = null;

    const egg = document.getElementById('cheat-btn');
    egg.classList.remove('activated');
    egg.title = 'מצב מיוחד';

    // ⚙️ is visible at game start; hidden after first submit.
    document.getElementById('settings-toggle').style.display = '';

    state.computerGuess = pickGuess(state.computerCandidates, ALL);
    render();
}

/** Wires up all static event listeners. */
function bindEvents() {
    document.getElementById('submit-turn').addEventListener('click', onSubmitTurn);
    document.getElementById('new-game').addEventListener('click', openModal);
    document.getElementById('settings-toggle').addEventListener('click', openModal);
    document.getElementById('modal-start').addEventListener('click', onModalStart);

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
 * Creates a stepper widget (▲ / value / ▼) for bulls or cows feedback.
 * Up/down buttons increment or decrement the value within [0, LENGTH].
 *
 * @param {'bulls'|'cows'} type    - Which counter this stepper controls.
 * @param {string}         label   - Display label shown above the stepper.
 * @param {number}         current - Currently selected value.
 * @returns {HTMLElement}
 */
function makeScoreSelector(type, label, current) {
    const wrap = el('div', 'score-stepper');
    wrap.appendChild(el('span', 'score-label', label));

    const up = el('button', 'stepper-btn stepper-up', '▲');
    const display = el('span', 'stepper-value', String(current));
    const down = el('button', 'stepper-btn stepper-down', '▼');

    up.addEventListener('click', () => {
        if (type === 'bulls') state.selectedBulls = Math.min(config.length, state.selectedBulls + 1);
        else                  state.selectedCows  = Math.min(config.length, state.selectedCows  + 1);
        renderComputerColumn();
    });

    down.addEventListener('click', () => {
        if (type === 'bulls') state.selectedBulls = Math.max(0, state.selectedBulls - 1);
        else                  state.selectedCows  = Math.max(0, state.selectedCows  - 1);
        renderComputerColumn();
    });

    wrap.append(up, display, down);
    return wrap;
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
 * Validates that a bulls+cows score is plausible for the current code length.
 * @param {number} bulls
 * @param {number} cows
 * @returns {boolean}
 */
/**
 * Validates that a bulls+cows score is plausible for the current code length.
 * Values always come from state (integer, 0–LENGTH) so only the sum is checked.
 * @param {number} bulls
 * @param {number} cows
 * @returns {boolean}
 */
function validateScore(bulls, cows) {
    if (bulls + cows > config.length) {
        alert(`סך בול + פגיעה לא יכול לעלות על ${config.length}.`);
        return false;
    }
    return true;
}
