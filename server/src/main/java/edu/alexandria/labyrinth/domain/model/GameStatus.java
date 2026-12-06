package edu.alexandria.labyrinth.domain.model;

/**
 * The lifecycle of a game. A finished game ({@link #WON} or {@link #LOST}) accepts no more moves.
 */
public enum GameStatus {
    /** The game is running and accepts moves. */
    IN_PROGRESS,
    /** The hero reached an exit. */
    WON,
    /** The hero ran out of lives. */
    LOST;

    /**
     * Tells whether the game is over.
     *
     * @return {@code true} for {@link #WON} and {@link #LOST}
     */
    public boolean isFinished() {
        return this != IN_PROGRESS;
    }
}
