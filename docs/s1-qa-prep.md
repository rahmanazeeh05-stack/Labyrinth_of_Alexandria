# Student 1: answers to prepare for the Q&A

Say these in your own words. If a line is not clear, ask until it is.

## A full turn, in the code
1. `GameSession.move(direction)` asks its current state object (`InProgressState` or `FinishedState`).
2. `InProgressState` calls `engine.move(direction)`. That method is in `TurnProcessor` and is `final`.
3. It runs the steps in this order: `moveHero`, `applyCell`, `moveEnemies`, `recheckCollisions`, `maybeSpawnGem`, `notifyListeners`.
4. `moveHero` (in `TurnEngine`) refuses walls, the edge and a finished game without using a turn.
5. `applyCell` handles the well, loophole and exit, picks up a gem, then checks for an enemy on the hero's cell.
6. `moveEnemies` and `maybeSpawnGem` are in `GameEngine`: the enemy strategy moves the enemies, the spawner may add a gem.
7. The result (`TurnResult`) says what happened. The session then moves to the next state object.

## How a seeded game replays identically
- Nobody calls `Math.random()`. Everything asks a `RandomSource`.
- `GameSessionBuilder` makes one `SeededRandom(seed)` per game and uses it for enemy start cells, gem spawning and enemy movement, always in the same order.
- Same maze + same seed + same settings + same moves = same game. Tests: `GameSessionFlowTest` plays the game twice and compares every step.
- A restart is `builder.build()` again with the same settings.

## Template Method: what varies, what it protects
- What varies: what each step does (the rules, enemy movement, gems, notification).
- What it protects: the order of the steps, which the spec fixes. `move()` is `final`.
- What it makes cheap: adding enemy movement or events means overriding one hook, with no edit to the turn logic.

## State: what varies, what it protects
- What varies: how a move is answered in each stage of the game.
- What it protects: `GameSession` has no `if (finished)` checks. A new stage means a new class.

## Builder
- A game has many optional settings (seed, gem chance, max gems, enemy count, level, clock, enemy mover). Only the maze is required.
- It protects callers from a long constructor and from half-made games: `build()` validates the maze first.

## Questions you may get
- "Add a fourth level." The level is only an id in `GameSessionBuilder`, and the movement is an `EnemyMover`. A new level is one new mover class plus its registration, no edit in my classes.
- "Why can a well and an enemy not cost two lives in one turn?" Team rule, written in the README, tested in `TurnProcessorTest`.
- "Where is the 5-life cap?" Inside `Hero.gainLife()`, so nobody can bypass it.
- "Why does a gem at 5 lives still disappear?" The spec says the gem disappears when picked up; the life is capped. It still counts in the score.
- "Why does the domain not use Spring?" Layering: the domain is testable in milliseconds with no server.
