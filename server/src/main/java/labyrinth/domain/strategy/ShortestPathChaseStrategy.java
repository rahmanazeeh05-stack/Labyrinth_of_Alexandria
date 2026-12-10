package labyrinth.domain.strategy;

import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;

/**
 * Hard level (spec 2.3: "hunts you through the maze"). Every turn the enemy recomputes the
 * real shortest path to the hero with a breadth-first search around walls, wells, loopholes
 * and other enemies, and takes its first step. It never gets stuck behind a wall like the
 * greedy enemy. By default it senses the hero anywhere in the maze; a finite radius can be
 * given for a custom level. When no path exists, or the hero is outside a finite radius, it
 * wanders at random.
 */
public final class ShortestPathChaseStrategy implements EnemyMovementStrategy {

    /** Radius meaning "the whole maze": the Hard level hunts the hero wherever she is. */
    public static final int UNLIMITED_RADIUS = Integer.MAX_VALUE;

    private final int radius;

    /**
     * Creates the Hard-level strategy, which senses the hero anywhere in the maze.
     */
    public ShortestPathChaseStrategy() {
        this(UNLIMITED_RADIUS);
    }

    /**
     * Creates the strategy.
     *
     * @param radius how far the enemy senses the hero, in Manhattan distance
     * @throws IllegalArgumentException if radius is negative
     */
    public ShortestPathChaseStrategy(int radius) {
        if (radius < 0) {
            throw new IllegalArgumentException("radius must not be negative");
        }
        this.radius = radius;
    }

    /**
     * Takes the first step of a shortest path to the hero. The search tries the directions in
     * the fixed order UP, DOWN, LEFT, RIGHT, so the same game always gives the same step. It
     * uses no random numbers when a path exists. No path exists, for example, while the hero
     * stands on a loophole, because enemies cannot enter loopholes: then the enemy wanders.
     *
     * @param enemy the enemy that moves
     * @param hero the hero to chase
     * @param maze the maze
     * @param blocked cells the enemy must not enter, the search walks around them
     * @param random the random numbers of the game, used only for the wandering fallback
     * @return the chosen cell, see EnemyMovementStrategy
     */
    @Override
    public Position next(Enemy enemy, Hero hero, Maze maze, List<Position> blocked, RandomSource random) {
        Position start = enemy.getPosition();
        Position goal = hero.getPosition();
        if (start.manhattanDistanceTo(goal) > radius) {
            return EnemyMoves.randomStep(enemy, maze, blocked, random);
        }
        Position step = firstStepOfShortestPath(start, goal, maze, blocked);
        return step != null ? step : EnemyMoves.randomStep(enemy, maze, blocked, random);
    }

    // Breadth-first search from the enemy. Returns null when the goal cannot be reached.
    private Position firstStepOfShortestPath(Position start, Position goal, Maze maze, List<Position> blocked) {
        Map<Position, Position> cameFrom = new HashMap<>();
        Queue<Position> toVisit = new ArrayDeque<>();
        cameFrom.put(start, start);
        toVisit.add(start);
        while (!toVisit.isEmpty()) {
            Position current = toVisit.remove();
            if (current.equals(goal)) {
                return walkBackToFirstStep(start, goal, cameFrom);
            }
            for (Direction direction : Direction.values()) {
                Position next = current.step(direction);
                boolean enterable = maze.inBounds(next)
                        && maze.typeAt(next).isEnemyPassable()
                        && !blocked.contains(next);
                if (enterable && !cameFrom.containsKey(next)) {
                    cameFrom.put(next, current);
                    toVisit.add(next);
                }
            }
        }
        return null;
    }

    private Position walkBackToFirstStep(Position start, Position goal, Map<Position, Position> cameFrom) {
        Position step = goal;
        while (!cameFrom.get(step).equals(start)) {
            step = cameFrom.get(step);
        }
        return step.equals(start) ? start : step;
    }
}
