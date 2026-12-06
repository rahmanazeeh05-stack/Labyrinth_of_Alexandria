package com.alexu.cse223.labyrinth.domain.model;

import java.util.Objects;

/**
 * A guardian in the maze. It only knows where it stands. Where it goes next is decided by a
 * movement strategy, so a new kind of behaviour never needs a change in this class.
 */
public final class Enemy {

    private Position position;

    /**
     * Creates an enemy.
     *
     * @param position the cell it starts on
     * @throws NullPointerException if position is null
     */
    public Enemy(Position position) {
        this.position = Objects.requireNonNull(position);
    }

    /**
     * Says where the enemy is. When this is the same cell as the hero, she loses a life.
     *
     * @return the cell the enemy stands on
     */
    public Position getPosition() {
        return position;
    }

    /**
     * Puts the enemy on a cell. No checks are made here: the strategy only offers legal
     * cells (never WALL, WELL, LOOPHOLE or a cell with another enemy) and the engine applies them.
     *
     * @param target the new cell
     * @throws NullPointerException if target is null
     */
    public void moveTo(Position target) {
        this.position = Objects.requireNonNull(target);
    }
}
