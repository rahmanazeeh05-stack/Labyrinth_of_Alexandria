package com.alexu.cse223.labyrinth.domain.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * The grid of cells. It cannot be changed after it is created, so many games can share the
 * same maze safely. A maze can be built even if it is not playable (two entrances, no exit...);
 * MazeValidator is the class that checks the game rules.
 */
public final class Maze {

    private final CellType[][] cells; // cells[y][x]
    private final int width;
    private final int height;

    /**
     * Creates a maze from rows of cells. The array is copied, so changing it afterwards does
     * not change the maze.
     *
     * @param rows the grid written as rows[y][x]
     * @throws IllegalArgumentException if there are no rows, or a row is empty or shorter or longer than the first
     * @throws NullPointerException if rows, or any cell inside it, is null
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

    /**
     * Says how many columns the maze has. The game rules allow 8 to 40 (see MazeValidator).
     *
     * @return the number of columns, at least 1
     */
    public int getWidth() {
        return width;
    }

    /**
     * Says how many rows the maze has. The game rules allow 8 to 40 (see MazeValidator).
     *
     * @return the number of rows, at least 1
     */
    public int getHeight() {
        return height;
    }

    /**
     * Tells if a position is on the grid. The engine uses it to reject moves off the edge.
     *
     * @param p the position to check
     * @return true if x is from 0 to width-1 and y is from 0 to height-1
     * @throws NullPointerException if p is null
     */
    public boolean inBounds(Position p) {
        return p.x() >= 0 && p.x() < width && p.y() >= 0 && p.y() < height;
    }

    /**
     * Gives the kind of cell at a position.
     *
     * @param p a position that is inside the maze, check with inBounds first
     * @return the cell type
     * @throws IndexOutOfBoundsException if p is outside the maze
     * @throws NullPointerException if p is null
     */
    public CellType typeAt(Position p) {
        if (!inBounds(p)) {
            throw new IndexOutOfBoundsException("outside the maze: " + p);
        }
        return cells[p.y()][p.x()];
    }

    /**
     * Finds every cell of one type. The order is fixed: row by row from the top, left to
     * right. Because of that, the same maze always gives the same list.
     *
     * @param type the kind of cell to look for
     * @return the positions found, an empty list if there are none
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

    /**
     * Finds the entrance. A playable maze has exactly one (MazeValidator checks it); if the
     * maze breaks that rule, this gives the first one in reading order.
     *
     * @return the entrance, or empty if the maze has none
     */
    public Optional<Position> entrance() {
        List<Position> entrances = positionsOf(CellType.ENTRANCE);
        if (entrances.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(entrances.get(0));
    }

    /**
     * Gives the cells next to a position, in the fixed order up, down, left, right. Walls are
     * included, so callers filter with CellType.isHeroPassable or isEnemyPassable.
     *
     * @param p the centre position
     * @return the neighbours that are inside the maze: 4, or fewer next to an edge
     * @throws NullPointerException if p is null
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
