package edu.alexandria.labyrinth.domain.model;

/**
 * An immutable (x, y) coordinate on the maze grid.
 *
 * <p>{@code x} is the column and {@code y} the row; (0,0) is the top-left cell.
 * A position is only a value: it does not know whether it lies inside any maze
 * (see {@link Maze#inBounds(Position)}).
 *
 * @param x the column index
 * @param y the row index
 */
public record Position(int x, int y) {

    /**
     * Returns the position one step away in the given direction.
     * The result may lie outside the maze; callers must check bounds.
     *
     * @param direction the direction to step in, never {@code null}
     * @return a new position, this one is unchanged
     * @throws NullPointerException if {@code direction} is {@code null}
     */
    public Position step(Direction direction) {
        java.util.Objects.requireNonNull(direction, "direction");
        return new Position(x + direction.dx(), y + direction.dy());
    }

    /**
     * Computes the Manhattan distance (|dx| + |dy|) to another position.
     *
     * @param other the other position, never {@code null}
     * @return a non-negative distance, 0 when both positions are equal
     * @throws NullPointerException if {@code other} is {@code null}
     */
    public int manhattanDistanceTo(Position other) {
        java.util.Objects.requireNonNull(other, "other");
        return Math.abs(x - other.x) + Math.abs(y - other.y);
    }
}
