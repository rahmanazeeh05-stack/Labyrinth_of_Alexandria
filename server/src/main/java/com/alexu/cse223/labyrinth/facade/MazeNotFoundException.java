package com.alexu.cse223.labyrinth.facade;

/** Thrown when a game is started with a maze id that is not in the catalogue. Mapped to HTTP 404. */
public class MazeNotFoundException extends RuntimeException {

    /**
     * Creates the exception for an unknown maze.
     *
     * @param mazeId the id that was not found
     */
    public MazeNotFoundException(String mazeId) {
        super("No maze with id '" + mazeId + "'");
    }
}
