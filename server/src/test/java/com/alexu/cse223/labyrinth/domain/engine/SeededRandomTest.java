package com.alexu.cse223.labyrinth.domain.engine;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SeededRandomTest {

    @Test
    void sameSeedGivesSameNumbers() {
        SeededRandom a = new SeededRandom(7);
        SeededRandom b = new SeededRandom(7);
        for (int i = 0; i < 20; i++) {
            assertEquals(a.nextInt(100), b.nextInt(100));
            assertEquals(a.nextDouble(), b.nextDouble());
        }
    }

    @Test
    void differentSeedsGiveDifferentNumbers() {
        SeededRandom a = new SeededRandom(1);
        SeededRandom b = new SeededRandom(2);
        boolean different = false;
        for (int i = 0; i < 20; i++) {
            if (a.nextInt(1000) != b.nextInt(1000)) {
                different = true;
            }
        }
        assertTrue(different);
    }

    @Test
    void numbersStayInTheirRange() {
        SeededRandom r = new SeededRandom(0);
        for (int i = 0; i < 200; i++) {
            int n = r.nextInt(5);
            double d = r.nextDouble();
            assertTrue(n >= 0 && n < 5);
            assertTrue(d >= 0.0 && d < 1.0);
        }
    }

    @Test
    void zeroBoundIsRejected() {
        assertThrows(IllegalArgumentException.class, () -> new SeededRandom(1).nextInt(0));
    }

    @Test
    void negativeSeedIsAllowed() {
        assertNotEquals(-1, new SeededRandom(-5).nextInt(1000) - 1000);
    }
}
