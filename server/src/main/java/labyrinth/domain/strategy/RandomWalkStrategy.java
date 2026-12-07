package labyrinth.domain.strategy;

import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.List;

/** Easy level: the enemy wanders to a random legal neighbour and ignores the hero. */
public final class RandomWalkStrategy implements EnemyMovementStrategy {

    /**
     * Creates the strategy. It keeps no state.
     */
    public RandomWalkStrategy() {
    }

    /**
     * Picks a random legal neighbour.
     *
     * @param enemy the enemy that moves
     * @param hero not used, this strategy ignores the hero
     * @param maze the maze
     * @param blocked cells the enemy must not enter
     * @param random the random numbers of the game
     * @return a random legal neighbour, or the enemy's own cell if it is boxed in
     */
    @Override
    public Position next(Enemy enemy, Hero hero, Maze maze, List<Position> blocked, RandomSource random) {
        return EnemyMoves.randomStep(enemy, maze, blocked, random);
    }
}
