# Use case scenario: Move Hero (play one turn)

**Actor:** Player
**Goal:** advance the game by one turn in a chosen direction.
**Preconditions:** a game exists and its status is IN_PROGRESS (the player used Start Game).
**Postcondition on success:** the turn counter is one higher, the hero, enemies, gems and lives are updated, and the HUD shows the new values.

## Main flow
1. The player presses an arrow key or an on-screen button.
2. The client sends the direction to the server.
3. The system validates the move: the target cell is inside the maze and is not a wall (include: Validate Move).
4. The hero moves to the target cell.
5. The system applies the effect of that cell (include: Apply Cell Effects). On plain floor nothing happens.
6. Every enemy takes one step, following the strategy of the current level (include: Move Enemies). Enemies never enter walls, wells, loopholes or a cell held by another enemy.
7. The system checks again whether an enemy and the hero share a cell.
8. With probability p, and while fewer than G gems are on the board, a new gem appears on a free floor cell.
9. The system publishes the events of the turn: hero moved, enemies moved and anything below that happened (include: Update HUD from Events).
10. The system returns the new state with those events.
11. The client updates the board and the HUD from the events (hearts, position, turn, gems, compass).

## Extensions and alternative flows
- **A1, illegal move (at step 3).** The target is a wall or outside the maze. The system rejects the move with an error, no turn is consumed and nothing changes. The client shows the message and the player moves again.
- **A2, game already finished (at step 3).** The status is WON or LOST. The system rejects the move with a conflict error. The player can restart or delete the game.
- **A3, unknown game (at step 3).** The game id does not exist, for example after the server restarted. The system answers not found and the client offers to start a new game.
- **B1, well (at step 5, extend: Lose Life).** The hero loses one life and returns to the entrance. Flow continues at step 6.
- **B2, loophole (at step 5, extend: Teleport Through Loophole).** The hero is moved to the partner loophole and does not lose a life. Arriving by teleport does not trigger the loophole again.
- **B3, gem (at step 4 or 5, extend: Collect Gem).** The hero collects the gem on the target cell, the gem count goes up by one and the hero gains one life, never above five. The gem disappears.
- **B4, enemy contact (at step 6 or 7, extend: Lose Life).** The hero walks into an enemy, or an enemy steps onto the hero. The hero loses one life and returns to the entrance.
- **C1, exit (at step 5, extend: Win Game).** The hero reaches an exit. The status becomes WON, the game-ended event is published and further moves are refused (A2).
- **C2, last life lost (after B1 or B4, extend: Lose Game).** Lives reach zero. The status becomes LOST, the game-ended event is published and further moves are refused (A2).
- **D1, server error.** Anything unexpected returns a generic error with no internal details. The turn is not shown as played and the player can try again.

## Other use cases in one line each
- **Start Game:** the player picks a maze and a level (include: Choose Maze and Level) and the system creates a game with the hero on the entrance, three lives and turn 0. Unknown maze or level: the system rejects the request.
- **View HUD:** the player sees lives, position, turn, gems, level and a compass arrow towards the nearest exit. The values come from the server and are refreshed from the events of each turn.
- **Restart Game:** the system resets the same game (same maze, level and seed) to its initial state.
- **Delete Game:** the system removes the game; its id then answers not found.
