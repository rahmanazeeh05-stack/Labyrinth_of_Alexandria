package labyrinth.domain.strategy;

import labyrinth.domain.engine.EnemyMover;
import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * The bridge between the engine and the strategies. The engine knows only EnemyMover (Student 1);
 * this class moves the enemies one after the other and asks a strategy where each one goes.
 * It also guards the rules, so even a faulty strategy cannot put an enemy in a wall, a well, a
 * loophole, on another enemy, or more than one cell away.
 */
public final class StrategyEnemyMover implements EnemyMover {

    private final EnemyMovementStrategy strategy;

    /**
     * Creates the mover.
     *
     * @param strategy decides the step of each enemy
     * @throws NullPointerException if strategy is null
     */
    public StrategyEnemyMover(EnemyMovementStrategy strategy) {
        this.strategy = Objects.requireNonNull(strategy);
    }

    /**
     * Moves every enemy, in list order. An enemy sees the cells of the enemies that already
     * moved this turn, so two enemies never end on the same cell. A step that breaks a rule is
     * ignored and that enemy stays where it is.
     *
     * @param state the game, its enemies are moved
     * @param random the random numbers of the game
     * @throws NullPointerException if state or random is null
     */
    @Override
    public void moveEnemies(GameState state, RandomSource random) {
        Objects.requireNonNull(state);
        Objects.requireNonNull(random);
        List<Enemy> enemies = state.getEnemies();
        for (Enemy enemy : enemies) {
            List<Position> blocked = new ArrayList<>();
            for (Enemy other : enemies) {
                if (other != enemy) {
                    blocked.add(other.getPosition());
                }
            }
            Position target = strategy.next(enemy, state.getHero(), state.getMaze(), blocked, random);
            if (isAllowed(enemy.getPosition(), target, state.getMaze(), blocked)) {
                enemy.moveTo(target);
            }
        }
    }

    private boolean isAllowed(Position from, Position target, Maze maze, List<Position> blocked) {
        if (target == null) {
            return false;
        }
        if (target.equals(from)) {
            return true; // staying put is always fine
        }
        return from.manhattanDistanceTo(target) == 1
                && maze.inBounds(target)
                && maze.typeAt(target).isEnemyPassable()
                && !blocked.contains(target);
    }
}
