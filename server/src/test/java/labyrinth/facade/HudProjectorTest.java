package labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Random;
import labyrinth.api.dto.HudDto;
import labyrinth.domain.adapter.TextMazeAdapter;
import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.events.GameEvent;
import labyrinth.domain.events.SimpleEventPublisher;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.strategy.LevelStrategyFactory;
import org.junit.jupiter.api.Test;

class HudProjectorTest {

    private static final String DRAWING = String.join("\n",
            "########",
            "#S.....#",
            "#......#",
            "#......#",
            "#......#",
            "#......#",
            "#.....E#",
            "########");

    private static Maze maze() {
        return new TextMazeAdapter(DRAWING).load();
    }

    private static HudProjector projector() {
        return new HudProjector(maze(), "EASY", new Position(1, 1), 3);
    }

    @Test
    void startsWithTheValuesOfANewGame() {
        HudDto h = projector().hud();
        assertEquals(3, h.lives());
        assertEquals(1, h.x());
        assertEquals(1, h.y());
        assertEquals(0, h.turn());
        assertEquals(0, h.gems());
        assertEquals("EASY", h.level());
        assertEquals(135.0, h.bearingDeg(), 1e-9);
    }

    @Test
    void heroMovedChangesPositionTurnAndBearing() {
        HudProjector p = projector();
        p.onEvent(new GameEvent.HeroMoved(1, new Position(6, 1)));
        HudDto h = p.hud();
        assertEquals(6, h.x());
        assertEquals(1, h.y());
        assertEquals(1, h.turn());
        assertEquals(180.0, h.bearingDeg(), 1e-9);
    }

    @Test
    void lifeLostSetsTheLives() {
        HudProjector p = projector();
        p.onEvent(new GameEvent.LifeLost(4, GameEvent.LifeLossCause.WELL, 2));
        assertEquals(2, p.hud().lives());
        assertEquals(4, p.hud().turn());
    }

    @Test
    void gemCollectedSetsGemsAndLives() {
        HudProjector p = projector();
        p.onEvent(new GameEvent.GemCollected(2, 1, 4));
        assertEquals(1, p.hud().gems());
        assertEquals(4, p.hud().lives());
    }

    @Test
    void teleportMovesThePosition() {
        HudProjector p = projector();
        p.onEvent(new GameEvent.TeleportedThroughLoophole(3, new Position(5, 5)));
        assertEquals(5, p.hud().x());
        assertEquals(5, p.hud().y());
    }

    @Test
    void otherEventsOnlyMoveTheTurn() {
        HudProjector p = projector();
        HudDto before = p.hud();
        p.onEvent(new GameEvent.GemSpawned(7, new Position(2, 2)));
        p.onEvent(new GameEvent.EnemyMoved(7, java.util.List.of(new Position(3, 3))));
        p.onEvent(new GameEvent.GameEnded(7, GameStatus.WON));
        HudDto after = p.hud();
        assertEquals(7, after.turn());
        assertEquals(before.lives(), after.lives());
        assertEquals(before.x(), after.x());
        assertEquals(before.gems(), after.gems());
    }

    @Test
    void bearingIsZeroWhenThereIsNoExit() {
        Maze noExit = new TextMazeAdapter(DRAWING.replace('E', '.')).load();
        assertEquals(0.0, new HudProjector(noExit, "EASY", new Position(1, 1), 3).hud().bearingDeg());
    }

    @Test
    void eventFedHudAlwaysMatchesTheRealGame() {
        LevelStrategyFactory levels = LevelStrategyFactory.withDefaultLevels();
        int checked = 0;
        for (String level : levels.levelIds()) {
            for (long seed = 1; seed <= 25; seed++) {
                SimpleEventPublisher publisher = new SimpleEventPublisher();
                GameSession session = levels.configure(new GameSessionBuilder().maze(maze()).seed(seed), level)
                        .gemProbability(0.3).maxGems(3).eventPublisher(publisher).build();
                GameState state = session.getState();
                HudProjector hud = new HudProjector(maze(), level,
                        state.getHero().getPosition(), state.getHero().getLives());
                publisher.subscribe(hud);
                Random moves = new Random(seed);
                Direction[] all = Direction.values();
                for (int i = 0; i < 400 && state.getStatus() == GameStatus.IN_PROGRESS; i++) {
                    session.move(all[moves.nextInt(all.length)]);
                    HudDto h = hud.hud();
                    assertEquals(state.getHero().getLives(), h.lives());
                    assertEquals(state.getHero().getPosition().x(), h.x());
                    assertEquals(state.getHero().getPosition().y(), h.y());
                    assertEquals(state.getTurn(), h.turn());
                    assertEquals(state.getGemsCollected(), h.gems());
                    checked++;
                }
            }
        }
        assertTrue(checked > 300, "the game should run for many turns, ran " + checked);
    }
}
