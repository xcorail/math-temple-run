# Sasha's Math Temple

A gentle jungle escape for practising middle-school maths. Play at
https://xcorail.github.io/math-temple-run/.

Help Sasha jump over fallen stones with **Space**, **Up**, or the touch **Jump** button.
**Left** stops Sasha's advance; **Right** resumes it. On touch screens, tap
the temple scene to stop or run (not the HUD or Jump button). Swipes do not
toggle movement. A keyboard-accessible Stop/Run button remains available.
Rocks and pursuing rubble continue while she waits:
this is a tactical dodge, not a safe pause.
**P** or **Escape** pauses the race. Each trail has four untimed puzzle gates:
the runner and danger stop completely while answering. Correct steps give a
forward boost and more breathing room; wrong steps cause a brief slowdown.
Missed jumps stop forward movement at the stone until you jump over it; danger
keeps approaching. A falling rock appears every 4.5 seconds after the first
1.2 seconds, on every trail. Rocks can hit Sasha, including while she jumps.
A hit makes her flash for one second before a 2.5-second slowdown; the same
rock cannot hit twice. Full pause and puzzle gates freeze all hazard timers.
Sasha is a teenage explorer with light brown skin, black curls, and glasses.
The early equation steps ask you to choose between two operations before
entering a numerical answer. Both kinds of mistakes appear in the final review.
Later guided stages keep the earlier operation and numerical answer visible,
including corrections when the earlier answer was wrong.
Every run ends with a worked review of all missed steps, even when you lose or
end the run early. Eight freely selectable trails cover one-step equations,
two-step equations, fraction addition/subtraction, mixed practice, substitution,
elimination, slope-intercept form from two points (enter m and b), and
classifying two y = mx + b lines as parallel, perpendicular, or neither. There are no accounts, backend, analytics, or external fonts.
Only completed trail IDs are saved in device-local storage; answers are not stored.
Original Web Audio music starts after a play button is pressed. Running has a
bright, bouncy swung melody; untimed puzzles have gentle wave sounds. **Sound on/off** controls
mute, and manually pausing the game silences it. No recordings are downloaded.

## Development

Node 24 LTS and npm:

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

For full desktop/phone gameplay checks: `npx playwright install chromium`, then
`npm run test:browser`. These verify every trail, pause behaviour, malformed input,
guided mistakes, and loss reviews using the actual UI.

Open the local URL printed by Vite (including `/math-temple-run/`).
The app uses React, TypeScript, Vite, plain CSS, and an original canvas scene.
Keeping the dependencies small makes this static game easy to maintain.

## Add classroom challenges

- `src/math.ts`: a `Problem` has a displayed equation and ordered `Step`s.
  Each step supplies a prompt, one label per input, rational expected answers,
  and worked explanation lines. Use `rational(n, d)` to normalise answers.
  Guided steps can also have `operation: { options: [choice, choice], correct: index }`.
  Shuffle the correct operation's position and avoid revealing it in the prompt
  or title. The numerical answer follows the operation selection.
  A step answered by a choice instead of typed values uses `labels: []`,
  `answers: []`, and `choice: { options, correct }` (see `lineRelation`).
  Never evaluate answer strings as JavaScript.
- Add a generator and a `Level` to `levels`. Guided problems can have multiple
  steps; later challenges use a final answer or separate x and y inputs.
  A generator accepts an optional random function for reproducible tests.
- Fractions are checked exactly in reduced rational form, including signed
  denominators and exact decimals. Malformed input (including denominator zero)
  prompts correction without counting a mistake. Repeating decimals should be
  entered as fractions, not rounded approximations.
- Add seeded cases to `tests/math.test.ts` that independently verify each
  generated solution against the displayed equation, plus edge-case answer checks.
- `src/game.ts` owns race physics and checkpoint timing; `src/Scene.tsx` draws
  scenery using `fallingRocks(run)` from the physics module (the same positions
  used for collisions); `src/App.tsx` connects questions, controls, and reviews. Gameplay tests
  live in `tests/game.test.ts`. Learning content does not need physics changes.
  `src/audio.ts` owns the original melody and synthesised wave ambience.

## GitHub Pages

In repository **Settings → Pages**, choose **GitHub Actions** as the source.
The Pages workflow tests and builds each push to `main`, then publishes `dist`.
Its run provides the actual deployment URL. `vite.config.ts` sets the project
base path; update it when changing the repository name.

## First-version scope

Equations use integer solutions and nonzero positive coefficients; fractions
include negative results, and systems have unique integer solutions. Line
trails use integer points with negative and fractional slopes (never vertical
lines), and gate 1 of each line trail always has a non-integer slope
(`FRACTIONAL_SLOPE_GATE`); parallel pairs always have different y-intercepts, so lines never coincide. Each run
practises a selected trail; escaping offers the next trail. All trails remain
open for classroom flexibility. Reviews are in-memory until a new run or reload.
The moving game can be paused at any time; reduced-motion settings remove
decorative transitions, not the gameplay itself.
