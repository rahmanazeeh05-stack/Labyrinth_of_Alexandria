package edu.alexandria.labyrinth.domain.model;

/**
 * Tiny maze builders so tests read clearly. Characters: # wall, . floor, S entrance,
 * E exit, W well, L loophole.
 */
public final class TestMazes {

    private TestMazes() {
    }

    /**
     * Parses an ASCII picture into a {@link Maze}.
     *
     * @param rows one string per row, all of equal length
     * @return the parsed maze
     */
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

    /**
     * A single corridor: entrance on the left, exit on the right, walls above and below.
     *
     * @return a 5x3 maze
     */
    public static Maze corridor() {
        return of("#####",
                  "S...E",
                  "#####");
    }

    /**
     * A corridor with a well between the entrance and the exit.
     *
     * @return a 5x3 maze
     */
    public static Maze withWell() {
        return of("#####",
                  "S.W.E",
                  "#####");
    }
}
