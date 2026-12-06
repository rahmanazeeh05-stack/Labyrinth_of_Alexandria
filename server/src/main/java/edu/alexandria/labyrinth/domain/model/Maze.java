package edu.alexandria.labyrinth.domain.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * An immutable rectangular grid of {@link CellType}s.
 *
 * <p>This class only stores and answers questions about the grid. Whether a maze
 * is <em>playable</em> (one entrance, reachable exits, valid loopholes, size limits)
 * is checked separately by a validator, so a malformed maze can still be built and
 * then rejected with a clear message.
 */
public final class Maze {

    private final CellType[][] cells; // cells[y][x]
    private final int width;
    private final int height;

    /**
     * Builds a maze from rows of cell types. The input is copied defensively.
     *
     * @param rows the grid as {@code rows[y][x]}, non-empty and rectangular
     * @throws NullPointerException     if {@code rows} or any row or cell is {@code null}
     * @throws IllegalArgumentException if the grid is empty or its rows differ in length
     */
    public Maze(CellType[][] rows) {
        Objects.requireNonNull(rows, "rows");
        if (rows.length == 0 || rows[0] == null || rows[0].length == 0) {
            throw new IllegalArgumentException("maze must have at least one cell");
        }
        this.height = rows.length;
        this.width = rows[0].length;
        this.cells = new CellType[height][width];
        for (int y = 0; y < height; y++) {
            Objects.requireNonNull(rows[y], "row " + y);
            if (rows[y].length != width) {
                throw new IllegalArgumentException(
                        "row " + y + " has length " + rows[y].length + " but expected " + width);
            }
            for (int x = 0; x < width; x++) {
                cells[y][x] = Objects.requireNonNull(rows[y][x], "cell (" + x + "," + y + ")");
            }
        }
    }

    /**
     * Returns the number of columns.
     *
     * @return the width, at least 1
     */
    public int getWidth() {
        return width;
    }

    /**
     * Returns the number of rows.
     *
     * @return the height, at least 1
     */
    public int getHeight() {
        return height;
    }

    /**
     * Tells whether a position lies inside the grid.
     *
     * @param p the position to test, never {@code null}
     * @return {@code true} if 0 &lt;= x &lt; width and 0 &lt;= y &lt; height
     * @throws NullPointerException if {@code p} is {@code null}
     */
    public boolean inBounds(Position p) {
        Objects.requireNonNull(p, "p");
        return p.x() >= 0 && p.x() < width && p.y() >= 0 && p.y() < height;
    }

    /**
     * Returns the cell type at a position.
     *
     * @param p a position inside the maze, never {@code null}
     * @return the cell type, never {@code null}
     * @throws NullPointerException      if {@code p} is {@code null}
     * @throws IndexOutOfBoundsException if {@code p} is outside the maze
     */
    public CellType typeAt(Position p) {
        if (!inBounds(p)) {
            throw new IndexOutOfBoundsException("position outside maze: " + p);
        }
        return cells[p.y()][p.x()];
    }

    /**
     * Returns every position holding the given cell type, in row-major order
     * (top row first, left to right).
     *
     * @param type the type to search for, never {@code null}
     * @return a new list, empty if there is none
     * @throws NullPointerException if {@code type} is {@code null}
     */
    public List<Position> positionsOf(CellType type) {
        Objects.requireNonNull(type, "type");
        List<Position> result = new ArrayList<>();
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                if (cells[y][x] == type) {
                    result.add(new Position(x, y));
                }
            }
        }
        return result;
    }

    /**
     * Returns the first ENTRANCE cell in row-major order.
     *
     * @return the entrance, or empty if the maze has none
     */
    public Optional<Position> entrance() {
        return positionsOf(CellType.ENTRANCE).stream().findFirst();
    }

    /**
     * Returns the four orthogonal neighbours that lie inside the maze, regardless of
     * their cell type. Order is UP, DOWN, LEFT, RIGHT so results are deterministic.
     *
     * @param p the centre position, never {@code null}
     * @return a new list with 2 to 4 positions (fewer only at borders)
     * @throws NullPointerException if {@code p} is {@code null}
     */
    public List<Position> neighbours(Position p) {
        Objects.requireNonNull(p, "p");
        List<Position> result = new ArrayList<>(4);
        for (Direction d : Direction.values()) {
            Position next = p.step(d);
            if (inBounds(next)) {
                result.add(next);
            }
        }
        return result;
    }
}
