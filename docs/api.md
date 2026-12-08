# REST API contract

Base URL: `http://localhost:8080`. All bodies are JSON. This file is the frozen contract the Angular client builds against.

## Endpoints

| Method and path | Body | Success | Errors |
|---|---|---|---|
| GET `/api/mazes` | none | 200, list of `{id, name, width, height}` | none |
| POST `/api/games` | `{playerName, mazeId, level, seed?}` | 201, GameState, `Location: /api/games/{id}` | 400 INVALID_REQUEST or MALFORMED_REQUEST, 404 MAZE_NOT_FOUND |
| GET `/api/games/{id}` | none | 200, GameState | 404 GAME_NOT_FOUND |
| POST `/api/games/{id}/moves` | `{direction}` | 200, GameState with the events of the turn | 400 ILLEGAL_MOVE, INVALID_REQUEST or MALFORMED_REQUEST; 404 GAME_NOT_FOUND; 409 GAME_FINISHED |
| GET `/api/games/{id}/hud` | none | 200, Hud | 404 GAME_NOT_FOUND |
| POST `/api/games/{id}/restart` | none | 200, GameState | 404 GAME_NOT_FOUND |
| DELETE `/api/games/{id}` | none | 204 | 404 GAME_NOT_FOUND |

`level` is one of `EASY`, `MEDIUM`, `HARD`. `direction` is one of `UP`, `DOWN`, `LEFT`, `RIGHT`. A move into a wall or off the grid is rejected with 400 and does not consume a turn.

## GameState

```json
{
  "gameId": "g1", "status": "IN_PROGRESS", "level": "EASY", "turn": 3,
  "width": 10, "height": 10,
  "cells": [["WALL", "FLOOR"]],
  "hero": {"x": 1, "y": 1, "lives": 3},
  "enemies": [{"x": 5, "y": 5}],
  "gems": [{"x": 2, "y": 3}],
  "events": [{"type": "LifeLost", "turn": 3}],
  "hud": {"lives": 3, "x": 1, "y": 1, "turn": 3, "gems": 0, "level": "EASY", "bearingDeg": 135.0}
}
```

- `status`: `IN_PROGRESS`, `WON` or `LOST`.
- `cells` is row-major, `cells[y][x]`, origin at the top-left. Cell types: `WALL`, `FLOOR`, `ENTRANCE`, `EXIT`, `WELL`, `LOOPHOLE`.
- `events` holds only the events of the most recent turn, in order. Types: `HeroMoved`, `LifeLost`, `GemSpawned`, `GemCollected`, `TeleportedThroughLoophole`, `EnemyMoved`, `GameEnded`.
- `hud.bearingDeg` is computed on the server: degrees clockwise from straight up, in [0, 360). The client only rotates the arrow by this value.

## Error body

Used for every 400, 404, 409 and 500. It never contains a stack trace.

```json
{"status": 409, "error": "GAME_FINISHED", "message": "Game 'g1' has finished and accepts no further moves", "timestamp": "2026-12-08T12:00:00Z"}
```

Error codes: `ILLEGAL_MOVE`, `INVALID_REQUEST`, `MALFORMED_REQUEST`, `GAME_NOT_FOUND`, `MAZE_NOT_FOUND`, `GAME_FINISHED`, `INTERNAL_ERROR`.

## Current stub behaviour (Day 1)

Until the real engine is wired in, the server plays one fixed 10x10 maze for both maze ids. The hero starts at (1, 1) and the exit is at (8, 8). There is one well at (6, 6), a static enemy at (4, 5) and a static gem at (4, 3). Stepping into the well costs a life and returns the hero to the entrance; reaching the exit sets `WON`.

## Try it with curl

```bash
curl -s localhost:8080/api/mazes
curl -s -X POST localhost:8080/api/games -H 'Content-Type: application/json' \
  -d '{"playerName":"jana","mazeId":"catacomb-1","level":"EASY","seed":7}'
curl -s -X POST localhost:8080/api/games/g1/moves -H 'Content-Type: application/json' -d '{"direction":"DOWN"}'
curl -s -X POST localhost:8080/api/games/g1/moves -H 'Content-Type: application/json' -d '{"direction":"UP"}'
```
