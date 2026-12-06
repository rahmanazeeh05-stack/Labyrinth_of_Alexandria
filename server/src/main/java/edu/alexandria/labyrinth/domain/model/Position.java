package edu.alexandria.labyrinth.domain.model;

/**
 * A spot on the maze grid.
 *
 * @param x the column
 * @param y the row
 */
public record Position(int x, int y) {

    /**
     * Gets the position one step away. It can be outside the maze, so check the bounds.
     *
     * @param direction the direction to move
     * @return the new position
     */
    public Position step(Direction direction) {
        return new Position(x + direction.dx(), y + direction.dy());
    }

    /**
     * Counts the steps between two positions if you only move up, down, left or right.
     *
     * @param other the other position
     * @return the distance, 0 if both are the same
     */
    public int manhattanDistanceTo(Position other) {
        return Math.abs(x - other.x) + Math.abs(y - other.y);
    }
}
