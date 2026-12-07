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

class RandomWalkStrategyTest {

    private final RandomWalkStrategy strategy = new RandomWalkStrategy();
    private final Hero hero = new Hero(new Position(1, 1));

    @Test
    void takesTheNeighbourChosenByTheRandomSource() {
        Maze maze = TestMazes.open(8, 8);
        Enemy enemy = new Enemy(new Position(3, 3));
        // order of neighbours: UP, DOWN, LEFT, RIGHT
        assertEquals(new Position(3, 2), strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom().ints(0)));
        assertEquals(new Position(3, 4), strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom().ints(1)));
        assertEquals(new Position(2, 3), strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom().ints(2)));
        assertEquals(new Position(4, 3), strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom().ints(3)));
    }

    @Test
    void neverChoosesWallWellOrLoophole() {
        Maze maze = TestMazes.of("#W##",
                                 "#..#",
                                 "#L##");
        Enemy enemy = new Enemy(new Position(1, 1)); // up is a well, down a loophole, left a wall
        Position next = strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom().ints(0));
        assertEquals(new Position(2, 1), next);
    }

    @Test
    void doesNotEnterABlockedCell() {
        Maze maze = TestMazes.of("#W##",
                                 "#..#",
                                 "#L##");
        Enemy enemy = new Enemy(new Position(1, 1));
        List<Position> blocked = List.of(new Position(2, 1)); // the only free neighbour is taken
        // an empty ScriptedRandom would throw if the strategy asked it for a number
        Position next = strategy.next(enemy, hero, maze, blocked, new ScriptedRandom());
        assertEquals(new Position(1, 1), next);
    }

    @Test
    void mayStepOntoTheHero() {
        Maze maze = TestMazes.of("####",
                                 "#..#",
                                 "####");
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero nearby = new Hero(new Position(2, 1));
        assertEquals(new Position(2, 1), strategy.next(enemy, nearby, maze, List.of(), new ScriptedRandom().ints(0)));
    }
}
