package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.engine.EnemyMover;
import com.alexu.cse223.labyrinth.domain.engine.GameSession;
import com.alexu.cse223.labyrinth.domain.engine.RandomSource;
import com.alexu.cse223.labyrinth.domain.engine.TestClock;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameState;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Higher-level test: a seeded game with moving enemies and spawning gems is played twice
 * and must be identical, step by step. Builder, validator, spawner, engine, session and
 * the random source all work together.
 */
class GameSessionFlowTest {

    private static final Maze MAZE = TestMazes.of(
            "############",
            "#S.........#",
            "#.#.##.###.#",
            "#.#..#...#.#",
            "#...W..#.#.#",
            "###.##.#.#.#",
            "#...L..#...#",
            "#.######.#.#",
            "#L.........#",
            "#.########.#",
            "#.........E#",
            "############");

    /** Every enemy takes one random step onto a free floor cell, using the game's random numbers. */
    private static final EnemyMover RANDOM_WALK = (GameState state, RandomSource random) -> {
        for (Enemy enemy : state.getEnemies()) {
            List<Position> options = new ArrayList<>();
            for (Position p : state.getMaze().neighbours(enemy.getPosition())) {
                boolean taken = state.getEnemies().stream().anyMatch(e -> e.getPosition().equals(p));
                if (state.getMaze().typeAt(p) == CellType.FLOOR && !taken) {
                    options.add(p);
                }
            }
            if (!options.isEmpty()) {
                enemy.moveTo(options.get(random.nextInt(options.size())));
            }
        }
    };

    private static final Direction[] ROUTE = {
            Direction.RIGHT, Direction.RIGHT, Direction.DOWN, Direction.LEFT, Direction.DOWN,
            Direction.DOWN, Direction.RIGHT, Direction.UP, Direction.UP, Direction.LEFT,
            Direction.LEFT, Direction.DOWN, Direction.DOWN, Direction.DOWN, Direction.RIGHT,
            Direction.RIGHT, Direction.RIGHT, Direction.UP, Direction.LEFT, Direction.LEFT};

    private GameSessionBuilder builder(long seed) {
        return new GameSessionBuilder().maze(MAZE).seed(seed).enemyCount(3).gemProbability(0.5)
                .maxGems(3).enemyMover(RANDOM_WALK).clock(new TestClock());
    }

    // Writes down everything that matters about the game right now.
    private String snapshot(GameSession session) {
        GameState s = session.getState();
        StringBuilder text = new StringBuilder();
        text.append(s.getHero().getPosition()).append(' ').append(s.getHero().getLives())
                .append(' ').append(s.getStatus()).append(' ').append(s.getTurn())
                .append(' ').append(session.score()).append(' ').append(s.getGems());
        for (Enemy e : s.getEnemies()) {
            text.append(' ').append(e.getPosition());
        }
        return text.toString();
    }

    private List<String> play(GameSession session) {
        List<String> history = new ArrayList<>();
        for (Direction d : ROUTE) {
            session.move(d);
            history.add(snapshot(session));
        }
        return history;
    }

    @Test
    void theSameSeedReplaysTheSameGameStepByStep() {
        List<String> first = play(builder(2026).build());
        List<String> second = play(builder(2026).build());
        assertEquals(first, second);
    }

    @Test
    void aRestartFromTheSameBuilderReplaysTheSameGame() {
        GameSessionBuilder builder = builder(11);
        List<String> first = play(builder.build());
        List<String> afterRestart = play(builder.build());
        assertEquals(first, afterRestart);
    }

    @Test
    void aDifferentSeedGivesADifferentGame() {
        assertNotEquals(play(builder(1).build()), play(builder(2).build()));
    }

    @Test
    void gemsAppearAndTheRulesHoldThroughoutTheGame() {
        GameSession session = builder(2026).build();
        for (Direction d : ROUTE) {
            session.move(d);
            GameState s = session.getState();
            assertTrue(s.getGems().size() <= 3);
            assertTrue(s.getHero().getLives() >= 0 && s.getHero().getLives() <= 5);
            for (var gem : s.getGems()) {
                assertEquals(CellType.FLOOR, MAZE.typeAt(gem.position()));
            }
            List<Position> enemyCells = s.getEnemies().stream().map(Enemy::getPosition).toList();
            assertEquals(enemyCells.size(), enemyCells.stream().distinct().count());
        }
    }
}
