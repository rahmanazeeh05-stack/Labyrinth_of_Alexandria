package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class MazeTest {

    @Test
    void reportsSizeAndTypes() {
        Maze m = TestMazes.corridor();
        assertEquals(5, m.getWidth());
        assertEquals(3, m.getHeight());
        assertEquals(CellType.ENTRANCE, m.typeAt(new Position(0, 1)));
        assertEquals(CellType.EXIT, m.typeAt(new Position(4, 1)));
        assertEquals(CellType.WALL, m.typeAt(new Position(0, 0)));
    }

    @Test
    void inBoundsChecksAllFourEdges() {
        Maze m = TestMazes.corridor();
        assertTrue(m.inBounds(new Position(0, 0)));
        assertTrue(m.inBounds(new Position(4, 2)));
        assertFalse(m.inBounds(new Position(-1, 0)));
        assertFalse(m.inBounds(new Position(0, -1)));
        assertFalse(m.inBounds(new Position(5, 0)));
        assertFalse(m.inBounds(new Position(0, 3)));
    }

    @Test
    void typeAtOutsideThrows() {
        assertThrows(IndexOutOfBoundsException.class,
                () -> TestMazes.corridor().typeAt(new Position(9, 9)));
    }

    @Test
    void positionsOfIsRowMajor() {
        Maze m = TestMazes.of("S.W",
                              "W.E");
        assertEquals(List.of(new Position(2, 0), new Position(0, 1)), m.positionsOf(CellType.WELL));
    }

    @Test
    void entranceIsFoundOrEmpty() {
        assertEquals(new Position(0, 1), TestMazes.corridor().entrance().orElseThrow());
        assertTrue(TestMazes.of("..", "..").entrance().isEmpty());
    }

    @Test
    void neighboursStayInsideAndKeepOrder() {
        Maze m = TestMazes.corridor();
        assertEquals(List.of(new Position(0, 0), new Position(0, 2), new Position(1, 1)),
                m.neighbours(new Position(0, 1)));
        assertEquals(2, m.neighbours(new Position(0, 0)).size());
    }

    @Test
    void isImmutableFromTheInputArray() {
        CellType[][] grid = {{CellType.FLOOR, CellType.FLOOR}};
        Maze m = new Maze(grid);
        grid[0][0] = CellType.WALL;
        assertEquals(CellType.FLOOR, m.typeAt(new Position(0, 0)));
    }

    @Test
    void rejectsMalformedGrids() {
        assertThrows(NullPointerException.class, () -> new Maze(null));
        assertThrows(IllegalArgumentException.class, () -> new Maze(new CellType[0][]));
        assertThrows(IllegalArgumentException.class, () -> new Maze(new CellType[][] {{}}));
        assertThrows(IllegalArgumentException.class, () -> new Maze(new CellType[][] {
                {CellType.FLOOR, CellType.FLOOR}, {CellType.FLOOR}}));
        assertThrows(NullPointerException.class, () -> new Maze(new CellType[][] {{CellType.FLOOR, null}}));
    }

    @Test
    void steppingOffAnEdgeLeavesTheMaze() {
        Maze m = TestMazes.corridor();
        assertFalse(m.inBounds(new Position(0, 0).step(Direction.UP)));
        assertFalse(m.inBounds(new Position(0, 0).step(Direction.LEFT)));
        assertFalse(m.inBounds(new Position(4, 2).step(Direction.DOWN)));
        assertFalse(m.inBounds(new Position(4, 2).step(Direction.RIGHT)));
    }

    @Test
    void bottomRightCornerHasTwoNeighbours() {
        assertEquals(List.of(new Position(4, 1), new Position(3, 2)),
                TestMazes.corridor().neighbours(new Position(4, 2)));
    }
}
