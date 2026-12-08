package com.alexu.cse223.labyrinth.facade;

/** Thrown when a move is attempted on a game that is already WON or LOST. Mapped to HTTP 409. */
public class GameFinishedException extends RuntimeException {

    /**
     * Creates the exception for a finished game.
     *
     * @param gameId id of the finished game
     */
    public GameFinishedException(String gameId) {
        super("Game '" + gameId + "' has finished and accepts no further moves");
    }
}
