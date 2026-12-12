# Report section: Spring, Facade and API (Student 3)

## Architecture
The REST layer is three small classes. `GameController` and `MazeController` only translate HTTP to a call on `GameFacade` and back; they hold no game knowledge and never touch the engine. `ApiExceptionHandler` turns every exception into one JSON body `{status, error, message, timestamp}` with the right status (400, 404, 409, 405, 500) and never exposes a stack trace.

All client animations are driven by backend events and positions, never inferred from positions and never gating input: the explorer and guardians idle/walk from the glide speed toward backend-sent cells and play measured in-place turn clips only from rest; `GemCollected` plays the explorer pickup clip; `LifeLost` plays the explorer hit clip (and, with `cause=ENEMY`, the catching guardian's attack at `enemyIndex`); `TeleportedThroughLoophole` gets only a short fade at the backend-sent destination; `GameEnded` with `WON` plays the looping victory clip and with `LOST` plays the death clip (held last frame) and roars every guardian. The optional dark mode is client-side lighting only (see the README assumptions); the backend and API are unchanged by it.

## Patterns
- **Facade (`GameFacade`).** One class with six methods is the only door into the game. The engine, the strategies, the observers and the maze loaders can change without any controller changing. The facade stays thin: it finds the game in the registry and delegates.
- **Singleton (`GameRegistry`).** The one store of live games and the maze catalogue. The class itself enforces a single instance with a private constructor and the initialization-on-demand holder idiom, which is thread-safe without locks. Spring gets the same instance through `@Bean GameRegistry gameRegistry()` that returns `getInstance()`, so uniqueness never depends on container configuration. The cost of the GoF form is harder testing, so a package-private `reset()` exists for tests only.
- **DTO and Assembler (`GameStateDto`, `GameStateAssembler`).** The JSON shape is built in one place from the domain objects. The shape can change without touching the domain, and the domain never imports Spring web.
- **Adapter use (`ClasspathMazeRepository`).** The repository loads the text maze and the JSON maze through the `MazeSource` adapters and validates both at start-up.

## Seam between API and engine
`PlayableGame` is the interface the facade and registry depend on. `EngineGame` adapts a domain `GameSession` to it: it collects the events of each turn through an `EventLogListener` subscribed to the session's publisher, turns `BLOCKED_BY_WALL` and `OFF_GRID` into `IllegalMoveException` (400) and `GAME_FINISHED` into `GameFinishedException` (409), and rebuilds the session on restart with the same maze, level and seed.

## Extensibility
Levels are not hard-coded in the API: the request DTO accepts any text and the facade asks `LevelStrategyFactory` whether it is registered. A fourth level is one strategy class and one `register(...)` call, with no edit to the controller, the facade or the DTO. `GameFacadeTest.aNewlyRegisteredLevelWorksWithoutChangingAnyClass` proves it.

## Tests (mine)
- `GameApiTest` (MockMvc): every endpoint, every error code, structured body, no stack trace, 405 keeps its status.
- `GameFacadeTest`: delegation with a mocked `PlayableGame`, unknown ids, levels and mazes, enemy counts per level, determinism, restart, the extensibility test.
- `EngineGameTest`: rules through the real engine on tiny mazes with gems and enemies switched off: legal and illegal moves, well, three losses, win, loophole, HUD bearing, reset.
- `GameRegistryTest`: same instance across threads, unique ids under concurrency, catalogue.
- `BearingTest`: eight compass directions plus the true angle.
- `ObserverAndStrategySwapTest`: test-swap ring tests for Student 2's publisher, event log, level factory and the three strategies.

## Coverage and quality gates
JaCoCo `check` fails the build below 80 percent line coverage; `LabyrinthApplication` (a one-line `main`) is the only exclusion. CI runs `mvn verify` and `javadoc:javadoc` on every push and pull request.
