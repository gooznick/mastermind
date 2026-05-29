# Bulls and Cows — Project Brief

## What This Is

A web-based Bulls and Cows / Mastermind-style guessing game, deployed as a GitHub Pages static site (pure HTML/CSS/JS, no backend).

**Core rules:**
- Secret code: 4 positions (configurable), chosen from 6 possible values (configurable)
- No repeated values in the secret code
- Feedback per guess: **Bulls** (right value, right position) + **Cows** (right value, wrong position)

## Game Modes

Two modes, both must be supported:

1. **Human vs Computer** — computer holds a secret, human guesses
2. **Computer Solver** — human picks a secret, entropy-based AI solves it

## Implementation Phases (ordered TODOs)

### Phase 1 — Core Logic (no UI)
- Represent codes as arrays of values (digits first, colors later)
- `score(secret, guess) → { bulls, cows }` function
- All possible codes enumeration
- Filter remaining candidates given a guess and its score

**Phase 1 Tests:** Correctness of `score()` (bulls/cows counts), size of `allCodes()` output, that `filterCandidates()` retains only consistent codes, and that `generateSecret()` produces valid codes.

### Phase 2 — Entropy-Based Solver
- For each candidate guess, compute the entropy over score distributions across remaining candidates
- Pick the guess with maximum expected information gain
- Must work for any (length, alphabet-size) configuration

**Phase 2 Tests:** Solver always guesses within the theoretical maximum, the candidate pool strictly shrinks each turn, and the solver converges to the correct secret.

### Phase 3 — Easter Egg (Cheating Mode)
- Hidden mode: computer does NOT commit to a fixed secret upfront
- After each guess, picks the score that leaves the most candidates alive (never gives bulls === length while >1 candidate remains)
- Game ends when 1 candidate remains: the player has cornered the computer and the honest score is returned
- Calling `respond()` with 0 candidates (impossible state) returns `null`
- Must be invisible to the user — scores returned are always self-consistent with prior history
- Activation method: TBD (hidden gesture, key combo, or URL param)

**Phase 3 Tests:** Every score is consistent with full prior history, bulls=4 is never given while >1 candidates remain, the pool never grows, `respond()` returns `null` after game over, and no history contradiction across multiple random games.

### Phase 4 — Web UI (GitHub Pages)
- Static site, no build step or minimal build
- Display uses **color pegs** from the start (4 positions, 6 colors) — no digit fallback
- **Two-column simultaneous layout**: both players guess each other's secret in the same turn
  - **Computer column** (left): shows the computer's guesses against the human's secret; human enters feedback (bulls + cows) after each computer guess
  - **Human column** (right): shows the human's guesses against the computer's secret; human picks colored pegs for their guess; computer responds with feedback
- Each column can be individually hidden/shown via a toggle widget (e.g. collapse button), so a player can focus on one side at a time
- Turn flow: human submits feedback for the computer's last guess **and** submits their own guess → computer processes both and advances to the next turn
- Win/loss state shown per column independently

**Phase 4 Tests:** Manual checklist — page loads without console errors, both columns render correctly, each column can be hidden and restored, human feedback input is validated (bulls+cows ≤ 4, non-negative), invalid peg selections are rejected, win condition shown correctly in the relevant column.

### Phase 5 — Configurable & Visual
- Allow player to configure: number of positions, number of colors/values
- Swap digit display for colored circles
- Eventually: configurable icons/themes

**Phase 5 Tests:** `allCodes()` produces the correct count for non-default configurations, solver solves games of different sizes, and the UI resets cleanly when configuration changes.

## Key Design Constraints

- **No backend** — all logic runs client-side
- **Extensible** — code length and alphabet size must be parameters, not hardcoded
- **No repeated values** in the secret (at least for the default mode)
- Logic must be fully testable independent of UI
- **All functions must be documented** — each function needs a JSDoc comment describing its purpose, parameter types, and return type

## Files to Create (rough plan)

```
index.html          # entry point for GitHub Pages
game.js             # core logic: score(), generateSecret(), filterCandidates()
solver.js           # entropy-based solver
cheat.js            # easter egg cheating mode
ui.js               # DOM interaction
style.css           # styling
```
