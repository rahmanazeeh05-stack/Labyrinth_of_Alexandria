package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class EnemyAndGemTest {

    @Test
    void enemyMoves() {
        Enemy e = new Enemy(new Position(3, 3));
        e.moveTo(new Position(3, 4));
        assertEquals(new Position(3, 4), e.getPosition());
    }

    @Test
    void enemyRejectsNull() {
        assertThrows(NullPointerException.class, () -> new Enemy(null));
        assertThrows(NullPointerException.class, () -> new Enemy(new Position(0, 0)).moveTo(null));
    }

    @Test
    void gemHasValueEquality() {
        assertEquals(new Gem(new Position(1, 2)), new Gem(new Position(1, 2)));
        assertThrows(NullPointerException.class, () -> new Gem(null));
    }
}
