# REST API contract

Base URL: `http://localhost:8080`. All bodies are JSON. This file is the frozen contract the Angular client builds against.

## Endpoints

| Method and path | Body | Success | Errors |
|---|---|---|---|
| GET `/api/mazes` | none | 200, list of `{id, name, width, height}` | none |
| GET `/api/levels` | none | 200, list of level ids in order, for example `["EASY","MEDIUM","HARD"]` | none |
| POST `/api/games` | `{playerName, mazeId, level, seed?}` | 201, GameState, `Location: /api/games/{id}` | 400 INVALID_REQUEST, MALFORMED_REQUEST or UNKNOWN_LEVEL; 404 MAZE_NOT_FOUND |
| GET `/api/games/{id}` | none | 200, GameState | 404 GAME_NOT_FOUND |
| POST `/api/games/{id}/moves` | `{direction}` | 200, GameState with the events of the turn | 400 ILLEGAL_MOVE, INVALID_REQUEST or MALFORMED_REQUEST; 404 GAME_NOT_FOUND; 409 GAME_FINISHED |
| GET `/api/games/{id}/hud` | none | 200, Hud | 404 GAME_NOT_FOUND |
| POST `/api/games/{id}/restart` | none | 200, GameState | 404 GAME_NOT_FOUND |
| DELETE `/api/games/{id}` | none | 204 | 404 GAME_NOT_FOUND |

Mazes: `catacombs` (text format, 12x9), `hall` (JSON format, 10x9), `serapeum` (text, 22x16) and `necropolis` (text, 30x22). Loopholes pair up in reading order (left to right, top to bottom): the 1st with the 2nd, the 3rd with the 4th. Every shipped maze can be won without stepping on a well or loophole.
`level` is case-insensitive and one of the ids from `GET /api/levels`. The shipped ones are `EASY` (2 enemies, random walk), `MEDIUM` (3, greedy chase), `HARD` (4, shortest-path chase). A new level is one strategy class plus one `register(...)` line in `RegistryConfig`, and it shows up in the list by itself. `direction` is one of `UP`, `DOWN`, `LEFT`, `RIGHT`.
A move into a wall or off the grid is rejected with 400 and does not consume a turn. A move on a WON or LOST game is rejected with 409.
The same `seed` with the same maze, level and moves always replays identically. Restart keeps the maze, level and seed, so the layout is the same.

## GameState

```json
{
  "gameId": "g1", "status": "IN_PROGRESS", "level": "EASY", "turn": 3,
  "width": 12, "height": 9,
  "cells": [["WALL", "ENTRANCE"]],
  "hero": {"x": 1, "y": 1, "lives": 3},
  "enemies": [{"x": 5, "y": 5}],
  "gems": [{"x": 2, "y": 3}],
  "events": [{"type": "LifeLost", "turn": 3}],
  "hud": {"lives": 3, "x": 1, "y": 1, "turn": 3, "gems": 0, "level": "EASY", "bearingDeg": 123.69},
  "score": null
}
```

- `status`: `IN_PROGRESS`, `WON` or `LOST`.
- `cells` is row-major, `cells[y][x]`, origin at the top-left. Cell types: `WALL`, `FLOOR`, `ENTRANCE`, `EXIT`, `WELL`, `LOOPHOLE`.
- `events` holds only the events of the most recent turn, in order. Types: `HeroMoved`, `LifeLost`, `GemSpawned`, `GemCollected`, `TeleportedThroughLoophole`, `EnemyMoved`, `GameEnded`. A turn always starts with `HeroMoved` and ends with `GameEnded` when the game finishes. `EnemyMoved` appears only when the level has enemies.
- `hud.bearingDeg` is computed on the server: straight-line angle from the hero to the nearest exit, degrees clockwise from straight up, in [0, 360). The client only rotates the arrow by this value.
- `hud.gems` is the number of gems collected so far.
- `score` is `null` while `status` is `IN_PROGRESS`. Once the game is `WON` or `LOST` it holds the end-of-game score required by the spec (section 2.2), computed on the server:

  ```json
  {"gemsCollected": 2, "turnsTaken": 41, "livesRemaining": 1, "elapsedSeconds": 87}
  ```

  `turnsTaken` never counts a refused move. `elapsedSeconds` stops counting at the turn that ended the game. A restart clears the score back to `null`.

## Error body

Used for every 4xx and 5xx response, including framework errors such as 405. It never contains a stack trace.

```json
{"status": 409, "error": "GAME_FINISHED", "message": "Game 'g1' has finished and accepts no further moves", "timestamp": "2026-12-10T12:00:00Z"}
```

Error codes: `ILLEGAL_MOVE`, `INVALID_REQUEST`, `MALFORMED_REQUEST`, `UNKNOWN_LEVEL`, `GAME_NOT_FOUND`, `MAZE_NOT_FOUND`, `GAME_FINISHED`, `INTERNAL_ERROR`, plus the HTTP status name for framework errors (for example `METHOD_NOT_ALLOWED`).

## Try it with curl

```bash
curl -s localhost:8080/api/mazes
curl -s localhost:8080/api/levels
curl -s -X POST localhost:8080/api/games -H 'Content-Type: application/json' \
  -d '{"playerName":"jana","mazeId":"catacombs","level":"EASY","seed":7}'
curl -s -X POST localhost:8080/api/games/g1/moves -H 'Content-Type: application/json' -d '{"direction":"RIGHT"}'
curl -s localhost:8080/api/games/g1/hud
curl -s -X POST localhost:8080/api/games/g1/moves -H 'Content-Type: application/json' -d '{"direction":"UP"}'
```
