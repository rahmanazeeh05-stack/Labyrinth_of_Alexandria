package com.alexu.cse223.labyrinth.domain.model;

/** Where a game is in its life: still running, won or lost. */
public enum GameStatus {
    /** The game is running and accepts moves. */
    IN_PROGRESS,
    /** The hero stepped onto an exit. */
    WON,
    /** The hero ran out of lives. */
    LOST;

    /**
     * Tells if the game is over. A finished game accepts no more moves: the engine refuses
     * them and the API answers with an error.
     *
     * @return true for WON and LOST, false for IN_PROGRESS
     */
    public boolean isFinished() {
        return this != IN_PROGRESS;
    }
}
