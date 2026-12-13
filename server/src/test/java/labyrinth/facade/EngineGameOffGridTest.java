package labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import labyrinth.domain.model.Direction;
import labyrinth.domain.model.TestMazes;
import labyrinth.domain.strategy.LevelStrategyFactory;
import org.junit.jupiter.api.Test;

class EngineGameOffGridTest {

    @Test
    void movingOffTheGridIsRejectedAndMovingInsideIsAllowed() {
        var maze = TestMazes.of(
                "S.......",
                "........",
                "........",
                "........",
                "........",
                "........",
                "........",
                ".......E");
        EngineGame game = new EngineGame("g-off", "tester", maze, "EASY", 1L,
                LevelStrategyFactory.withDefaultLevels(),
                b -> b.gemProbability(0).enemyCount(0));
        IllegalMoveException ex = assertThrows(IllegalMoveException.class,
                () -> game.move(Direction.UP));
        assertTrue(ex.getMessage().contains("leaves the maze"));
        assertDoesNotThrow(() -> game.move(Direction.RIGHT));
    }
}
