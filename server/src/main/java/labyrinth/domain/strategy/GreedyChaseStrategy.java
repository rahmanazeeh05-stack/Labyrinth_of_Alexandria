package labyrinth.domain.strategy;

import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.ArrayList;
import java.util.List;

/**
 * Medium level. Inside the sensing radius the enemy takes the legal step that brings it
 * closest to the hero (Manhattan distance), and it does not look at walls beyond that step,
 * so it can get stuck behind one. Outside the radius it wanders at random.
 */
public final class GreedyChaseStrategy implements EnemyMovementStrategy {

    /** The sensing radius the team agreed on (assumption written in the README). */
    public static final int DEFAULT_RADIUS = 4;

    private final int radius;

    /**
     * Creates the strategy with the default radius of 4.
     */
    public GreedyChaseStrategy() {
        this(DEFAULT_RADIUS);
    }

    /**
     * Creates the strategy.
     *
     * @param radius how far the enemy senses the hero, in Manhattan distance; 0 means only
     *               when it is already on her cell
     * @throws IllegalArgumentException if radius is negative
     */
    public GreedyChaseStrategy(int radius) {
        if (radius < 0) {
            throw new IllegalArgumentException("radius must not be negative");
        }
        this.radius = radius;
    }

    /**
     * Steps toward the hero if she is within the radius, otherwise walks at random. Inside the
     * radius the enemy only moves if a legal neighbour is strictly closer, else it stays. Random
     * numbers are used only to break a tie between equally good steps.
     *
     * @param enemy the enemy that moves
     * @param hero the hero to chase
     * @param maze the maze
     * @param blocked cells the enemy must not enter
     * @param random the random numbers of the game
     * @return the chosen cell, see EnemyMovementStrategy
     */
    @Override
    public Position next(Enemy enemy, Hero hero, Maze maze, List<Position> blocked, RandomSource random) {
        Position here = enemy.getPosition();
        int current = here.manhattanDistanceTo(hero.getPosition());
        if (current > radius) {
            return EnemyMoves.randomStep(enemy, maze, blocked, random);
        }
        int best = current;
        List<Position> bestCells = new ArrayList<>();
        for (Position candidate : EnemyMoves.legalNeighbours(here, maze, blocked)) {
            int distance = candidate.manhattanDistanceTo(hero.getPosition());
            if (distance < best) {
                best = distance;
                bestCells.clear();
                bestCells.add(candidate);
            } else if (distance == best && best < current) {
                bestCells.add(candidate);
            }
        }
        if (bestCells.isEmpty()) {
            return here;
        }
        return bestCells.size() == 1 ? bestCells.get(0) : bestCells.get(random.nextInt(bestCells.size()));
    }
}
