package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class HeroTest {

    private final Position start = new Position(1, 1);

    @Test
    void startsWithThreeLives() {
        Hero h = new Hero(start);
        assertEquals(3, h.getLives());
        assertEquals(start, h.getPosition());
        assertTrue(h.isAlive());
    }

    @Test
    void loseLifeReducesLivesAndStopsAtZero() {
        Hero h = new Hero(start, 1);
        h.loseLife();
        assertEquals(0, h.getLives());
        assertFalse(h.isAlive());
        h.loseLife();
        assertEquals(0, h.getLives());
    }

    @Test
    void gainLifeIsCappedAtFive() {
        Hero h = new Hero(start); // 3
        assertTrue(h.gainLife());  // 4
        assertTrue(h.gainLife());  // 5
        assertFalse(h.gainLife()); // blocked
        assertEquals(Hero.MAX_LIVES, h.getLives());
    }

    @Test
    void moveToChangesPosition() {
        Hero h = new Hero(start);
        h.moveTo(new Position(2, 1));
        assertEquals(new Position(2, 1), h.getPosition());
    }

    @Test
    void rejectsInvalidConstruction() {
        assertThrows(NullPointerException.class, () -> new Hero(null));
        assertThrows(IllegalArgumentException.class, () -> new Hero(start, 0));
        assertThrows(IllegalArgumentException.class, () -> new Hero(start, 6));
        assertThrows(NullPointerException.class, () -> new Hero(start).moveTo(null));
    }

    @Test
    void acceptsTheLimitsOfStartingLives() {
        assertEquals(1, new Hero(start, 1).getLives());
        assertEquals(5, new Hero(start, 5).getLives());
    }
}
