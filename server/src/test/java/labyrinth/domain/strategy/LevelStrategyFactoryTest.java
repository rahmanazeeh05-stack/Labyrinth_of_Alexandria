package labyrinth.domain.strategy;

import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LevelStrategyFactoryTest {

    private final LevelStrategyFactory factory = LevelStrategyFactory.withDefaultLevels();

    @Test
    void theThreeDefaultLevelsHaveTheAgreedEnemiesAndStrategies() {
        assertEquals(2, factory.level("EASY").enemyCount());
        assertEquals(3, factory.level("MEDIUM").enemyCount());
        assertEquals(4, factory.level("HARD").enemyCount());
        assertTrue(factory.level("EASY").strategy() instanceof RandomWalkStrategy);
        assertTrue(factory.level("MEDIUM").strategy() instanceof GreedyChaseStrategy);
        assertTrue(factory.level("HARD").strategy() instanceof ShortestPathChaseStrategy);
    }

    @Test
    void levelNamesIgnoreCaseAndSpaces() {
        assertEquals("HARD", factory.level(" hard ").id());
    }

    @Test
    void anUnknownLevelNamesTheKnownOnes() {
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class, () -> factory.level("INSANE"));
        assertTrue(e.getMessage().contains("INSANE"));
        assertTrue(e.getMessage().contains("EASY"));
    }

    @Test
    void aFourthLevelIsOneStrategyAndOneRegistration() {
        // the strategy and the registration are written here, no production class is edited
        EnemyMovementStrategy stayHome = (enemy, hero, maze, blocked, random) -> enemy.getPosition();
        factory.register("NIGHTMARE", 5, stayHome);

        GameSession session = factory.configure(new GameSessionBuilder().maze(TestMazes.open(12, 12)).seed(1), "nightmare")
                .build();

        assertEquals("NIGHTMARE", session.getLevel());
        assertEquals(5, session.getState().getEnemies().size());
        assertEquals(4, factory.levelIds().size());
    }

    @Test
    void configureSetsTheLevelTheEnemyCountAndTheMovement() {
        GameSession session = factory.configure(new GameSessionBuilder().maze(TestMazes.open(12, 12)).seed(7), "HARD").build();
        assertEquals("HARD", session.getLevel());
        assertEquals(4, session.getState().getEnemies().size());
        // the enemies really move: play a few turns and at least one enemy has left its start cell
        List<Position> start = session.getState().getEnemies().stream().map(e -> e.getPosition()).toList();
        session.move(Direction.RIGHT);
        session.move(Direction.LEFT);
        List<Position> later = session.getState().getEnemies().stream().map(e -> e.getPosition()).toList();
        assertNotEquals(start, later);
    }

    @Test
    void aLevelCannotBeRegisteredTwice() {
        assertThrows(IllegalArgumentException.class, () -> factory.register("easy", 1, new RandomWalkStrategy()));
    }

    @Test
    void rejectsABlankIdANegativeCountAndNulls() {
        assertThrows(IllegalArgumentException.class, () -> factory.register("  ", 1, new RandomWalkStrategy()));
        assertThrows(IllegalArgumentException.class, () -> factory.register("X", -1, new RandomWalkStrategy()));
        assertThrows(NullPointerException.class, () -> factory.register("X", 1, null));
        assertThrows(NullPointerException.class, () -> factory.register(null, 1, new RandomWalkStrategy()));
    }
}
