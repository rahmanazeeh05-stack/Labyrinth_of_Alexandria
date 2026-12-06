package edu.alexandria.labyrinth.domain.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * The grid of cells. It cannot be changed after it is created.
 * Checking that a maze is playable is done by a separate validator.
 */
public final class Maze {

    private final CellType[][] cells; // cells[y][x]
    private final int width;
    private final int height;

    /**
     * Creates a maze from rows of cells. The array is copied.
     *
     * @param rows the grid as rows[y][x]
     * @throws IllegalArgumentException if the grid is empty or the rows have different lengths
     */
    public Maze(CellType[][] rows) {
        Objects.requireNonNull(rows);
        if (rows.length == 0 || rows[0].length == 0) {
            throw new IllegalArgumentException("maze must have at least one cell");
        }
        height = rows.length;
        width = rows[0].length;
        cells = new CellType[height][width];
        for (int y = 0; y < height; y++) {
            if (rows[y].length != width) {
                throw new IllegalArgumentException("row " + y + " has a different length");
            }
            for (int x = 0; x < width; x++) {
                if (rows[y][x] == null) {
                    throw new NullPointerException("cell (" + x + "," + y + ") is null");
                }
                cells[y][x] = rows[y][x];
            }
        }
    }

    /** @return the number of columns */
    public int getWidth() {
        return width;
    }

    /** @return the number of rows */
    public int getHeight() {
        return height;
    }

    /**
     * Checks if a position is inside the maze.
     *
     * @param p the position to check
     * @return true if it is inside
     */
    public boolean inBounds(Position p) {
        return p.x() >= 0 && p.x() < width && p.y() >= 0 && p.y() < height;
    }

    /**
     * Gets the cell type at a position.
     *
     * @param p a position inside the maze
     * @return the cell type
     * @throws IndexOutOfBoundsException if the position is outside the maze
     */
    public CellType typeAt(Position p) {
        if (!inBounds(p)) {
            throw new IndexOutOfBoundsException("outside the maze: " + p);
        }
        return cells[p.y()][p.x()];
    }

    /**
     * Finds all cells of one type, going row by row from the top left.
     *
     * @param type the type to look for
     * @return the positions found, empty if there are none
     */
    public List<Position> positionsOf(CellType type) {
        List<Position> found = new ArrayList<>();
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                if (cells[y][x] == type) {
                    found.add(new Position(x, y));
                }
            }
        }
        return found;
    }

    /** @return the first entrance cell, or empty if the maze has none */
    public Optional<Position> entrance() {
        List<Position> entrances = positionsOf(CellType.ENTRANCE);
        if (entrances.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(entrances.get(0));
    }

    /**
     * Gets the neighbours that are inside the maze, in the order up, down, left, right.
     *
     * @param p the center position
     * @return between 2 and 4 positions
     */
    public List<Position> neighbours(Position p) {
        List<Position> result = new ArrayList<>();
        for (Direction d : Direction.values()) {
            Position next = p.step(d);
            if (inBounds(next)) {
                result.add(next);
            }
        }
        return result;
    }
}
