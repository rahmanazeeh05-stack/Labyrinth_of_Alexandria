package com.alexu.cse223.labyrinth.domain.model;

/**
 * A spot on the maze grid. It is only a pair of numbers: it does not know which maze it is in,
 * so it can also describe a spot outside the grid (use Maze.inBounds to find out).
 *
 * @param x the column, 0 is the left edge
 * @param y the row, 0 is the top edge
 */
public record Position(int x, int y) {

    /**
     * Gives the spot next to this one in the given direction. Nothing is checked here, so the
     * result can be outside the maze (even negative). Ask the maze before using it.
     *
     * @param direction which way to step
     * @return the new position, this position is not changed
     * @throws NullPointerException if direction is null
     */
    public Position step(Direction direction) {
        return new Position(x + direction.dx(), y + direction.dy());
    }

    /**
     * Counts the up/down/left/right steps between two spots, ignoring walls. The medium enemy
     * uses it to see if the hero is inside its sensing radius.
     *
     * @param other the spot to measure to
     * @return the number of steps, 0 if both are the same spot
     * @throws NullPointerException if other is null
     */
    public int manhattanDistanceTo(Position other) {
        return Math.abs(x - other.x) + Math.abs(y - other.y);
    }
}
