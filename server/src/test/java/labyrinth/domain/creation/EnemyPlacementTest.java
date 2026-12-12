package labyrinth.domain.creation;

import labyrinth.domain.engine.ScriptedRandom;
import labyrinth.domain.engine.SeededRandom;
import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class EnemyPlacementTest {

    @Test
    void distantFloorCellsAreAtLeastThreeStepsFromTheEntrance() {
        Maze maze = TestMazes.open(10, 10);
        Position entrance = maze.entrance().get();
        List<Position> cells = EnemyPlacement.distantFloorCells(maze);
        assertTrue(cells.size() > 4);
        for (Position p : cells) {
            assertEquals(CellType.FLOOR, maze.typeAt(p));
            assertTrue(p.manhattanDistanceTo(entrance) >= EnemyPlacement.MIN_DISTANCE_FROM_ENTRANCE);
        }
    }

    @Test
    void relocateAllPutsEnemiesOnDistinctDistantCellsChosenByTheRandomSource() {
        Maze maze = TestMazes.open(10, 10);
        List<Position> pool = EnemyPlacement.distantFloorCells(maze);
        GameState state = new GameState(maze, new Hero(maze.entrance().get()),
                List.of(new Enemy(new Position(2, 1)), new Enemy(new Position(1, 2))), List.of());
        EnemyPlacement.relocateAll(state, new ScriptedRandom().ints(0, 0));
        assertEquals(pool.get(0), state.getEnemies().get(0).getPosition());
        assertEquals(pool.get(1), state.getEnemies().get(1).getPosition());
    }

    @Test
    void theSameSeedRelocatesToTheSameCells() {
        Maze maze = TestMazes.open(10, 10);
        GameState a = occupied(maze);
        GameState b = occupied(maze);
        EnemyPlacement.relocateAll(a, new SeededRandom(11));
        EnemyPlacement.relocateAll(b, new SeededRandom(11));
        assertEquals(a.getEnemies().get(0).getPosition(), b.getEnemies().get(0).getPosition());
        assertEquals(a.getEnemies().get(1).getPosition(), b.getEnemies().get(1).getPosition());
        Set<Position> seen = new HashSet<>();
        for (Enemy enemy : a.getEnemies()) {
            assertTrue(seen.add(enemy.getPosition()));
            assertTrue(enemy.getPosition().manhattanDistanceTo(maze.entrance().get())
                    >= EnemyPlacement.MIN_DISTANCE_FROM_ENTRANCE);
        }
    }

    private GameState occupied(Maze maze) {
        return new GameState(maze, new Hero(maze.entrance().get()),
                List.of(new Enemy(new Position(2, 1)), new Enemy(new Position(1, 2))), List.of());
    }
}
