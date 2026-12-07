package labyrinth.domain.strategy;

import labyrinth.domain.adapter.JsonMazeAdapter;
import labyrinth.domain.adapter.MazeFiles;
import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.events.EventLogListener;
import labyrinth.domain.events.SimpleEventPublisher;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Whole games with the real maze file, the real engine, the level strategies and the events. */
class EnemyStrategyFlowTest {

    private final LevelStrategyFactory factory = LevelStrategyFactory.withDefaultLevels();
    private final Maze maze = new JsonMazeAdapter(MazeFiles.read("hall.json")).load();

    private GameSession newSession(String level, long seed, SimpleEventPublisher publisher) {
        GameSessionBuilder builder = new GameSessionBuilder().maze(maze).seed(seed).gemProbability(0.3);
        if (publisher != null) {
            builder.eventPublisher(publisher);
        }
        return factory.configure(builder, level).build();
    }

    @Test
    void enemiesOfEveryLevelKeepTheRulesInManyGames() {
        for (String level : factory.levelIds()) {
            for (long seed = 1; seed <= 25; seed++) {
                GameSession session = newSession(level, seed, null);
                Random moves = new Random(seed); // a test may use java.util.Random, the game may not
                for (int i = 0; i < 150 && !session.getState().getStatus().isFinished(); i++) {
                    session.move(Direction.values()[moves.nextInt(4)]);
                    assertEnemiesObeyTheRules(session.getState());
                }
            }
        }
    }

    @Test
    void theSameSeedAndTheSameMovesGiveTheSameGameAndTheSameEvents() {
        for (String level : factory.levelIds()) {
            assertEquals(play(level, 42), play(level, 42));
        }
    }

    @Test
    void aDifferentSeedGivesADifferentGame() {
        assertFalse(play("HARD", 1).equals(play("HARD", 2)));
    }

    @Test
    void theHardEnemyReallyCatchesAHeroWhoStandsStill() {
        // The hero bumps into a wall every turn (no turn is used), so she never moves. Use legal
        // back-and-forth moves instead and check that the hard enemies end up costing lives.
        boolean someoneCaught = false;
        for (long seed = 1; seed <= 25 && !someoneCaught; seed++) {
            GameSession session = newSession("HARD", seed, null);
            for (int i = 0; i < 200 && !session.getState().getStatus().isFinished(); i++) {
                session.move(i % 2 == 0 ? Direction.RIGHT : Direction.LEFT);
            }
            someoneCaught = session.getState().getHero().getLives() < 3;
        }
        assertTrue(someoneCaught);
    }

    private List<Object> play(String level, long seed) {
        SimpleEventPublisher publisher = new SimpleEventPublisher();
        EventLogListener log = new EventLogListener();
        publisher.subscribe(log);
        GameSession session = newSession(level, seed, publisher);
        Random moves = new Random(seed * 31);
        List<Object> snapshots = new ArrayList<>();
        for (int i = 0; i < 120; i++) {
            Object result = session.move(Direction.values()[moves.nextInt(4)]);
            List<Position> enemies = new ArrayList<>();
            for (Enemy enemy : session.getState().getEnemies()) {
                enemies.add(enemy.getPosition());
            }
            snapshots.add(List.of(result, enemies, log.drain()));
        }
        return snapshots;
    }

    private void assertEnemiesObeyTheRules(GameState state) {
        Set<Position> seen = new HashSet<>();
        for (Enemy enemy : state.getEnemies()) {
            Position p = enemy.getPosition();
            assertTrue(state.getMaze().inBounds(p), "enemy outside the maze at " + p);
            assertTrue(state.getMaze().typeAt(p).isEnemyPassable(), "enemy on " + state.getMaze().typeAt(p) + " at " + p);
            assertTrue(seen.add(p), "two enemies share " + p);
        }
    }
}
