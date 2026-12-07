package labyrinth.domain.strategy;

import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.ArrayList;
import java.util.List;

/** Small helpers shared by the strategies, so the "legal cell" rule is written only once. */
final class EnemyMoves {

    private EnemyMoves() {
    }

    /**
     * Lists the cells next to a position that an enemy may enter, in the order UP, DOWN, LEFT, RIGHT.
     *
     * @param from the cell the enemy stands on
     * @param maze the maze
     * @param blocked cells that are taken (other enemies)
     * @return the legal neighbours, empty if the enemy is boxed in
     */
    static List<Position> legalNeighbours(Position from, Maze maze, List<Position> blocked) {
        List<Position> legal = new ArrayList<>();
        for (Direction direction : Direction.values()) {
            Position next = from.step(direction);
            if (maze.inBounds(next) && maze.typeAt(next).isEnemyPassable() && !blocked.contains(next)) {
                legal.add(next);
            }
        }
        return legal;
    }

    /**
     * Picks one legal neighbour at random. Asks the random source only if there is a choice to
     * make, so a game always uses its random numbers in the same order.
     *
     * @param enemy the enemy that moves
     * @param maze the maze
     * @param blocked cells that are taken
     * @param random the random numbers of the game
     * @return a legal neighbour, or the enemy's own cell if it has none
     */
    static Position randomStep(Enemy enemy, Maze maze, List<Position> blocked, RandomSource random) {
        List<Position> legal = legalNeighbours(enemy.getPosition(), maze, blocked);
        if (legal.isEmpty()) {
            return enemy.getPosition();
        }
        return legal.get(random.nextInt(legal.size()));
    }
}
