package labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import labyrinth.api.dto.GameStateDto;
import labyrinth.api.dto.ScoreDto;
import labyrinth.domain.adapter.TextMazeAdapter;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Maze;
import labyrinth.domain.strategy.LevelStrategyFactory;
import labyrinth.domain.strategy.RandomWalkStrategy;
import org.junit.jupiter.api.Test;

class EngineGameTest {

    private static final String PLAIN = String.join("\n",
            "########",
            "#S.....#",
            "#......#",
            "#......#",
            "#......#",
            "#......#",
            "#.....E#",
            "########");

    private static final String WELL = String.join("\n",
            "########",
            "#SW....#",
            "#......#",
            "#......#",
            "#......#",
            "#......#",
            "#.....E#",
            "########");

    private static final String LOOPHOLES = String.join("\n",
            "########",
            "#SL....#",
            "#......#",
            "#......#",
            "#......#",
            "#....L.#",
            "#.....E#",
            "########");

    private static EngineGame game(String drawing) {
        Maze maze = new TextMazeAdapter(drawing).load();
        LevelStrategyFactory levels = new LevelStrategyFactory().register("CALM", 0, new RandomWalkStrategy());
        return new EngineGame("g1", "jana", maze, "CALM", 1L, levels, b -> b.gemProbability(0));
    }

    private static void walk(EngineGame g, Direction d, int times) {
        for (int i = 0; i < times; i++) {
            g.move(d);
        }
    }

    @Test
    void startsOnEntranceWithThreeLivesAndNoEvents() {
        EngineGame g = game(PLAIN);
        GameStateDto s = g.toDto();
        assertEquals("g1", s.gameId());
        assertEquals("IN_PROGRESS", s.status());
        assertEquals("CALM", s.level());
        assertEquals(3, s.hero().lives());
        assertEquals(1, s.hero().x());
        assertEquals(1, s.hero().y());
        assertEquals(0, s.turn());
        assertEquals(8, s.cells().size());
        assertEquals("ENTRANCE", s.cells().get(1).get(1));
        assertEquals("EXIT", s.cells().get(6).get(6));
        assertTrue(s.events().isEmpty());
        assertEquals("jana", g.player());
    }

    @Test
    void legalMoveAdvancesTurnAndReportsHeroMoved() {
        EngineGame g = game(PLAIN);
        g.move(Direction.DOWN);
        GameStateDto s = g.toDto();
        assertEquals(1, s.turn());
        assertEquals(2, s.hero().y());
        assertEquals("HeroMoved", s.events().get(0).type());
    }

    @Test
    void wallIsRejectedWithoutConsumingTurn() {
        EngineGame g = game(PLAIN);
        assertThrows(IllegalMoveException.class, () -> g.move(Direction.UP));
        assertThrows(IllegalMoveException.class, () -> g.move(Direction.LEFT));
        assertEquals(0, g.toDto().turn());
    }

    @Test
    void rejectedMoveKeepsThePreviousEvents() {
        EngineGame g = game(PLAIN);
        g.move(Direction.DOWN);
        assertThrows(IllegalMoveException.class, () -> g.move(Direction.LEFT));
        assertEquals("HeroMoved", g.toDto().events().get(0).type());
    }

    @Test
    void wellCostsALifeAndReturnsHeroToEntrance() {
        EngineGame g = game(WELL);
        g.move(Direction.RIGHT);
        GameStateDto s = g.toDto();
        assertEquals(2, s.hero().lives());
        assertEquals(1, s.hero().x());
        assertEquals(1, s.hero().y());
        assertTrue(s.events().stream().anyMatch(e -> e.type().equals("LifeLost")));
    }

