package labyrinth.domain.strategy;

import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.List;

/**
 * Decides where ONE enemy goes this turn (Strategy pattern). Each difficulty level is one
 * implementation, so the engine never knows which level it plays. A new level is one new
 * class plus one registration in LevelStrategyFactory.
 */
public interface EnemyMovementStrategy {

    /**
     * Chooses the cell the enemy moves to. The enemy is not moved here: the caller does it.
     *
     * @param enemy the enemy that moves, read its position from it
     * @param hero the hero, a strategy may chase her
     * @param maze the maze, only cells with isEnemyPassable() are allowed
     * @param blocked cells the enemy must not enter (the other enemies), may be empty
     * @param random the random numbers of the game, never Math.random()
     * @return the cell to move to: the enemy's own cell (stay) or a neighbouring cell that is
     *         inside the maze, enemy-passable and not in blocked. The hero's cell is allowed.
     */
    Position next(Enemy enemy, Hero hero, Maze maze, List<Position> blocked, RandomSource random);
}
