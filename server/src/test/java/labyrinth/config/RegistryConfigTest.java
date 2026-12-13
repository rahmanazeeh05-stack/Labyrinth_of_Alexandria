package labyrinth.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Set;
import labyrinth.domain.strategy.GreedyChaseStrategy;
import labyrinth.domain.strategy.LevelStrategyFactory;
import labyrinth.domain.strategy.RandomWalkStrategy;
import labyrinth.domain.strategy.ShortestPathChaseStrategy;
import labyrinth.facade.GameRegistry;
import org.junit.jupiter.api.Test;

class RegistryConfigTest {

    @Test
    void gameRegistryBeanIsTheControlledSingleton() {
        RegistryConfig config = new RegistryConfig();
        assertSame(GameRegistry.getInstance(), config.gameRegistry());
        assertSame(config.gameRegistry(), config.gameRegistry());
    }

    @Test
    void levelStrategyFactoryBeanRegistersTheThreeLevels() {
        LevelStrategyFactory factory = new RegistryConfig().levelStrategyFactory();
        assertEquals(Set.of("EASY", "MEDIUM", "HARD"), factory.levelIds());
        assertEquals(2, factory.level("EASY").enemyCount());
        assertEquals(3, factory.level("MEDIUM").enemyCount());
        assertEquals(4, factory.level("HARD").enemyCount());
        assertInstanceOf(RandomWalkStrategy.class, factory.level("EASY").strategy());
        assertInstanceOf(GreedyChaseStrategy.class, factory.level("MEDIUM").strategy());
        assertInstanceOf(ShortestPathChaseStrategy.class, factory.level("HARD").strategy());
        assertTrue(factory.level("EASY").id().equals("EASY"));
    }
}
