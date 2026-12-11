package labyrinth.domain.strategy;

import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.engine.TurnResult;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.repository.ClasspathMazeRepository;
import labyrinth.repository.MazeEntry;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Long seeded games on every shipped maze and every level. After each turn the guardians must
 * stand on cells they may legally occupy and never share a cell, and the same seed must replay
 * identically. The hero is driven by a java.util.Random with a fixed seed, so the test is
 * deterministic.
 */
class GuardianInvariantsTest {

    private static final int TURNS = 300;
    private static final long[] SEEDS = {1L, 7L, 42L};

    private final List<MazeEntry> catalogue = new ClasspathMazeRepository().all();
    private final LevelStrategyFactory levels = LevelStrategyFactory.withDefaultLevels();

    @Test
    void guardiansOnlyStandOnLegalCellsAndNeverShareOne() {
        for (MazeEntry entry : catalogue) {
            for (String level : levels.levelIds()) {
                for (long seed : SEEDS) {
                    play(entry.maze(), level, seed, true);
                }
            }
        }
    }

    @Test
    void theSameSeedReplaysIdentically() {
        for (MazeEntry entry : catalogue) {
            for (String level : levels.levelIds()) {
                assertEquals(play(entry.maze(), level, 99L, false), play(entry.maze(), level, 99L, false),
                        entry.id() + " " + level);
            }
        }
    }

    @Test
    void everyLevelPlacesItsConfiguredNumberOfGuardiansAwayFromTheEntrance() {
        for (MazeEntry entry : catalogue) {
            for (String id : levels.levelIds()) {
                GameSession session = session(entry.maze(), id, 5L);
                List<Enemy> enemies = session.getState().getEnemies();
                assertEquals(levels.level(id).enemyCount(), enemies.size(), entry.id() + " " + id);
                Position entrance = entry.maze().entrance().orElseThrow();
                for (Enemy enemy : enemies) {
                    assertTrue(enemy.getPosition().manhattanDistanceTo(entrance) >= GameSessionBuilder.MIN_ENEMY_DISTANCE);
                }
            }
        }
    }

    // Plays TURNS random moves and returns a trace of every position, for the replay comparison.
    private List<String> play(Maze maze, String level, long seed, boolean checkInvariants) {
        GameSession session = session(maze, level, seed);
        Random hero = new Random(seed);
        List<String> trace = new ArrayList<>();
        for (int i = 0; i < TURNS && !session.getState().getStatus().isFinished(); i++) {
            Direction direction = Direction.values()[hero.nextInt(Direction.values().length)];
            TurnResult result = session.move(direction);
            GameState state = session.getState();
            if (checkInvariants && result.wasPlayed()) {
                assertGuardiansAreLegal(state, maze);
            }
            trace.add(state.getHero().getPosition() + "|" + state.getHero().getLives() + "|"
                    + state.getEnemies().stream().map(e -> e.getPosition().toString()).toList());
        }
        return trace;
    }

    private GameSession session(Maze maze, String level, long seed) {
        return levels.configure(new GameSessionBuilder().maze(maze).seed(seed), level).build();
    }

    private static void assertGuardiansAreLegal(GameState state, Maze maze) {
        Set<Position> taken = new HashSet<>();
        for (Enemy enemy : state.getEnemies()) {
            Position p = enemy.getPosition();
            assertTrue(maze.inBounds(p), "inside the maze " + p);
            assertTrue(maze.typeAt(p).isEnemyPassable(), "not on a wall, well or loophole: " + p);
            assertTrue(taken.add(p), "two guardians on " + p);
        }
    }
}
