package labyrinth.domain.adapter;

import labyrinth.domain.model.CellType;
import labyrinth.domain.model.InvalidMazeException;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TextMazeAdapterTest {

    @Test
    void readsEverySymbol() {
        Maze maze = new TextMazeAdapter("#S.E\nWL..").load();
        assertEquals(4, maze.getWidth());
        assertEquals(2, maze.getHeight());
        assertEquals(CellType.WALL, maze.typeAt(new Position(0, 0)));
        assertEquals(CellType.ENTRANCE, maze.typeAt(new Position(1, 0)));
        assertEquals(CellType.FLOOR, maze.typeAt(new Position(2, 0)));
        assertEquals(CellType.EXIT, maze.typeAt(new Position(3, 0)));
        assertEquals(CellType.WELL, maze.typeAt(new Position(0, 1)));
        assertEquals(CellType.LOOPHOLE, maze.typeAt(new Position(1, 1)));
    }

    @Test
    void windowsLineEndsAndBlankLinesAroundTheDrawingAreIgnored() {
        Maze maze = new TextMazeAdapter("\r\n\r\n#S.E  \r\n#...\r\n\r\n").load();
        assertEquals(4, maze.getWidth());
        assertEquals(2, maze.getHeight());
    }

    @Test
    void anUnknownSymbolIsReportedWithItsPosition() {
        InvalidMazeException e = assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter("#S.E\n#?..").load());
        assertEquals(1, e.getProblems().size());
        assertTrue(e.getProblems().get(0).contains("'?'"));
        assertTrue(e.getProblems().get(0).contains("(1,1)"));
    }

    @Test
    void rowsOfDifferentLengthAreReported() {
        InvalidMazeException e = assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter("#S.E\n#.").load());
        assertTrue(e.getProblems().get(0).contains("row 1"));
    }

    @Test
    void allProblemsAreListedTogether() {
        InvalidMazeException e = assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter("#S?E\n#.x").load());
        assertEquals(3, e.getProblems().size());
    }

    @Test
    void emptyTextIsRejected() {
        assertThrows(InvalidMazeException.class, () -> new TextMazeAdapter("  \n\n").load());
    }

    @Test
    void textMustNotBeNull() {
        assertThrows(NullPointerException.class, () -> new TextMazeAdapter(null));
    }
}
