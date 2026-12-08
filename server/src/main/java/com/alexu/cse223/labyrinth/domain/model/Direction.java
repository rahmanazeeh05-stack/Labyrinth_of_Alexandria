package com.alexu.cse223.labyrinth.domain.model;

/**
 * The four moves a hero can make. The grid origin is the top-left corner, so
 * UP decreases y and RIGHT increases x.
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
     * Horizontal step of this direction.
     *
     * @return -1, 0 or 1 to add to the x coordinate
     */
    public int dx() {
        return dx;
    }

    /**
     * Vertical step of this direction.
     *
     * @return -1, 0 or 1 to add to the y coordinate
     */
    public int dy() {
        return dy;
    }
}
