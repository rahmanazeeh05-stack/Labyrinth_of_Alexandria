package com.alexu.cse223.labyrinth.facade;

/** Thrown when a request names a game id that does not exist. Mapped to HTTP 404. */
public class GameNotFoundException extends RuntimeException {

    /**
     * Creates the exception for an unknown game.
     *
     * @param gameId the id that was not found
     */
    public GameNotFoundException(String gameId) {
        super("No game with id '" + gameId + "'");
    }
}
