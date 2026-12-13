package labyrinth.domain.creation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import labyrinth.domain.engine.ScriptedRandom;
import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

class EnemyPlacementRelocateFallbackTest {

    @Test
    void fallsBackToOrdinaryFloorCellsWhenTheDistantPoolIsTooSmall() {
        Maze maze = TestMazes.of(
                "#####",
                "#S..#",
                "#...#",
                "#...#",
                "#####");
        // Four enemies but only a handful of cells at least three steps away.
        List<Enemy> enemies = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            enemies.add(new Enemy(new Position(2, 1)));
        }
        GameState state = new GameState(maze, new Hero(maze.entrance().get()), enemies, List.of());
        EnemyPlacement.relocateAll(state, new ScriptedRandom().ints(0, 0, 0, 0));
        var seen = new HashSet<Position>();
        for (Enemy enemy : state.getEnemies()) {
            assertEquals(CellType.FLOOR, maze.typeAt(enemy.getPosition()));
            assertNotEquals(maze.entrance().get(), enemy.getPosition());
            assertTrue(seen.add(enemy.getPosition()), "enemies must land on distinct cells");
        }
    }

    @Test
    void leavesEnemiesInPlaceWhenThereIsNowhereToPutThem() {
        Maze maze = TestMazes.of(
                "###",
                "#SE",
                "###");
        Enemy enemy = new Enemy(new Position(1, 1));
        GameState state = new GameState(maze, new Hero(maze.entrance().get()), List.of(enemy), List.of());
        EnemyPlacement.relocateAll(state, new ScriptedRandom().ints(0));
        assertEquals(new Position(1, 1), enemy.getPosition());
    }

    @Test
    void aMazewithoutEntranceIsRejectedWhenTheFallbackIsNeeded() {
        Maze maze = TestMazes.of(
                "...",
                "...",
                "..E");
        List<Enemy> enemies = new ArrayList<>();
        for (int i = 0; i < 9; i++) {
            enemies.add(new Enemy(new Position(0, 0)));
        }
        GameState state = new GameState(maze, new Hero(new Position(0, 0)), enemies, List.of());
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> EnemyPlacement.relocateAll(state, new ScriptedRandom().ints(0)));
        assertTrue(ex.getMessage().contains("no entrance"));
    }
}
