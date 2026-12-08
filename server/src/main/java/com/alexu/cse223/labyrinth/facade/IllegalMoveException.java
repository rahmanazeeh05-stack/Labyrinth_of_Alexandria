package com.alexu.cse223.labyrinth.facade;

/**
 * Thrown when a move runs into a wall or off the grid. The turn is not
 * consumed. Mapped to HTTP 400.
 */
public class IllegalMoveException extends RuntimeException {

    /**
     * Creates the exception with an explanation of why the move was refused.
     *
     * @param message reason the move is illegal
     */
    public IllegalMoveException(String message) {
        super(message);
    }
}
