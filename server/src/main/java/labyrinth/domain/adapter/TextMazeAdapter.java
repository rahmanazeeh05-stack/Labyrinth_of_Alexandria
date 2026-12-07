package labyrinth.domain.adapter;

import labyrinth.domain.model.CellType;
import labyrinth.domain.model.InvalidMazeException;
import labyrinth.domain.model.Maze;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Adapts the legacy text format to a Maze. One line per row, one character per cell:
 * <pre>
 * #  wall      .  floor     S  entrance     E  exit     W  well     L  loophole
 * </pre>
 * Blank lines before and after the drawing are ignored. Windows and Unix line ends both work.
 */
public final class TextMazeAdapter implements MazeSource {

    private final String text;

    /**
     * Creates the adapter.
     *
     * @param text the maze drawing, see the class description
     * @throws NullPointerException if text is null
     */
    public TextMazeAdapter(String text) {
        this.text = Objects.requireNonNull(text);
    }

    /**
     * Reads the drawing.
     *
     * @return the maze, with row 0 being the first line
     * @throws InvalidMazeException if the text is empty, a character is unknown or the rows
     *                              have different lengths; every problem is listed
     */
    @Override
    public Maze load() {
        List<String> rows = drawingRows();
        List<String> problems = new ArrayList<>();
        if (rows.isEmpty()) {
            throw new InvalidMazeException(List.of("the maze text is empty"));
        }
        CellType[][] grid = new CellType[rows.size()][];
        int width = rows.get(0).length();
        for (int y = 0; y < rows.size(); y++) {
            String row = rows.get(y);
            if (row.length() != width) {
                problems.add("row " + y + " has length " + row.length() + " but row 0 has " + width);
            }
            grid[y] = new CellType[row.length()];
            for (int x = 0; x < row.length(); x++) {
                CellType type = symbol(row.charAt(x));
                if (type == null) {
                    problems.add("unknown symbol '" + row.charAt(x) + "' at (" + x + "," + y + ")");
                } else {
                    grid[y][x] = type;
                }
            }
        }
        if (!problems.isEmpty()) {
            throw new InvalidMazeException(problems);
        }
        return new Maze(grid);
    }

    // Splits into lines, cuts trailing spaces, and drops blank lines at the start and the end.
    private List<String> drawingRows() {
        List<String> rows = new ArrayList<>();
        for (String line : text.split("\\R", -1)) {
            rows.add(line.stripTrailing());
        }
        while (!rows.isEmpty() && rows.get(0).isEmpty()) {
            rows.remove(0);
        }
        while (!rows.isEmpty() && rows.get(rows.size() - 1).isEmpty()) {
            rows.remove(rows.size() - 1);
        }
        return rows;
    }

    private CellType symbol(char c) {
        return switch (c) {
            case '#' -> CellType.WALL;
            case '.' -> CellType.FLOOR;
            case 'S' -> CellType.ENTRANCE;
            case 'E' -> CellType.EXIT;
            case 'W' -> CellType.WELL;
            case 'L' -> CellType.LOOPHOLE;
            default -> null;
        };
    }
}
