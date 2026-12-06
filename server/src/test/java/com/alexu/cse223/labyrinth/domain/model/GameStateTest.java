package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class GameStateTest {

    private GameState newState() {
        Maze m = TestMazes.corridor();
        return new GameState(m, new Hero(m.entrance().orElseThrow()),
                List.of(new Enemy(new Position(3, 1))), List.of());
    }

    @Test
    void startsInProgressAtTurnZero() {
        GameState s = newState();
        assertEquals(GameStatus.IN_PROGRESS, s.getStatus());
        assertEquals(0, s.getTurn());
        assertEquals(1, s.getEnemies().size());
    }

    @Test
    void nextTurnIncrements() {
        GameState s = newState();
        s.nextTurn();
        s.nextTurn();
        assertEquals(2, s.getTurn());
    }

    @Test
    void gemsCanBeAddedAndRemoved() {
        GameState s = newState();
        Gem g = new Gem(new Position(2, 1));
        s.addGem(g);
        assertEquals(List.of(g), s.getGems());
        assertTrue(s.removeGem(g));
        assertFalse(s.removeGem(g));
    }

    @Test
    void exposedListsAreReadOnly() {
        GameState s = newState();
        assertThrows(UnsupportedOperationException.class, () -> s.getGems().add(new Gem(new Position(1, 1))));
        assertThrows(UnsupportedOperationException.class, () -> s.getEnemies().clear());
    }

    @Test
    void statusFinishedFlag() {
        assertFalse(GameStatus.IN_PROGRESS.isFinished());
        assertTrue(GameStatus.WON.isFinished());
        assertTrue(GameStatus.LOST.isFinished());
        GameState s = newState();
        s.setStatus(GameStatus.WON);
        assertEquals(GameStatus.WON, s.getStatus());
    }
}
