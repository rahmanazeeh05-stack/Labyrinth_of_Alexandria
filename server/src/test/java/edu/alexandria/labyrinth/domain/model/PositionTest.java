package edu.alexandria.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PositionTest {

    @ParameterizedTest
    @CsvSource({"UP,5,4", "DOWN,5,6", "LEFT,4,5", "RIGHT,6,5"})
    void stepMovesOneCellInEachDirection(Direction d, int x, int y) {
        assertEquals(new Position(x, y), new Position(5, 5).step(d));
    }

    @Test
    void stepDoesNotChangeOriginal() {
        Position p = new Position(2, 2);
        p.step(Direction.UP);
        assertEquals(new Position(2, 2), p);
    }

    @Test
    void stepRejectsNullDirection() {
        assertThrows(NullPointerException.class, () -> new Position(0, 0).step(null));
    }

    @Test
    void manhattanDistanceIsSymmetricAndZeroForSamePosition() {
        Position a = new Position(1, 1);
        Position b = new Position(4, 5);
        assertEquals(7, a.manhattanDistanceTo(b));
        assertEquals(7, b.manhattanDistanceTo(a));
        assertEquals(0, a.manhattanDistanceTo(a));
    }

    @Test
    void equalityIsByValue() {
        assertEquals(new Position(3, 4), new Position(3, 4));
        assertNotEquals(new Position(3, 4), new Position(4, 3));
    }
}
