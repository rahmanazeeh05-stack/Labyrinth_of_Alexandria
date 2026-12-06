package edu.alexandria.labyrinth.domain.model;

import java.util.Objects;

/** An enemy in the maze. How it moves is decided by a strategy, not by this class. */
public final class Enemy {

    private Position position;

    /**
     * Creates an enemy.
     *
     * @param position where the enemy starts
     */
    public Enemy(Position position) {
        this.position = Objects.requireNonNull(position);
    }

    /** @return where the enemy is now */
    public Position getPosition() {
        return position;
    }

    /**
     * Puts the enemy on a new position.
     *
     * @param target the new position
     */
    public void moveTo(Position target) {
        this.position = Objects.requireNonNull(target);
    }
}
