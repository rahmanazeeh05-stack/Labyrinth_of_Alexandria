# The Labyrinth of Alexandria

A maze game: a Spring Boot server owns every rule, an Angular client draws the board and the HUD.

## Run

Requirements: Java 17+, Maven 3.9+, Node 20+. From the repository root:

```bash
npm ci --prefix client                                      # 1. install the client (once)
mvn -f server/pom.xml spring-boot:run                       # 2. API on http://localhost:8080 (terminal 1)
npm start --prefix client -- --proxy-config proxy.conf.json # 3. UI on http://localhost:4200 (terminal 2)
```

The Angular dev server forwards `/api` to port 8080 through `client/proxy.conf.json`. Open http://localhost:4200.

## Test and coverage

```bash
mvn -f server/pom.xml clean verify
```

Runs all server tests and fails the build below 80% line coverage. The report is written to `server/target/site/jacoco`; the committed copy is in `docs/coverage`.
## Assumptions

- Gem spawn probability p = 0.15 per turn, at most G = 3 gems on the board, a hero never holds more than 5 lives.
- Enemies per level: EASY 2 (random walk), MEDIUM 3 (greedy chase), HARD 4 (shortest-path chase).
- After a LifeLost (well or enemy contact), the hero returns to ENTRANCE. Spec 2.2 is silent on the guardians, so we move every guardian to a new random FLOOR cell at least 3 Manhattan steps from ENTRANCE (the same rule as initial placement), using this game's seeded `RandomSource`. That keeps seeded replays identical and stops Medium/Hard guardians from camping the entrance after a respawn. On the kill turn they stay on the catch cells until the explorer has respawned; only then do they jump to the new cells. If the lost life ends the game, guardians stay where they are.
- The compass is the straight-line bearing from the hero to the nearest exit, computed on the server and sent as `hud.bearingDeg`.
- The same seed, maze, level and moves replay identically. Restart keeps the maze, level and seed.
- Adding a level is one new strategy class plus one `register(...)` call in `RegistryConfig`.
- Sensing radius: MEDIUM uses r = 4, measured as Manhattan distance between the enemy and the hero, walls ignored. If the hero is within r the enemy takes the legal step that most reduces that distance (it can get stuck behind a wall); beyond r it moves like EASY. HARD has no radius: every turn it recomputes the BFS shortest path to the hero wherever she is, as spec section 2.3 asks. It only wanders when no path exists (for example while the hero stands on a loophole, which enemies cannot enter).
- Fog-of-war: not implemented as a game rule. The server always sends the full grid and the client shows it all. The 3D client uses atmospheric distance fog purely as a visual effect; it hides nothing from the player in game terms.
- Dark mode / fog-of-war: optional, client-side lighting only; backend and API unchanged. It can be switched on the start screen or at any time in the game with the moon/sun button next to Settings. Turning it on switches the music to the dungeon ambient track, and turning it off brings the earlier track back.
- Audio: music is on by default (Dexter - Main Title). Browsers block sound until the first click or key press, so if autoplay is refused the music starts at that first interaction. Entering a maze does not change the track; dark mode switches to `ambience-dungeon-loop.mp3`. Falling in a pit plays only the hurt cry, fading out as she falls; the sword slash is for guardian hits.
- Score: shown on the end screen once the game is WON or LOST, computed only on the server (`score` in the GameState, `null` while in progress). Elapsed time stops at the turn that ended the game.

## Controls

- Move: arrow keys or W A S D, or the on-screen arrows. Up walks forward, down steps backward, left and right turn the explorer on the spot (a turn is not a game turn and never moves her). Hold a key to keep going: up / down walk at a steady pace (one step every 0.4 s, server permitting), left / right keep turning. Every step is one server turn.
- Moves into a wall are refused by the server, nothing is animated. After WON or LOST no key works.
- Camera buttons: 1st-Person (eye height, looks the way the explorer faces), 3rd-Person (follows the explorer), Close-Up (click again to switch between explorer, guardian and gem), 2D View (press C to cycle the views; in 3rd person and Inspect: Hero, press the mouse wheel and drag to turn the camera smoothly, scrolling still zooms).
- Mouse: drag to turn the camera around its target, wheel to zoom. The mouse never moves the explorer. In first person the mouse is off.

## Levels

The start screen shows the levels the server sends with `GET /api/levels`. A new level is one strategy class and one `register(...)` line in `config/RegistryConfig`, nothing else changes.

## API

See [docs/api.md](docs/api.md). Mazes: `catacombs` (text), `hall` (JSON), `serapeum` (text, 22x16) and `necropolis` (text, 30x22). Errors are structured JSON with no stack trace.

## Layout

- `server/` Spring Boot application (`labyrinth.api`, `facade`, `repository`, `config`, `domain.*`)
- `client/` Angular application
- `docs/` API contract, UML sources (PlantUML), Javadoc, coverage report, report

## Video

TODO: add the link to the 10-minute video before the deadline (show the commit hash on screen before the demo).
