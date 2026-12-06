package edu.alexandria.labyrinth.domain.model;

/**
 * One of the four orthogonal directions a hero or enemy can step.
 *
 * <p>Coordinate convention used everywhere in the project: {@code x} is the column,
 * {@code y} is the row, and (0,0) is the top-left cell. Therefore {@link #UP}
 * decreases {@code y}.
 */
public enum Direction {
    UP(0, -1),
    DOWN(0, 1),
    LEFT(-1, 0),
    RIGHT(1, 0);

    private final int dx;
    private final int dy;

    Direction(int dx, int dy) {
        this.dx = dx;
        this.dy = dy;
    }

    /**
     * Returns the column offset of one step in this direction.
     *
     * @return -1, 0 or 1
     */
    public int dx() {
        return dx;
    }

    /**
     * Returns the row offset of one step in this direction.
     *
     * @return -1, 0 or 1
     */
    public int dy() {
        return dy;
    }
}
