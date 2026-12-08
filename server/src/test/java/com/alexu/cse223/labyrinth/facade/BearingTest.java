package com.alexu.cse223.labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BearingTest {

    @ParameterizedTest
    @CsvSource({
            "5,5,5,2,0",
            "5,5,8,2,45",
            "5,5,8,5,90",
            "5,5,8,8,135",
            "5,5,5,8,180",
            "5,5,2,8,225",
            "5,5,2,5,270",
            "5,5,2,2,315"
    })
    void eightCompassDirections(int fx, int fy, int tx, int ty, double expected) {
        assertEquals(expected, Bearing.degrees(fx, fy, tx, ty), 1e-9);
    }

    @org.junit.jupiter.api.Test
    void sameCellGivesZero() {
        assertEquals(0.0, Bearing.degrees(3, 3, 3, 3));
    }

    @org.junit.jupiter.api.Test
    void trueAngleIsNotSnappedToEightDirections() {
        assertEquals(Math.toDegrees(Math.atan2(2, 1)), Bearing.degrees(0, 5, 2, 4), 1e-9);
    }
}
