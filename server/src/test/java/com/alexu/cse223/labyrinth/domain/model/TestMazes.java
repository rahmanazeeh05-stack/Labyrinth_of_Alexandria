package com.alexu.cse223.labyrinth.domain.model;

/** Small mazes for tests. # wall, . floor, S entrance, E exit, W well, L loophole. */
public final class TestMazes {

    private TestMazes() {
    }

    /** Turns rows of text into a maze. */
    public static Maze of(String... rows) {
        CellType[][] grid = new CellType[rows.length][];
        for (int y = 0; y < rows.length; y++) {
            grid[y] = new CellType[rows[y].length()];
            for (int x = 0; x < rows[y].length(); x++) {
                grid[y][x] = switch (rows[y].charAt(x)) {
                    case '#' -> CellType.WALL;
                    case '.' -> CellType.FLOOR;
                    case 'S' -> CellType.ENTRANCE;
                    case 'E' -> CellType.EXIT;
                    case 'W' -> CellType.WELL;
                    case 'L' -> CellType.LOOPHOLE;
                    default -> throw new IllegalArgumentException("unknown char " + rows[y].charAt(x));
                };
            }
        }
        return new Maze(grid);
    }

    /** Entrance on the left, exit on the right, walls above and below. */
    public static Maze corridor() {
        return of("#####",
                  "S...E",
                  "#####");
    }

    /** Same corridor with a well in the middle. */
    public static Maze withWell() {
        return of("#####",
                  "S.W.E",
                  "#####");
    }

    /** A walled box of any size with the entrance at (1,1) and the exit in the opposite corner. */
    public static Maze open(int width, int height) {
        CellType[][] grid = new CellType[height][width];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                boolean border = x == 0 || y == 0 || x == width - 1 || y == height - 1;
                grid[y][x] = border ? CellType.WALL : CellType.FLOOR;
            }
        }
        grid[1][1] = CellType.ENTRANCE;
        grid[height - 2][width - 2] = CellType.EXIT;
        return new Maze(grid);
    }
}
