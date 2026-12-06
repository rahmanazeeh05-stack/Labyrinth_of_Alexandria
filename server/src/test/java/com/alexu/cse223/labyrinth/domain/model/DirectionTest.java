package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class DirectionTest {

    @ParameterizedTest
    @CsvSource({"UP,0,-1", "DOWN,0,1", "LEFT,-1,0", "RIGHT,1,0"})
    void eachDirectionHasItsOffsets(Direction direction, int dx, int dy) {
        assertEquals(dx, direction.dx());
        assertEquals(dy, direction.dy());
    }
}
