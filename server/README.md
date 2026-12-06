# Server (Java)

This folder holds the game itself. Right now it only has the **domain model**: the data and rules
of the maze, with no web code and no Spring.

## Where things are

```
server/
  pom.xml                                 Maven file (Java 17, JUnit)
  src/main/java/com/alexu/cse223/labyrinth/domain/model/   the game code
  src/test/java/com/alexu/cse223/labyrinth/domain/model/   the tests for that code
```

Why the folders go so deep: Maven always wants `src/main/java` for code and `src/test/java` for tests,
and Java wants one folder for each part of the package name. The base package
`com.alexu.cse223.labyrinth` is the one suggested in the project description, and
`domain.model` is the layer inside it. Every test sits in the same package path as the class it tests.
In VS Code you can show `com/alexu/cse223/labyrinth` on one line (setting "Explorer: Compact Folders").
Later we add more folders next to `model` (for example `engine`, `strategy`, `events`).

## The code (`.../labyrinth/domain/model`)

| File | What it is |
|---|---|
| `Position` | A spot on the grid (x = column, y = row, top-left is 0,0). Can step in a direction. |
| `Direction` | UP, DOWN, LEFT, RIGHT. |
| `CellType` | FLOOR, WALL, ENTRANCE, EXIT, WELL, LOOPHOLE, and who can walk on each. |
| `Maze` | The grid of cells. Cannot be changed after it is made. |
| `Hero` | The player. Lives go up and down only through methods, max 5. |
| `Enemy` | An enemy. Only knows its position, a strategy will decide how it moves. |
| `Gem` | A gem on the floor. |
| `GameStatus` | IN_PROGRESS, WON, LOST. |
| `GameState` | Maze + hero + enemies + gems + turn + status in one place. |
| `MazeValidator` | Checks a maze can be played (size, one entrance, exits reachable, loopholes in pairs). |
| `InvalidMazeException` | What the validator throws, with the list of problems. |

## The tests (`.../labyrinth/domain/model`)

There are two kinds:

1. **Unit tests**: one class at a time. `PositionTest`, `CellTypeTest`, `HeroTest`,
   `EnemyAndGemTest`, `MazeTest`, `GameStateTest`, `MazeValidatorTest`.
2. **Flow test**: several classes together. `MazeLoadingFlowTest` checks a maze goes through
   the validator and then becomes a game.

`TestMazes` is not a test. It is a helper that draws small mazes from text so tests are easy to read:
`#` wall, `.` floor, `S` entrance, `E` exit, `W` well, `L` loophole.

## How the parts work together

1. A `Maze` is built from cells.
2. `MazeValidator` checks it. A bad maze stops here with an `InvalidMazeException`.
3. A good maze goes into a `GameState` together with a `Hero` placed on the entrance.
4. The engine (`domain/engine`) reads and changes the `GameState` on each move. See below.

## The engine (`.../labyrinth/domain/engine`)

| File | What it is |
|---|---|
| `TurnProcessor` | The fixed order of one turn (Template Method): moveHero, applyCell, moveEnemies, recheckCollisions, maybeSpawnGem, notify. It is `final`, so the order cannot be changed by mistake. |
| `TurnEngine` | The rules for each step: hero steps, the new cell acts on her (well, loophole, exit), enemy contact is checked. It extends `TurnProcessor`. |
| `MoveOutcome` | MOVED, or why the move was refused (wall, off the grid, game finished). |
| `TurnEffect` | What happened in a played turn: life lost to a well or enemy, teleported, reached exit, game lost. |
| `TurnResult` | The answer of `move()`: one `MoveOutcome` and the list of `TurnEffect`. |
| `LoopholePairs` | Which loophole leads to which. |
| `GameEngine` | `TurnEngine` plus enemy movement (through `EnemyMover`) and gem spawning (through `GemSpawner`). |
| `GemSpawner` | With chance p per turn, puts a gem on a free FLOOR cell, never more than G on the board. |
| `EnemyMover` | Interface for moving all enemies one step. S2's strategies plug in here. |
| `RandomSource`, `SeededRandom` | The only source of random numbers. Same seed, same game. |
| `GameSession` | One game: state, engine, clock, seed, level. `move()` and `score()`. |
| `SessionState` (`InProgressState`, `FinishedState`) | State pattern: a finished game refuses every move. |
| `Score` | Gems collected, turns, lives remaining, elapsed seconds. |

Rules the engine follows:

- A move into a wall, off the grid, or after the game ended is refused. It changes nothing and does not count as a turn.
- Well: lose a life, go back to the entrance. At 0 lives the game is LOST.
- Loophole: go to the partner, no life lost. The hero only lands on the partner (its effect is not applied), so there is no ping-pong. Stepping on a loophole again on a later turn works again.
- Loophole pairing (team decision): loopholes in reading order, 1st with 2nd, 3rd with 4th.
- A loophole with no partner (odd count) acts like floor. The validator rejects such mazes anyway.
- Exit: the game is WON at once. An enemy standing on the exit does not stop it.
- Enemy contact: if an enemy is on the hero's cell after her move, she loses a life and goes back to the entrance. Only one life can be lost per turn (a well and an enemy at the entrance do not cost two).
- Enemy contact is checked twice per turn: after the hero moves (she walked into an enemy) and again after the enemies move (an enemy walked into her).
- If the game ends during a turn (win or loss), the enemies and the gem spawner are skipped, but listeners are still told.
- Not written yet: enemies moving, gems, events. Each has an empty hook in `TurnProcessor` (`moveEnemies`, `maybeSpawnGem`, `notifyListeners`), so adding them does not change the turn order.

Tests: `TurnEngineTest`, `LoopholePairsTest` and `TurnProcessorTest` (checks the order of the steps with a recording engine) are unit tests. `TurnEngineFlowTest` plays whole games
(win, fall in the well three times, loophole shortcut) with the real maze, validator, state and engine.

## Creation (`.../labyrinth/domain/creation`)

`GameSessionBuilder` (Builder pattern) makes a `GameSession` from optional settings: seed, gem chance
(default 0.15), max gems (default 3), enemy count (default 2), level id, clock, enemy mover. Only the maze is
required, and `build()` checks it with `MazeValidator` first. Enemies start on random floor cells at least
3 steps from the entrance, never two on one cell. Calling `build()` again gives a fresh, identical game.

Gem rules: a gem is picked up by stepping on it. The hero gains a life up to 5. At 5 lives the gem still
disappears and still counts in the score.

Tests for this part: unit tests (`SeededRandomTest`, `GemSpawnerTest`, `TurnEngineGemTest`, `GameEngineTest`,
`GameSessionTest`, `GameSessionBuilderTest`) and a flow test (`GameSessionFlowTest`) that plays a whole seeded game
twice and checks it is identical step by step.

## Run the tests

```
cd server
mvn test
```

## Javadoc

Every public method has a Javadoc comment. The project description says a comment that only repeats
the method name earns nothing, so each one says what the value means, what it assumes, and what
happens at the edges (null, outside the maze, zero lives, and so on).
