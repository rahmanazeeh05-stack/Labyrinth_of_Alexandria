package edu.alexandria.labyrinth.domain.model;

/** Whether the game is still running, won or lost. */
public enum GameStatus {
    /** The game is still running. */
    IN_PROGRESS,
    /** The hero reached the exit. */
    WON,
    /** The hero ran out of lives. */
    LOST;

    /** @return true if the game is over (won or lost) */
    public boolean isFinished() {
        return this != IN_PROGRESS;
    }
}
