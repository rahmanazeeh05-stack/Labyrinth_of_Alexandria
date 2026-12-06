package edu.alexandria.labyrinth.domain.model;

/** The four directions a character can move. x is the column, y is the row, (0,0) is top-left. */
public enum Direction {
    /** One row up. */
    UP(0, -1),
    /** One row down. */
    DOWN(0, 1),
    /** One column left. */
    LEFT(-1, 0),
    /** One column right. */
    RIGHT(1, 0);

    private final int dx;
    private final int dy;

    Direction(int dx, int dy) {
        this.dx = dx;
        this.dy = dy;
    }

    /** @return how much x changes for one step */
    public int dx() {
        return dx;
    }

    /** @return how much y changes for one step */
    public int dy() {
        return dy;
    }
}
