package labyrinth.domain.strategy;

import labyrinth.domain.engine.ScriptedRandom;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ShortestPathChaseStrategyTest {

    private final ShortestPathChaseStrategy strategy = new ShortestPathChaseStrategy(4);

    // The hero is two cells away but a wall is between: the shortest way goes down and around.
    private final Maze detour = TestMazes.of("#####",
                                             "#.#.#",
                                             "#...#",
                                             "#####");

    @Test
    void takesTheFirstStepOfTheRealShortestPath() {
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero hero = new Hero(new Position(3, 1));
        // the greedy enemy would stay here, the shortest path goes DOWN first
        assertEquals(new Position(1, 2), strategy.next(enemy, hero, detour, List.of(), new ScriptedRandom()));
    }

    @Test
    void stepsOntoTheHeroWhenAdjacent() {
        Enemy enemy = new Enemy(new Position(1, 2));
        Hero hero = new Hero(new Position(2, 2));
        assertEquals(new Position(2, 2), strategy.next(enemy, hero, detour, List.of(), new ScriptedRandom()));
    }

    @Test
    void walksAroundABlockedCell() {
        Maze loop = TestMazes.of("#####",
                                 "#...#",
                                 "#.#.#",
                                 "#...#",
                                 "#####");
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero hero = new Hero(new Position(3, 3));
        // both ways around are as short (4 steps); blocking the right way leaves only DOWN
        List<Position> blocked = List.of(new Position(2, 1));
        assertEquals(new Position(1, 2), strategy.next(enemy, hero, loop, blocked, new ScriptedRandom()));
    }

    @Test
    void wandersWhenThereIsNoPath() {
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero hero = new Hero(new Position(3, 1));
        List<Position> blocked = List.of(new Position(2, 2)); // closes the only way around
        // the enemy still has a legal step (DOWN), chosen by the random source
        assertEquals(new Position(1, 2), strategy.next(enemy, hero, detour, blocked, new ScriptedRandom().ints(0)));
    }

    @Test
    void wandersWhileTheHeroStandsOnALoophole() {
        Maze maze = TestMazes.of("#####",
                                 "#..L#",
                                 "#####");
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero hero = new Hero(new Position(3, 1)); // enemies cannot enter a loophole, so no path
        assertEquals(new Position(2, 1), strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom().ints(0)));
    }

    @Test
    void wandersOutsideTheRadius() {
        Maze maze = TestMazes.open(12, 12);
        Enemy enemy = new Enemy(new Position(2, 2));
        Hero hero = new Hero(new Position(9, 9));
        assertEquals(new Position(2, 1), strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom().ints(0)));
    }

    @Test
    void sameSituationGivesTheSameStep() {
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero hero = new Hero(new Position(3, 3));
        Maze maze = TestMazes.open(8, 8);
        Position first = strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom());
        Position second = strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom());
        assertEquals(first, second);
    }

    @Test
    void rejectsANegativeRadius() {
        assertThrows(IllegalArgumentException.class, () -> new ShortestPathChaseStrategy(-1));
    }

    @Test
    void defaultHardStrategyHuntsTheHeroAcrossTheWholeMaze() {
        // Spec 2.3: Hard "hunts you through the maze", so distance must not stop the chase.
        Maze corridor = TestMazes.of("##############",
                                     "#............#",
                                     "##############");
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero hero = new Hero(new Position(12, 1)); // 11 cells away, far beyond Medium's radius
        // ScriptedRandom with no values would throw if the strategy fell back to wandering
        assertEquals(new Position(2, 1), new ShortestPathChaseStrategy()
                .next(enemy, hero, corridor, List.of(), new ScriptedRandom()));
    }
}
