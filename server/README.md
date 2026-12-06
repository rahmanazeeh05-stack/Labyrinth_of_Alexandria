# Server (Java)

This folder holds the game itself. Right now it only has the **domain model**: the data and rules
of the maze, with no web code and no Spring.

## Where things are

```
server/
  pom.xml                                 Maven file (Java 17, JUnit)
  src/main/java/labyrinth/domain/model/   the game code
  src/test/java/labyrinth/domain/model/   the tests for that code
```

Why the folders go so deep: Maven always wants `src/main/java` for code and `src/test/java` for tests,
and Java wants one folder for each part of the package name. `labyrinth.domain.model` is just
`labyrinth/domain/model`. Every test sits in the same package path as the class it tests.
Later we add more folders next to `model` (for example `engine`, `strategy`, `events`).

## The code (`src/main/java/labyrinth/domain/model`)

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

## The tests (`src/test/java/labyrinth/domain/model`)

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
4. Next step (not written yet): the engine reads and changes the `GameState` on each move.

## Run the tests

```
cd server
mvn test
```
