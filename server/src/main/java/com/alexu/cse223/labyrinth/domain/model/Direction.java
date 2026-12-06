package com.alexu.cse223.labyrinth.domain.model;

/**
 * The four moves a character can make. x is the column, y is the row and (0,0) is the top-left
 * cell, so UP makes y smaller and DOWN makes it bigger.
 */
public enum Direction {
    /** One row up. */
    UP(0, -1),
    /** One row down. */
    DOWN(0, 1),
    /** One column to the left. */
    LEFT(-1, 0),
    /** One column to the right. */
    RIGHT(1, 0);

    private final int dx;
    private final int dy;

    Direction(int dx, int dy) {
        this.dx = dx;
        this.dy = dy;
    }

    /**
     * Says how much the column changes for one step.
     *
     * @return -1 for LEFT, +1 for RIGHT, 0 for UP and DOWN
     */
    public int dx() {
        return dx;
    }

    /**
     * Says how much the row changes for one step. Rows count downwards, so UP is -1.
     *
     * @return -1 for UP, +1 for DOWN, 0 for LEFT and RIGHT
     */
    public int dy() {
        return dy;
    }
}