    @Test
    void threeWellsLoseTheGameAndBlockFurtherMoves() {
        EngineGame g = game(WELL);
        walk(g, Direction.RIGHT, 3);
        GameStateDto s = g.toDto();
        assertEquals("LOST", s.status());
        assertEquals(0, s.hero().lives());
        assertTrue(s.events().stream().anyMatch(e -> e.type().equals("GameEnded")));
        assertThrows(GameFinishedException.class, () -> g.move(Direction.DOWN));
    }

    @Test
    void reachingTheExitWinsAndBlocksFurtherMoves() {
        EngineGame g = game(PLAIN);
        walk(g, Direction.RIGHT, 5);
        walk(g, Direction.DOWN, 5);
        GameStateDto s = g.toDto();
        assertEquals("WON", s.status());
        assertEquals(10, s.turn());
        assertTrue(s.events().stream().anyMatch(e -> e.type().equals("GameEnded")));
        assertThrows(GameFinishedException.class, () -> g.move(Direction.LEFT));
    }

    @Test
    void loopholeTeleportsToItsPartnerWithoutLosingLives() {
        EngineGame g = game(LOOPHOLES);
        g.move(Direction.RIGHT);
        GameStateDto s = g.toDto();
        assertEquals(3, s.hero().lives());
        assertEquals(5, s.hero().x());
        assertEquals(5, s.hero().y());
        assertTrue(s.events().stream().anyMatch(e -> e.type().equals("TeleportedThroughLoophole")));
    }

    @Test
    void hudMatchesStateAndBearingPointsAtTheExit() {
        EngineGame g = game(PLAIN);
        assertEquals(135.0, g.toHud().bearingDeg(), 1e-9);
        assertEquals(g.toDto().hud(), g.toHud());
        walk(g, Direction.RIGHT, 5);
        assertEquals(180.0, g.toHud().bearingDeg(), 1e-9);
    }

    @Test
    void resetRestoresTheInitialStateAndKeepsTheId() {
        EngineGame g = game(WELL);
        walk(g, Direction.RIGHT, 3);
        g.reset();
        GameStateDto s = g.toDto();
        assertEquals("g1", s.gameId());
        assertEquals("IN_PROGRESS", s.status());
        assertEquals(3, s.hero().lives());
        assertEquals(0, s.turn());
        assertTrue(s.events().isEmpty());
        g.move(Direction.DOWN);
        assertEquals(1, g.toDto().turn());
    }

    @Test
    void aGameWithoutSeedStillStartsAndRestartsOnTheSameLayout() {
        Maze maze = new TextMazeAdapter(PLAIN).load();
        EngineGame g = new EngineGame("g9", "x", maze, "EASY", null, LevelStrategyFactory.withDefaultLevels());
        List<?> before = g.toDto().enemies();
        g.reset();
        assertEquals(before, g.toDto().enemies());
    }

    @Test
    void scoreIsNullWhileTheGameIsInProgress() {
        EngineGame g = game(PLAIN);
        assertNull(g.toDto().score());
        g.move(Direction.DOWN);
        assertNull(g.toDto().score());
    }

    @Test
    void wonGameReportsTheFinalScore() {
        EngineGame g = game(PLAIN);
        walk(g, Direction.RIGHT, 5);
        walk(g, Direction.DOWN, 5);
        ScoreDto score = g.toDto().score();
        assertNotNull(score);
        assertEquals(0, score.gemsCollected());
        assertEquals(10, score.turnsTaken());
        assertEquals(3, score.livesRemaining());
        assertTrue(score.elapsedSeconds() >= 0);
    }

    @Test
    void lostGameReportsZeroLivesInTheScore() {
        EngineGame g = game(WELL);
        walk(g, Direction.RIGHT, 3);
        ScoreDto score = g.toDto().score();
        assertNotNull(score);
        assertEquals(0, score.livesRemaining());
        assertEquals(3, score.turnsTaken());
    }

    @Test
    void restartClearsTheScore() {
        EngineGame g = game(WELL);
        walk(g, Direction.RIGHT, 3);
        g.reset();
        assertNull(g.toDto().score());
    }
}
