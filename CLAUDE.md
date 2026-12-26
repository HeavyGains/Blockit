# BLOCKIT

A block-placing puzzle played in the phone browser. Live at [blockit.heavygames.win](https://blockit.heavygames.win).

## Pillars

Not chosen yet. Before the next big feature, propose three to five to Jason and record his picks here. After that, an idea that serves none of them is left out.

## Rules

- Jason is the CEO: he sets direction, plays builds, and says yes or what to change. Claude does all setup and commands.
- One open pull request (PR) per builder, and one thing per PR. Merge and test it before starting the next.
- The Producer (the project's coordinator) names which files each builder owns. Never touch another builder's files.
- Finish one level or mode to final quality before making more content.
- New ideas go on the project's list, not into the open PR.
- There is no separate `live` step yet: merging to `main` puts the game live within minutes. Never merge a game change before Jason says yes.
- In the PR, say what changed, how to try it, what was checked and what was not.
- Before a big update ships, remind Jason to watch one or two new players try it without help.

## Commands

- `npm run dev`: local server on http://localhost:5173
- `npm test`: rule tests. Run them before every PR; they don't run on PRs by themselves yet.
- `npm run bump`: raises the version. Run it before every PR that changes the game.
- There is no build step and no preview link yet.

## Where things live

- `README.md`: the full rules of every mode. Update it when a rule changes.
- `js/app.js`: the screen and game flow
- `js/logic.js`, `js/hex.js`: rules for the square and hex boards, with no page code
- `js/jackpot.js`, `js/storm.js`, `js/frenzy.js`, `js/bank.js`, `js/show.js`: Jackpot mode and its features
- `js/quest.js`, `js/chapters.js`, `js/levelgen.js`, `js/machines.js`, `js/finale.js`: Quest mode
- `css/styles.css`: the visual styles players can pick
- `tests/`: rule tests

## Decisions

Add Jason's lasting design decisions and playtest feedback here, with the date.

- Each mode keeps its own saved game and best score.
- Every new set of three can be placed whole in some order, except on a packed board.

## Lessons

- Keep rules out of `js/app.js`, so they can be tested without a browser.
- Give a new feature a test link that jumps straight to it, such as `?bank=10&play=frenzy`. Nothing from a test link is saved.
- Without `npm run bump`, a phone can run a new page with old code.
