package labyrinth.domain.creation;

import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Picks FLOOR cells for enemies: at the start of a game, and again after a LifeLost so they
 * cannot camp the ENTRANCE. Spec 2.2 only sends the hero back; this class is the team's rule
 * for the guardians.
 */
public final class EnemyPlacement {

    /** Enemies are never placed closer than this many Manhattan steps to the entrance. */
    public static final int MIN_DISTANCE_FROM_ENTRANCE = 3;

    private EnemyPlacement() {
    }

    /**
     * Floor cells far enough from the entrance for a legal enemy spawn. The list is in maze
     * reading order, so a seeded pick is stable.
     *
     * @param maze the maze to search
     * @return a new list, possibly empty
     * @throws NullPointerException if maze is null
     * @throws IllegalArgumentException if the maze has no entrance
     */
    public static List<Position> distantFloorCells(Maze maze) {
        Position entrance = entranceOf(maze);
        List<Position> candidates = new ArrayList<>();
        for (Position p : maze.positionsOf(CellType.FLOOR)) {
            if (p.manhattanDistanceTo(entrance) >= MIN_DISTANCE_FROM_ENTRANCE) {
                candidates.add(p);
            }
        }
        return candidates;
    }

    /**
     * Moves every enemy onto a new distinct distant floor cell, chosen with the game's random
     * source. If there are not enough distant cells, any remaining FLOOR cell except the
     * entrance is used. If even that is not enough, the enemies that could not be placed stay
     * where they are.
     *
     * @param state the game whose enemies to move
     * @param random the seeded source of this game
     * @throws NullPointerException if an argument is null
     */
    public static void relocateAll(GameState state, RandomSource random) {
        Objects.requireNonNull(state);
        Objects.requireNonNull(random);
        List<Enemy> enemies = state.getEnemies();
        if (enemies.isEmpty()) {
            return;
        }
        List<Position> pool = distantFloorCells(state.getMaze());
        if (pool.size() < enemies.size()) {
            pool = floorCellsExceptEntrance(state.getMaze());
        }
        for (Enemy enemy : enemies) {
            if (pool.isEmpty()) {
                return;
            }
            enemy.moveTo(pool.remove(random.nextInt(pool.size())));
        }
    }

    private static List<Position> floorCellsExceptEntrance(Maze maze) {
        Position entrance = entranceOf(maze);
        List<Position> cells = new ArrayList<>();
        for (Position p : maze.positionsOf(CellType.FLOOR)) {
            if (!p.equals(entrance)) {
                cells.add(p);
            }
        }
        return cells;
    }

    private static Position entranceOf(Maze maze) {
        Objects.requireNonNull(maze);
        return maze.entrance().orElseThrow(() -> new IllegalArgumentException("the maze has no entrance"));
    }
}
