# Pocket Foundry v0.21: Task HUD redesign

The board (Light Workshop Bench, full 7x9) is approved and unchanged. This pass covers only the task HUD and the guidance around it. Guidance logic (`guide.mjs`, `coach.mjs`, `task.mjs`) and every mechanic are unchanged.

## 1. What was wrong in v0.20

- **One slot for two jobs.** The strip under the bench showed the next building, and every tutorial or task card was laid over that same strip. Whenever an instruction appeared, progress and the Deliver button disappeared.
- **Too much in 40 px.** A task card packed a kind label, the name, a count, a recipe chain, the step and a reason into a 40 px line. Most of it was truncated, and the recipe permanently took the space.
- **Three visual languages.** The building strip, the truck tickets and the robot Workbench used three unrelated styles and three unrelated colour codes. Buildings were orange, robots light blue and trucks teal, and only the task sheet used those colours.
- **Weak action buttons.** Deliver and Finish were small green text chips, both the same colour.

## 2. The shared language (all three layouts)

- **Job token.** A job is shown by its own art, not a generic icon. Buildings use the building render inside a teal progress ring that fills as parts go in. Robot tasks use the robot's face with a blue ring; truck orders use the truck with a coral ring. The same three colours mark the task-sheet labels and the top edge of the order tickets.
- **Part pockets.** Each required part sits in a small maple pocket, the same material as the board.
  - Missing: a pale ghost.
  - Ready: full colour with a green dot.
  - Delivered: a green pocket with a tick.
- **One action button.**
  - Deliver is green with a "put in" icon.
  - Finish is marigold with a hammer icon.
  - The button sits apart from the parts, at the end of the bar, and pulses gently.
- **The tip is separate from progress.** Tips are white, with a coloured edge: marigold for tutorial, or the job's colour for a task step.
  - The job's name and count are not repeated in the tip (screen readers still get them).
  - A building step gets no second building picture.
  - A delivery step says "Tap the pin or Deliver/Finish", matching the button beside it.
- **Recipe on demand.** A task tip has a small button showing the target part's picture. Tapping it opens the chain above the strip (producer, then each level with how many are on the board, then the goal); tapping again closes it. It no longer takes space permanently.

## 3. Three layouts, compared at the same live states

Run `node tools/pf-hud.cjs <url> <out> hud=a|b|c [small]`. It loads the fixed saves from `tools/states/` and drives the real game into seven situations:

1. Tutorial step
2. Part ready (Deliver)
3. Building complete (Finish)
4. Robot task
5. Truck task
6. Recipe opened
7. Quiet mid-game

The layouts:

- **A. Lane.** One strip under the bench. The building token sits at the left and the action button at the right. Between them, the lane shows the parts, or the tip while one is up, so progress and the action never leave the screen.
- **B. Nameplate.** The objective is a plate on the steel frame above the bench, under the order dock. The strip below the bench holds only tips; when there is no tip, it shows the Rocket Plan.
- **C. Console.** A two-tier panel under the bench, with the objective on top and the tip (or the Rocket Plan) below.

![iPhone 13](pf21/hud-compare-iphone.jpg)
![320x568](pf21/hud-compare-320.jpg)

Rows: A, B, C. Columns: the seven situations.

### Board space, measured

The board must stay 7x9, with parts at least 34 px on small phones. Part size per layout:

| Part size | A | B | C |
|---|---|---|---|
| iPhone 13 (390x664) | **39 px** | 34 px | 36 px |
| 320x568 | **35 px** | 31 px | 32 px |
| 390x844 | 40 px | 40 px | 40 px |

### Evaluation

- **B (rejected).**
  - The objective sits near the trucks and the building on the street, which is logical.
  - But the eye must jump between the plate and the tip below the bench, and the plate is a wide card with a lot of empty space.
  - It also costs the most board: parts fall to 31 px on a 320 px phone, below the touch minimum.
- **C (rejected).**
  - The clearest hierarchy, with the objective directly above the tip and every word visible. It was the best at reading the text.
  - But a permanent second row costs 3 px per part on iPhone 13, and 32 px parts on a 320 px phone fail the minimum. On 390x844 it is as good as A.
  - The Rocket Plan line that fills it when nothing needs saying is decoration, not information.
- **A (chosen).**
  - No board cost, and progress plus the action stay visible through every instruction.
  - My first version had three faults:
    1. The tip was 10 px shorter than the bar, so part pockets peeked under it.
    2. A building step showed a second copy of the building art beside the token.
    3. Long steps were truncated.
  - Fixes, in the same order:
    1. The tip now covers the whole lane.
    2. The duplicate art is hidden for building steps.
    3. A step without a teaching line may wrap to two lines, and delivery steps use the button's own word.
  - Remaining weakness: on a 320 px phone with Deliver showing, the tip's teaching line is still cut short. The step itself and the button are clear.

## 4. Verification

- Core tests: 84/84.
- Browser suites `pf5`, `pf17` and `pf18` all pass on iPhone 13, 320x568 and desktop mouse, and `pf5` also passes on the offline single file. `pf18` now expects the new delivery wording and checks that the bar names the building.
- Nothing was tested with real players. This evaluation is a designer's judgement from screenshots and scripted play.
