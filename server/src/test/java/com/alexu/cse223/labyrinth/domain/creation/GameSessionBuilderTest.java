package com.alexu.cse223.labyrinth.domain.creation;

import com.alexu.cse223.labyrinth.domain.engine.GameSession;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.InvalidMazeException;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GameSessionBuilderTest {

    private static final Maze MAZE = TestMazes.open(12, 12);

    private List<Position> enemyPositions(GameSession session) {
        return session.getState().getEnemies().stream().map(Enemy::getPosition).toList();
    }

    @Test
    void onlyTheMazeIsRequiredAndTheDefaultsAreSensible() {
        GameSession session = new GameSessionBuilder().maze(MAZE).build();
        assertEquals(GameStatus.IN_PROGRESS, session.getState().getStatus());
        assertEquals(0, session.getState().getTurn());
        assertEquals(3, session.getState().getHero().getLives());
        assertEquals(new Position(1, 1), session.getState().getHero().getPosition());
        assertEquals(GameSessionBuilder.DEFAULT_ENEMY_COUNT, session.getState().getEnemies().size());
        assertEquals("EASY", session.getLevel());
        assertTrue(session.getState().getGems().isEmpty());
    }

    @Test
    void settingsAreUsed() {
        GameSession session = new GameSessionBuilder().maze(MAZE).seed(77).enemyCount(4)
                .level("HARD").build();
        assertEquals(77L, session.getSeed());
        assertEquals(4, session.getState().getEnemies().size());
        assertEquals("HARD", session.getLevel());
    }

    @Test
    void withoutASeedTheSessionStillRemembersTheOneItUsed() {
        // the remembered seed lets a replay be built later
        GameSession a = new GameSessionBuilder().maze(MAZE).enemyCount(5).build();
        GameSession replay = new GameSessionBuilder().maze(MAZE).enemyCount(5).seed(a.getSeed()).build();
        assertEquals(enemyPositions(a), enemyPositions(replay));
    }

    @Test
    void sameSeedPlacesTheEnemiesInTheSameCells() {
        GameSession a = new GameSessionBuilder().maze(MAZE).seed(5).enemyCount(5).build();
        GameSession b = new GameSessionBuilder().maze(MAZE).seed(5).enemyCount(5).build();
        assertEquals(enemyPositions(a), enemyPositions(b));
    }

    @Test
    void differentSeedsPlaceTheEnemiesDifferently() {
        GameSession a = new GameSessionBuilder().maze(MAZE).seed(1).enemyCount(5).build();
        GameSession b = new GameSessionBuilder().maze(MAZE).seed(2).enemyCount(5).build();
        assertNotEquals(enemyPositions(a), enemyPositions(b));
    }

    @Test
    void buildingAgainWithTheSameBuilderGivesAFreshIdenticalGame() {
        GameSessionBuilder builder = new GameSessionBuilder().maze(MAZE).seed(9).enemyCount(3);
        GameSession first = builder.build();
        first.move(Direction.RIGHT);
        GameSession restarted = builder.build();
        assertEquals(0, restarted.getState().getTurn());
        assertEquals(enemyPositions(builder.build()), enemyPositions(restarted));
    }

    @Test
    void enemiesStartOnDistinctFloorCellsAwayFromTheEntrance() {
        GameSession session = new GameSessionBuilder().maze(MAZE).seed(3).enemyCount(20).build();
        Set<Position> seen = new HashSet<>();
        for (Enemy enemy : session.getState().getEnemies()) {
            Position p = enemy.getPosition();
            assertEquals(CellType.FLOOR, MAZE.typeAt(p));
            assertTrue(p.manhattanDistanceTo(new Position(1, 1)) >= GameSessionBuilder.MIN_ENEMY_DISTANCE);
            assertTrue(seen.add(p), "two enemies on " + p);
        }
    }

    @Test
    void zeroEnemiesIsAllowed() {
        GameSession session = new GameSessionBuilder().maze(MAZE).enemyCount(0).build();
        assertTrue(session.getState().getEnemies().isEmpty());
    }

    @Test
    void tooManyEnemiesForTheMazeIsRejected() {
        GameSessionBuilder builder = new GameSessionBuilder().maze(MAZE).enemyCount(10_000);
        assertThrows(IllegalArgumentException.class, builder::build);
    }

    @Test
    void aBrokenMazeNeverBecomesAGame() {
        Maze noExit = TestMazes.of("########", "#S.....#", "########", "########",
                "########", "########", "########", "########");
        GameSessionBuilder builder = new GameSessionBuilder().maze(noExit);
        assertThrows(InvalidMazeException.class, builder::build);
    }

    @Test
    void buildWithoutAMazeSaysWhatIsMissing() {
        assertThrows(IllegalStateException.class, () -> new GameSessionBuilder().build());
    }

    @Test
    void badSettingsAreRejectedAtOnce() {
        GameSessionBuilder b = new GameSessionBuilder();
        assertThrows(IllegalArgumentException.class, () -> b.gemProbability(1.5));
        assertThrows(IllegalArgumentException.class, () -> b.gemProbability(-0.5));
        assertThrows(IllegalArgumentException.class, () -> b.maxGems(-1));
        assertThrows(IllegalArgumentException.class, () -> b.enemyCount(-1));
        assertThrows(NullPointerException.class, () -> b.maze(null));
        assertThrows(NullPointerException.class, () -> b.level(null));
        assertThrows(NullPointerException.class, () -> b.clock(null));
        assertThrows(NullPointerException.class, () -> b.enemyMover(null));
    }

    @Test
    void anyLevelIdIsAcceptedSoANewLevelNeedsNoChangeHere() {
        GameSession session = new GameSessionBuilder().maze(MAZE).level("NIGHTMARE").build();
        assertEquals("NIGHTMARE", session.getLevel());
    }
}
