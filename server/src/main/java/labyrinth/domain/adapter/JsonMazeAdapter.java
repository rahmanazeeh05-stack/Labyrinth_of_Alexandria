package labyrinth.domain.adapter;

import labyrinth.domain.model.CellType;
import labyrinth.domain.model.InvalidMazeException;
import labyrinth.domain.model.Maze;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Adapts a JSON maze to a Maze. The format uses the same cell names as the REST API:
 * <pre>
 * { "name": "Hall", "cells": [ ["WALL","WALL",...], ["WALL","ENTRANCE",...], ... ] }
 * </pre>
 * Row 0 is the first inner list. The "name" field is optional and ignored here. The domain
 * stays free of libraries, so a very small JSON reader (MiniJson) is used instead of Jackson.
 * Because this class hides the reader behind MazeSource, it can be swapped for Jackson later
 * by changing only this class.
 */
public final class JsonMazeAdapter implements MazeSource {

    private final String json;

    /**
     * Creates the adapter.
     *
     * @param json the maze document, see the class description
     * @throws NullPointerException if json is null
     */
    public JsonMazeAdapter(String json) {
        this.json = Objects.requireNonNull(json);
    }

    /**
     * Reads the document.
     *
     * @return the maze
     * @throws InvalidMazeException if the JSON is broken, "cells" is missing or is not a list of
     *                              lists of strings, a cell name is not a CellType, or the rows
     *                              have different lengths; cell and row problems are all listed
     */
    @Override
    public Maze load() {
        Object root;
        try {
            root = MiniJson.parse(json);
        } catch (IllegalArgumentException e) {
            throw new InvalidMazeException(List.of("not valid JSON: " + e.getMessage()));
        }
        if (!(root instanceof Map<?, ?> object) || !(object.get("cells") instanceof List<?> rows) || rows.isEmpty()) {
            throw new InvalidMazeException(List.of("expected an object with a non-empty \"cells\" list"));
        }
        List<String> problems = new ArrayList<>();
        CellType[][] grid = new CellType[rows.size()][];
        int width = rows.get(0) instanceof List<?> first ? first.size() : -1;
        for (int y = 0; y < rows.size(); y++) {
            if (!(rows.get(y) instanceof List<?> row)) {
                problems.add("row " + y + " is not a list");
                grid[y] = new CellType[0];
                continue;
            }
            if (row.size() != width) {
                problems.add("row " + y + " has length " + row.size() + " but row 0 has " + width);
            }
            grid[y] = new CellType[row.size()];
            for (int x = 0; x < row.size(); x++) {
                grid[y][x] = cell(row.get(x), x, y, problems);
            }
        }
        if (!problems.isEmpty()) {
            throw new InvalidMazeException(problems);
        }
        return new Maze(grid);
    }

    private CellType cell(Object value, int x, int y, List<String> problems) {
        if (value instanceof String name) {
            try {
                return CellType.valueOf(name);
            } catch (IllegalArgumentException e) {
                problems.add("unknown cell '" + name + "' at (" + x + "," + y + ")");
                return null;
            }
        }
        problems.add("cell at (" + x + "," + y + ") is not a string");
        return null;
    }
}
