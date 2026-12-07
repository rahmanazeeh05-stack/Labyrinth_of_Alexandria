package labyrinth.domain.strategy;

import labyrinth.domain.engine.ScriptedRandom;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class StrategyEnemyMoverTest {

    private GameState state(Maze maze, Position hero, Position... enemies) {
        List<Enemy> list = new java.util.ArrayList<>();
        for (Position p : enemies) {
            list.add(new Enemy(p));
        }
        return new GameState(maze, new Hero(hero), list, List.of());
    }

    @Test
    void twoEnemiesNeverEndOnTheSameCell() {
        // both want the hero's cell (3,2); the first one takes it, the second sees it is taken
        GameState state = state(TestMazes.open(10, 10), new Position(3, 2), new Position(2, 2), new Position(4, 2));
        new StrategyEnemyMover(new GreedyChaseStrategy(4)).moveEnemies(state, new ScriptedRandom());
        assertEquals(new Position(3, 2), state.getEnemies().get(0).getPosition());
        assertEquals(new Position(4, 2), state.getEnemies().get(1).getPosition());
    }

    @Test
    void ignoresAStepIntoAWall() {
        GameState state = state(TestMazes.open(10, 10), new Position(5, 5), new Position(1, 3));
        EnemyMovementStrategy wallWalker = (enemy, hero, maze, blocked, random) -> new Position(0, 3);
        new StrategyEnemyMover(wallWalker).moveEnemies(state, new ScriptedRandom());
        assertEquals(new Position(1, 3), state.getEnemies().get(0).getPosition());
    }

    @Test
    void ignoresAStepIntoAWellOrALoophole() {
        Maze maze = TestMazes.of("#W##",
                                 "#..#",
                                 "#L##");
        GameState state = state(maze, new Position(2, 1), new Position(1, 1));
        new StrategyEnemyMover((e, h, m, b, r) -> new Position(1, 0)).moveEnemies(state, new ScriptedRandom());
        assertEquals(new Position(1, 1), state.getEnemies().get(0).getPosition());
        new StrategyEnemyMover((e, h, m, b, r) -> new Position(1, 2)).moveEnemies(state, new ScriptedRandom());
        assertEquals(new Position(1, 1), state.getEnemies().get(0).getPosition());
    }

    @Test
    void ignoresAJumpOfMoreThanOneCell() {
        GameState state = state(TestMazes.open(10, 10), new Position(5, 5), new Position(2, 2));
        new StrategyEnemyMover((e, h, m, b, r) -> new Position(2, 4)).moveEnemies(state, new ScriptedRandom());
        assertEquals(new Position(2, 2), state.getEnemies().get(0).getPosition());
    }

    @Test
    void ignoresAnAnswerOfNullAndAStepOutsideTheMaze() {
        GameState state = state(TestMazes.open(10, 10), new Position(5, 5), new Position(1, 1));
        new StrategyEnemyMover((e, h, m, b, r) -> null).moveEnemies(state, new ScriptedRandom());
        new StrategyEnemyMover((e, h, m, b, r) -> new Position(-1, 1)).moveEnemies(state, new ScriptedRandom());
        assertEquals(new Position(1, 1), state.getEnemies().get(0).getPosition());
    }

    @Test
    void ignoresAStepOntoAnotherEnemy() {
        GameState state = state(TestMazes.open(10, 10), new Position(8, 8), new Position(2, 2), new Position(3, 2));
        EnemyMovementStrategy pushy = (enemy, hero, maze, blocked, random) -> new Position(3, 2);
        new StrategyEnemyMover(pushy).moveEnemies(state, new ScriptedRandom());
        assertEquals(new Position(2, 2), state.getEnemies().get(0).getPosition());
    }

    @Test
    void doesNothingWithoutEnemies() {
        GameState state = state(TestMazes.open(10, 10), new Position(5, 5));
        new StrategyEnemyMover(new RandomWalkStrategy()).moveEnemies(state, new ScriptedRandom());
        assertEquals(0, state.getEnemies().size());
    }

    @Test
    void needsAStrategy() {
        assertThrows(NullPointerException.class, () -> new StrategyEnemyMover(null));
    }
}
