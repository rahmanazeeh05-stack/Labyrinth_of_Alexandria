# Use Case: Move Hero (play one turn)

**Primary actor:** Player
**Scope:** Labyrinth of Alexandria (Angular client + Spring Boot server)
**Goal:** Advance the game by one turn by moving the hero one cell.

## Preconditions
- A game exists and its status is `IN_PROGRESS`.
- The client holds a valid `gameId`.

## Postconditions (success)
- The turn counter is incremented and the new game state is displayed.
- The HUD reflects lives, position, turn, gems, level and compass bearing.
- The game is `IN_PROGRESS`, `WON` or `LOST`.

## Main scenario
1. The Player presses an arrow key or an on-screen button (UP, DOWN, LEFT, RIGHT).
2. The client locks input and sends `POST /api/games/{id}/moves` with the direction.
3. The server moves the hero one cell. *(include: Apply Cell Effects)*
4. The server applies the effects of the new cell. For a plain `FLOOR` cell nothing happens.
5. Every enemy moves one cell according to the level's strategy. *(include: Move Enemies)*
6. The server re-checks collisions between hero and enemies.
7. The server may spawn a gem on a free `FLOOR` cell, with probability p and never more than G gems on the board. *(include: Spawn Gem)*
8. The server publishes the turn's events to its observers and returns the new state together with the events of the turn. *(include: Update HUD)*
9. The client emits the events through `GameEventService`; the `HudComponent` and the board update from them and input is unlocked.

## Alternative flows

| # | Branch point | Condition | Behaviour |
|---|---|---|---|
| A1 | Step 3 | Target cell is a `WALL` or off the grid | *Reject Illegal Move.* The server answers 400. No turn is consumed and nothing changes. The client shows a short message and unlocks input. |
| A2 | Step 4 | Cell contains a gem | *Collect Gem.* Lives +1 (capped at 5), the gem disappears, `GemCollected` is published. |
| A3 | Step 4 | Cell is a `WELL` | *Fall Into Well.* *(include: Lose Life)* The hero loses one life and returns to the `ENTRANCE`; after that turn's enemy step the guardians are scattered away from the `ENTRANCE`; `LifeLost` is published. |
| A4 | Step 4 | Cell is a `LOOPHOLE` | *Take Loophole.* The hero is teleported to the partner loophole. No life is lost. The partner does not trigger again on arrival. `TeleportedThroughLoophole` is published. |
| A5 | Step 4 | Cell is an `EXIT` | *Win Game.* Status becomes `WON`, `GameEnded` is published, and the flow continues at A9. |
| A6 | Steps 3 and 6 | An enemy occupies the hero's cell (hero walked into it, or an enemy walked into the hero) | *Meet Enemy.* *(include: Lose Life)* The hero loses one life and returns to the `ENTRANCE`; after that turn's enemy step the guardians are scattered away from the `ENTRANCE`; `LifeLost` is published. |
| A7 | After any life loss (A3, A6) | Lives reach 0 | *Lose Game.* Status becomes `LOST`, `GameEnded` is published, and the flow continues at A9. |
| A8 | Step 2 | Server answers 404 (unknown game) or 409 (game already finished) | *Show Error Message.* The client displays the server's `message` field, keeps the previous state and unlocks input. For 409 the client offers Restart. |
| A9 | Step 8 | Status is `WON` or `LOST` | *View Final Score.* The client shows the end screen with gems collected, turns taken, lives remaining and elapsed time, all taken from the server response. Further moves are refused with 409. |

## Notes on the model
- **Single actor.** Enemies, gem spawning and the HUD feed are internal behaviour of the system, not external actors, so only the Player appears. The game rules all run on the server; the client only sends the move and renders the result.
- **include vs. extend.** Steps that happen on every turn (cell effects, enemy movement, gem spawning, HUD update) are `«include»`. Outcomes that happen only under a condition (illegal move, gem, well, loophole, exit, enemy contact, zero lives, errors) are `«extend»`, each labelled with its condition.
- **Shared sub-behaviour.** *Lose Life* is included by both *Fall Into Well* and *Meet Enemy*, because both have the same effect: lose a life, return to the entrance, and (while lives remain) scatter the guardians away from the entrance. Spec 2.2 is silent on guardian positions after a life is lost; the scatter is a documented team rule. *Lose Game* extends *Lose Life* under the condition lives = 0.
- **Start Game** includes *Choose Maze* and *Choose Level*. Switching level is done by starting a new game or restarting.
