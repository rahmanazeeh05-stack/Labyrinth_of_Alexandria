package edu.alexandria.labyrinth.domain.model;

import java.util.Objects;

/** The player's character. Lives only change through loseLife() and gainLife(). */
public final class Hero {

    /** Lives a new hero starts with. */
    public static final int INITIAL_LIVES = 3;
    /** The most lives a hero can have. */
    public static final int MAX_LIVES = 5;

    private Position position;
    private int lives;

    /**
     * Creates a hero with 3 lives.
     *
     * @param start where the hero starts
     */
    public Hero(Position start) {
        this(start, INITIAL_LIVES);
    }

    /**
     * Creates a hero with a chosen number of lives.
     *
     * @param start where the hero starts
     * @param lives the starting lives, from 1 to 5
     * @throws IllegalArgumentException if lives is not between 1 and 5
     */
    public Hero(Position start, int lives) {
        if (lives < 1 || lives > MAX_LIVES) {
            throw new IllegalArgumentException("lives must be between 1 and " + MAX_LIVES);
        }
        this.position = Objects.requireNonNull(start);
        this.lives = lives;
    }

    /** @return where the hero is now */
    public Position getPosition() {
        return position;
    }

    /** @return how many lives are left */
    public int getLives() {
        return lives;
    }

    /** @return true if the hero has at least one life */
    public boolean isAlive() {
        return lives > 0;
    }

    /**
     * Puts the hero on a new position. The engine decides if the move is allowed.
     *
     * @param target the new position
     */
    public void moveTo(Position target) {
        this.position = Objects.requireNonNull(target);
    }

    /** Removes one life. Lives never go below 0. */
    public void loseLife() {
        if (lives > 0) {
            lives--;
        }
    }

    /**
     * Adds one life, but never more than 5.
     *
     * @return true if a life was added, false if the hero was already at 5
     */
    public boolean gainLife() {
        if (lives >= MAX_LIVES) {
            return false;
        }
        lives++;
        return true;
    }
}
