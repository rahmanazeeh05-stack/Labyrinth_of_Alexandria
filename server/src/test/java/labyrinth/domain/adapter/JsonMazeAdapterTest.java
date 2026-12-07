package labyrinth.domain.adapter;

import labyrinth.domain.model.CellType;
import labyrinth.domain.model.InvalidMazeException;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JsonMazeAdapterTest {

    private static String problems(String json) {
        InvalidMazeException e = assertThrows(InvalidMazeException.class, () -> new JsonMazeAdapter(json).load());
        return String.join(" | ", e.getProblems());
    }

    @Test
    void readsTheCellNamesOfTheApi() {
        Maze maze = new JsonMazeAdapter("""
                { "name": "tiny", "cells": [["WALL","ENTRANCE","FLOOR"],["WELL","LOOPHOLE","EXIT"]] }
                """).load();
        assertEquals(3, maze.getWidth());
        assertEquals(2, maze.getHeight());
        assertEquals(CellType.ENTRANCE, maze.typeAt(new Position(1, 0)));
        assertEquals(CellType.EXIT, maze.typeAt(new Position(2, 1)));
        assertEquals(CellType.WELL, maze.typeAt(new Position(0, 1)));
    }

    @Test
    void theNameIsOptional() {
        assertEquals(1, new JsonMazeAdapter("{\"cells\":[[\"FLOOR\"]]}").load().getWidth());
    }

    @Test
    void brokenJsonIsReported() {
        assertTrue(problems("{ \"cells\": [[").contains("not valid JSON"));
    }

    @Test
    void aMissingOrEmptyCellsListIsReported() {
        assertTrue(problems("{}").contains("\"cells\""));
        assertTrue(problems("{\"cells\": []}").contains("\"cells\""));
        assertTrue(problems("[1,2]").contains("\"cells\""));
    }

    @Test
    void anUnknownCellNameIsReportedWithItsPosition() {
        String p = problems("{\"cells\":[[\"FLOOR\",\"LAVA\"]]}");
        assertTrue(p.contains("LAVA"));
        assertTrue(p.contains("(1,0)"));
    }

    @Test
    void aCellThatIsNotAStringIsReported() {
        assertTrue(problems("{\"cells\":[[\"FLOOR\",7]]}").contains("not a string"));
    }

    @Test
    void aRowThatIsNotAListIsReported() {
        assertTrue(problems("{\"cells\":[[\"FLOOR\"],\"oops\"]}").contains("row 1 is not a list"));
    }

    @Test
    void rowsOfDifferentLengthAreReported() {
        assertTrue(problems("{\"cells\":[[\"FLOOR\",\"FLOOR\"],[\"FLOOR\"]]}").contains("row 1 has length 1"));
    }

    @Test
    void jsonMustNotBeNull() {
        assertThrows(NullPointerException.class, () -> new JsonMazeAdapter(null));
    }
}
