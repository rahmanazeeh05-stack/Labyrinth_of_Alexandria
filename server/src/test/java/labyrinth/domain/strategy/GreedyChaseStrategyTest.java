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

class GreedyChaseStrategyTest {

    private final GreedyChaseStrategy strategy = new GreedyChaseStrategy(4);
    private final Maze open = TestMazes.open(10, 10);

    @Test
    void stepsToTheNeighbourThatReducesTheDistanceInsideTheRadius() {
        Enemy enemy = new Enemy(new Position(2, 2));
        Hero hero = new Hero(new Position(5, 2)); // distance 3, only RIGHT is closer
        // an empty ScriptedRandom proves no random number is used when there is no tie
        assertEquals(new Position(3, 2), strategy.next(enemy, hero, open, List.of(), new ScriptedRandom()));
    }

    @Test
    void breaksATieWithTheRandomSource() {
        Enemy enemy = new Enemy(new Position(2, 2));
        Hero hero = new Hero(new Position(4, 4)); // DOWN and RIGHT are equally close
        assertEquals(new Position(2, 3), strategy.next(enemy, hero, open, List.of(), new ScriptedRandom().ints(0)));
        assertEquals(new Position(3, 2), strategy.next(enemy, hero, open, List.of(), new ScriptedRandom().ints(1)));
    }

    @Test
    void wandersAtRandomOutsideTheRadius() {
        Enemy enemy = new Enemy(new Position(2, 2));
        Hero hero = new Hero(new Position(8, 8)); // distance 12
        assertEquals(new Position(2, 1), strategy.next(enemy, hero, open, List.of(), new ScriptedRandom().ints(0)));
    }

    @Test
    void chasesAtTheEdgeOfTheRadius() {
        Enemy enemy = new Enemy(new Position(1, 5));
        Hero hero = new Hero(new Position(5, 5)); // distance exactly 4
        assertEquals(new Position(2, 5), strategy.next(enemy, hero, open, List.of(), new ScriptedRandom()));
    }

    @Test
    void staysWhenNoLegalNeighbourIsCloser() {
        Maze maze = TestMazes.of(".....",
                                 "..#..",
                                 ".....");
        Enemy enemy = new Enemy(new Position(1, 1));
        Hero hero = new Hero(new Position(3, 1)); // the wall is in the way, greedy does not see around it
        assertEquals(new Position(1, 1), strategy.next(enemy, hero, maze, List.of(), new ScriptedRandom()));
    }

    @Test
    void skipsABlockedCloserCell() {
        Enemy enemy = new Enemy(new Position(2, 2));
        Hero hero = new Hero(new Position(5, 2));
        List<Position> blocked = List.of(new Position(3, 2));
        assertEquals(new Position(2, 2), strategy.next(enemy, hero, open, blocked, new ScriptedRandom()));
    }

    @Test
    void rejectsANegativeRadius() {
        assertThrows(IllegalArgumentException.class, () -> new GreedyChaseStrategy(-1));
    }
}
