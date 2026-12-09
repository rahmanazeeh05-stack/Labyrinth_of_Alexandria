# Labyrinth of Alexandria: REST API Contract

Base path: `/api`. All bodies are JSON.

**Status legend**
- **FROZEN**: taken from the project spec and the team plan (Section 2.2).
- **PROPOSED**: not defined anywhere yet. Needs S3 (API owner) and S1 to confirm before the client depends on it. Marked in the text.

---

## Enumerations (FROZEN)

| Name | Values |
|---|---|
| `Direction` | `UP`, `DOWN`, `LEFT`, `RIGHT` |
| `Level` | `EASY`, `MEDIUM`, `HARD` |
| `CellType` | `WALL`, `FLOOR`, `ENTRANCE`, `EXIT`, `WELL`, `LOOPHOLE` |
| `GameStatus` | `IN_PROGRESS`, `WON`, `LOST` |
| `EventType` | `HeroMoved`, `LifeLost`, `GemSpawned`, `GemCollected`, `TeleportedThroughLoophole`, `EnemyMoved`, `GameEnded` |

---

## Endpoints

### `GET /api/mazes` → 200 (PROPOSED shape)
Lists the available mazes (at least two ship with the game).
```json
[
  { "id": "catacomb-1", "name": "Kom El-Shoqafa I", "width": 10, "height": 10 }
]
```

### `POST /api/games` → 201 `GameState` (FROZEN request, response = GameState)
```json
{ "playerName": "Sara", "mazeId": "catacomb-1", "level": "EASY", "seed": 42 }
```
`seed` is optional. Errors: 400 (invalid body or unknown level), 404 (unknown `mazeId`).

### `GET /api/games/{id}` → 200 `GameState`
Errors: 404.

### `POST /api/games/{id}/moves` → 200 `GameState` (includes `events` of the turn)
```json
{ "direction": "UP" }
```
Errors: 400 (illegal move: wall or off grid; no turn consumed), 404 (unknown game), 409 (game already finished).

### `GET /api/games/{id}/hud` → 200 `Hud`
Same shape as the `hud` object inside `GameState`. Errors: 404.

### `POST /api/games/{id}/restart` → 200 `GameState`
Errors: 404.

### `DELETE /api/games/{id}` → 204 (no body)
Errors: 404.

---

## `GameState` (FROZEN, except `score`)

```json
{
  "gameId": "g1",
  "status": "IN_PROGRESS",
  "level": "EASY",
  "turn": 3,
  "width": 10,
  "height": 10,
  "cells": [["WALL", "FLOOR"]],
  "hero": { "x": 1, "y": 1, "lives": 3 },
  "enemies": [{ "x": 5, "y": 5 }],
  "gems": [{ "x": 2, "y": 3 }],
  "events": [{ "type": "LifeLost", "turn": 3 }],
  "hud": {
    "lives": 3, "x": 1, "y": 1, "turn": 3,
    "gems": 0, "level": "EASY", "bearingDeg": 45.0
  },
  "score": null
}
```

- `events` holds only the events of the turn just played (empty on `GET`).
- `score` is **PROPOSED**: `null` while `IN_PROGRESS`, an object once `status` is `WON` or `LOST`:
  ```json
  { "gemsCollected": 2, "turnsTaken": 41, "livesRemaining": 1, "elapsedSeconds": 87 }
  ```
  (the four values the spec requires at the end of a game).

## `Hud` (FROZEN)
`{ lives, x, y, turn, gems, level, bearingDeg }`. `bearingDeg` is computed on the server and is the only compass value the client uses.

## `GameEvent` (FROZEN minimal shape)
`{ "type": EventType, "turn": number }`. No extra payload fields are defined yet.

---

## Error body (FROZEN) for 400, 404, 409
```json
{ "status": 409, "error": "GAME_FINISHED", "message": "This game has already ended.", "timestamp": "2026-12-07T17:30:00Z" }
```
- `GAME_FINISHED` is FROZEN.
- Other `error` codes are **PROPOSED**: `ILLEGAL_MOVE` (400), `VALIDATION_FAILED` (400), `GAME_NOT_FOUND` (404), `MAZE_NOT_FOUND` (404).
- The client displays `message` and never parses a stack trace (none is ever returned).

---

## Open questions for S3 / S1 (resolve before Deliverable 1 is final)

1. `GET /api/mazes` item fields: is `{id, name, width, height}` enough?
2. `score` shape and field names as proposed above.
3. `cells` indexing: assumed `cells[y][x]` (row = y), with `hero.x` as the column. Confirm.
4. Is `x`/`y` zero-based? Assumed yes.
5. Does `POST /api/games` return 201 or 200?
6. Are the proposed `error` codes accepted, or is there a different list?
7. Should events carry payload (for example the new position for `TeleportedThroughLoophole`)? Currently no.
