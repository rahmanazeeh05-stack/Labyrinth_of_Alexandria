# Student 2: answers to prepare for the Q&A

Say these in your own words. If a line is not clear, ask until it is.

## Strategy (enemy movement)
- What varies: how ONE enemy picks its next cell. Easy = random walk, Medium = greedy chase, Hard = BFS shortest path.
- What it protects: the engine only knows `EnemyMover` (S1's interface). `StrategyEnemyMover` is the bridge: it asks a strategy for each enemy and also refuses illegal answers (wall, well, loophole, another enemy, jump > 1 cell).
- What it makes cheap: a 4th level = one new `EnemyMovementStrategy` class + one `register(...)` call. Test: `LevelStrategyFactoryTest.aFourthLevelIsOneStrategyAndOneRegistration`.
- Greedy vs shortest path: greedy only looks one step ahead, so it gets stuck behind a wall (`GreedyChaseStrategyTest.staysWhenNoLegalNeighbourIsCloser`). BFS goes around it (`ShortestPathChaseStrategyTest.takesTheFirstStepOfTheRealShortestPath`). Same maze, different result.

## Factory (levels)
- `LevelStrategyFactory` maps a level id to (enemy count, strategy) and configures S1's `GameSessionBuilder` with it. The builder never learns the level names.
- Honest note: S1's builder already places the enemies and `GemSpawner` already spawns gems, so I did NOT add a second `InhabitantFactory` on top. It would only duplicate their code.

## Observer (events)
- Subject: `GameEventPublisher` (`SimpleEventPublisher`). Observers: anything that implements `GameEventListener` (`EventLogListener` now, HUD later).
- The engine fills step 6 of S1's template (`notifyListeners`): `ObservableGameEngine` turns the turn's `TurnEffect` list into `GameEvent` records (`TurnEventTranslator`) and publishes them. The engine knows no UI class.
- Why not polling: the HUD gets pushed events; nothing asks the domain "what changed?".
- What it makes cheap: a minimap = a new listener, zero engine edits (`SimpleEventPublisherTest.aNewListenerNeedsNoChangeInThePublisher`).
- Restart: build again with the same publisher and the listeners stay subscribed (`GameEventsFlowTest.aRestartKeepsTheListenersSubscribed`).

## Adapter (mazes)
- Target interface: `MazeSource.load()`. Adaptees: a JSON document (`JsonMazeAdapter`) and the legacy text drawing (`TextMazeAdapter`).
- Format checking (unknown symbol, ragged rows) is done by the adapter; the rules of a playable maze stay in S1's `MazeValidator`.
- Why a mini JSON reader and not Jackson: the domain has no library dependency. It is hidden behind `MazeSource`, so swapping to Jackson changes one class.

## Decisions I made (put them in the README assumptions)
- Sensing radius r = 4 (Manhattan distance) for Medium AND Hard. Outside the radius the enemy wanders at random.
- Enemies per level: Easy 2, Medium 3, Hard 4.
- An enemy may step onto the hero's cell (that is how an enemy "walks into" her); it never steps onto another enemy.
- `EnemyMoved` lists the positions of all enemies at the end of the turn, also those that did not move.
- Hero standing on a loophole cannot be reached by BFS (enemies cannot enter loopholes), so the Hard enemy wanders that turn.

## Questions you may get
- "Show me where to add a 4th level." `LevelStrategyFactory.register("NIGHTMARE", 5, new MyStrategy())`.
- "How is a seeded game replayed identically?" Strategies use only the `RandomSource` they are given, BFS has a fixed direction order, and random numbers are only drawn when there is a real choice. Test: `EnemyStrategyFlowTest.theSameSeedAndTheSameMovesGiveTheSameGameAndTheSameEvents`.
- "What stops a buggy strategy from breaking the rules?" `StrategyEnemyMover.isAllowed`, tested in `StrategyEnemyMoverTest`.
