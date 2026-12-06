package edu.alexandria.labyrinth.domain.model;

import java.util.Objects;

/**
 * A hostile inhabitant of the maze. It only knows where it is; how it moves is the
 * job of an {@code EnemyMovementStrategy}, so a new behaviour never touches this class.
 */
public final class Enemy {

    private Position position;

    /**
     * Creates an enemy.
     *
     * @param position the starting position, never {@code null}
     * @throws NullPointerException if {@code position} is {@code null}
     */
    public Enemy(Position position) {
        this.position = Objects.requireNonNull(position, "position");
    }

    /**
     * Returns the enemy's current position.
     *
     * @return the position, never {@code null}
     */
    public Position getPosition() {
        return position;
    }

    /**
     * Moves the enemy. Legality is decided by the strategy and the engine, not here.
     *
     * @param target the new position, never {@code null}
     * @throws NullPointerException if {@code target} is {@code null}
     */
    public void moveTo(Position target) {
        this.position = Objects.requireNonNull(target, "target");
    }
}
