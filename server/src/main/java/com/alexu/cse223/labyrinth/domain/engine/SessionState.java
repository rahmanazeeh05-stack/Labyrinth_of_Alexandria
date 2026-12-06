package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;

/**
 * State pattern: one object for each stage of a game's life. Each stage answers a move in
 * its own way, so GameSession has no "if the game is over" checks.
 */
interface SessionState {

    /**
     * Handles a move request in this stage.
     *
     * @param session the session that got the request
     * @param direction which way the hero tries to go
     * @return the result of the move
     */
    TurnResult move(GameSession session, Direction direction);

    /**
     * Gives the stage that matches a game status.
     *
     * @param status the status of the game
     * @return the stage object for it
     */
    static SessionState of(GameStatus status) {
        return switch (status) {
            case IN_PROGRESS -> new InProgressState();
            case WON, LOST -> new FinishedState();
        };
    }
}
