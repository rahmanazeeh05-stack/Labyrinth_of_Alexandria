# The Labyrinth of Alexandria

A maze game: a Spring Boot server owns every rule, an Angular client draws the board and the HUD.

## Run

```bash
cd server && mvn spring-boot:run        # API on http://localhost:8080
cd client && npm install && npx ng serve  # UI on http://localhost:4200
mvn -f server/pom.xml clean verify       # tests, 80 percent coverage gate, report in server/target/site/jacoco
```

## Assumptions

- Gem spawn probability p = 0.15 per turn, at most G = 3 gems on the board, a hero never holds more than 5 lives.
- Enemies per level: EASY 2 (random walk), MEDIUM 3 (greedy chase), HARD 4 (shortest-path chase).
- The compass is the straight-line bearing from the hero to the nearest exit, computed on the server and sent as `hud.bearingDeg`.
- The same seed, maze, level and moves replay identically. Restart keeps the maze, level and seed.
- Adding a level is one new strategy class plus one `register(...)` call in `RegistryConfig`.
- TODO (S1, S2): state fog-of-war and the sensing radius r here.

## API

See [docs/api.md](docs/api.md). Mazes: `catacombs` (text) and `hall` (JSON). Errors are structured JSON with no stack trace.

## Layout

- `server/` Spring Boot application (`labyrinth.api`, `facade`, `repository`, `config`, `domain.*`)
- `client/` Angular application
- `docs/` API contract, UML sources (PlantUML), Javadoc, coverage report, report

## Video

TODO: link.
