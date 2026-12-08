package com.alexu.cse223.labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.alexu.cse223.labyrinth.api.dto.GameStateDto;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class GameFacadeTest {

    private GameFacade facade;
    private String id;

    @BeforeEach
    void setUp() {
        GameRegistry.getInstance().reset();
        facade = new GameFacade(GameRegistry.getInstance());
        id = facade.startGame("jana", "catacomb-1", "EASY", 42L).gameId();
    }

    private void walk(Direction d, int times) {
        for (int i = 0; i < times; i++) {
            facade.move(id, d);
        }
    }

    @Test
    void startPlacesHeroOnEntranceWithThreeLives() {
        GameStateDto s = facade.getGame(id);
        assertEquals("IN_PROGRESS", s.status());
        assertEquals(3, s.hero().lives());
        assertEquals(1, s.hero().x());
        assertEquals(1, s.hero().y());
        assertEquals(0, s.turn());
        assertEquals(10, s.cells().size());
    }

    @Test
    void legalMoveAdvancesTurnAndEmitsHeroMoved() {
        GameStateDto s = facade.move(id, Direction.DOWN);
        assertEquals(1, s.turn());
        assertEquals(2, s.hero().y());
        assertEquals("HeroMoved", s.events().get(0).type());
    }

    @Test
    void wallMoveIsRejectedWithoutConsumingTurn() {
        assertThrows(IllegalMoveException.class, () -> facade.move(id, Direction.UP));
        assertEquals(0, facade.getGame(id).turn());
    }

    @Test
    void wellCostsLifeAndReturnsHeroToEntrance() {
        walk(Direction.DOWN, 6);
        walk(Direction.RIGHT, 5);
        GameStateDto s = facade.move(id, Direction.UP);
        assertEquals(2, s.hero().lives());
        assertEquals(1, s.hero().x());
        assertEquals(1, s.hero().y());
        assertTrue(s.events().stream().anyMatch(e -> e.type().equals("LifeLost")));
    }

    @Test
    void threeWellsEndTheGameAsLost() {
        walk(Direction.DOWN, 6);
        walk(Direction.RIGHT, 5);
        for (int i = 0; i < 3; i++) {
            facade.move(id, Direction.UP);
            if (i < 2) {
                walk(Direction.DOWN, 6);
                walk(Direction.RIGHT, 5);
            }
        }
        assertEquals("LOST", facade.getGame(id).status());
        assertThrows(GameFinishedException.class, () -> facade.move(id, Direction.DOWN));
    }

    @Test
    void reachingExitWinsAndBlocksFurtherMoves() {
        walk(Direction.DOWN, 6);
        walk(Direction.RIGHT, 5);
        facade.move(id, Direction.DOWN);
        walk(Direction.RIGHT, 2);
        GameStateDto s = facade.getGame(id);
        assertEquals("WON", s.status());
        assertTrue(s.events().stream().anyMatch(e -> e.type().equals("GameEnded")));
        assertThrows(GameFinishedException.class, () -> facade.move(id, Direction.LEFT));
    }

    @Test
    void hudMatchesStateAndBearingPointsTowardExit() {
        var hud = facade.getHud(id);
        assertEquals(3, hud.lives());
        assertEquals("EASY", hud.level());
        assertEquals(135.0, hud.bearingDeg(), 1e-9);
    }

    @Test
    void restartResetsButKeepsId() {
        facade.move(id, Direction.DOWN);
        GameStateDto s = facade.restart(id);
        assertEquals(id, s.gameId());
        assertEquals(0, s.turn());
        assertEquals(1, s.hero().y());
        assertTrue(s.events().isEmpty());
    }

    @Test
    void deleteRemovesGame() {
        facade.delete(id);
        assertThrows(GameNotFoundException.class, () -> facade.getGame(id));
        assertThrows(GameNotFoundException.class, () -> facade.delete(id));
    }

    @Test
    void unknownIdsAndMazesAreRejected() {
        assertThrows(GameNotFoundException.class, () -> facade.move("nope", Direction.UP));
        assertThrows(GameNotFoundException.class, () -> facade.getHud("nope"));
        assertThrows(GameNotFoundException.class, () -> facade.restart("nope"));
        assertThrows(MazeNotFoundException.class, () -> facade.startGame("a", "nope", "EASY", null));
    }

    @Test
    void catalogueListsAtLeastTwoMazesAndGameIdsAreUnique() {
        assertTrue(facade.listMazes().size() >= 2);
        String other = facade.startGame("b", "catacomb-2", "HARD", null).gameId();
        assertFalse(other.equals(id));
    }
}
