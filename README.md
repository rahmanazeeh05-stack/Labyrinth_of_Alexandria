# The Labyrinth of Alexandria

A maze game: a Spring Boot server owns every rule, an Angular client draws the board and the HUD.

## Run

From the repository root, each in its own terminal:

```bash
mvn -f server/pom.xml spring-boot:run                    # 1. API on http://localhost:8080
cd client && npm ci && npx ng serve --proxy-config proxy.conf.json   # 2. UI on http://localhost:4200
mvn -f server/pom.xml clean verify                       # 3. tests + 80% JaCoCo gate, report in server/target/site/jacoco
```

Requirements: Java 17+, Maven 3.9+, Node 20+. The Angular dev server forwards `/api` to port 8080 through `client/proxy.conf.json`.

## Assumptions

- Gem spawn probability p = 0.15 per turn, at most G = 3 gems on the board, a hero never holds more than 5 lives.
- Enemies per level: EASY 2 (random walk), MEDIUM 3 (greedy chase), HARD 4 (shortest-path chase).
- The compass is the straight-line bearing from the hero to the nearest exit, computed on the server and sent as `hud.bearingDeg`.
- The same seed, maze, level and moves replay identically. Restart keeps the maze, level and seed.
- Adding a level is one new strategy class plus one `register(...)` call in `RegistryConfig`.
- Sensing radius: MEDIUM uses r = 4, measured as Manhattan distance between the enemy and the hero, walls ignored. If the hero is within r the enemy takes the legal step that most reduces that distance (it can get stuck behind a wall); beyond r it moves like EASY. HARD has no radius: every turn it recomputes the BFS shortest path to the hero wherever she is, as spec section 2.3 asks. It only wanders when no path exists (for example while the hero stands on a loophole, which enemies cannot enter).
- Fog-of-war: not implemented as a game rule. The server always sends the full grid and the client shows it all. The 3D client uses atmospheric distance fog purely as a visual effect; it hides nothing from the player in game terms.
- Score: shown on the end screen once the game is WON or LOST, computed only on the server (`score` in the GameState, `null` while in progress). Elapsed time stops at the turn that ended the game.

## API

See [docs/api.md](docs/api.md). Mazes: `catacombs` (text) and `hall` (JSON). Errors are structured JSON with no stack trace.

## Layout

- `server/` Spring Boot application (`labyrinth.api`, `facade`, `repository`, `config`, `domain.*`)
- `client/` Angular application
- `docs/` API contract, UML sources (PlantUML), Javadoc, coverage report, report

## Video

TODO: add the link to the 10-minute video before the deadline (show the commit hash on screen before the demo).
