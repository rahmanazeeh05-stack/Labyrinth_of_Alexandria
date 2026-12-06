package edu.alexandria.labyrinth.domain.model;

import java.util.Objects;

/**
 * The player's character. Lives can only change through {@link #loseLife()} and
 * {@link #gainLife()}, so the cap of {@value #MAX_LIVES} cannot be bypassed.
 */
public final class Hero {

    /** Lives a new hero starts with. */
    public static final int INITIAL_LIVES = 3;
    /** Upper bound on lives, gems cannot raise lives above it. */
    public static final int MAX_LIVES = 5;

    private Position position;
    private int lives;

    /**
     * Creates a hero with {@link #INITIAL_LIVES} lives.
     *
     * @param start the starting position, never {@code null}
     * @throws NullPointerException if {@code start} is {@code null}
     */
    public Hero(Position start) {
        this(start, INITIAL_LIVES);
    }

    /**
     * Creates a hero with a chosen number of lives (useful for tests and the Builder).
     *
     * @param start the starting position, never {@code null}
     * @param lives initial lives, between 1 and {@value #MAX_LIVES} inclusive
     * @throws NullPointerException     if {@code start} is {@code null}
     * @throws IllegalArgumentException if {@code lives} is out of range
     */
    public Hero(Position start, int lives) {
        this.position = Objects.requireNonNull(start, "start");
        if (lives < 1 || lives > MAX_LIVES) {
            throw new IllegalArgumentException(
                    "lives must be between 1 and " + MAX_LIVES + " but was " + lives);
        }
        this.lives = lives;
    }

    /**
     * Returns where the hero currently stands.
     *
     * @return the current position, never {@code null}
     */
    public Position getPosition() {
        return position;
    }

    /**
     * Returns the remaining lives.
     *
     * @return a number between 0 and {@value #MAX_LIVES}
     */
    public int getLives() {
        return lives;
    }

    /**
     * Tells whether the hero still has at least one life.
     *
     * @return {@code true} if lives are greater than zero
     */
    public boolean isAlive() {
        return lives > 0;
    }

    /**
     * Moves the hero to a position. No legality check is done here: the engine
     * decides whether a move is allowed.
     *
     * @param target the new position, never {@code null}
     * @throws NullPointerException if {@code target} is {@code null}
     */
    public void moveTo(Position target) {
        this.position = Objects.requireNonNull(target, "target");
    }

    /**
     * Removes one life. Lives never go below zero, so calling it on a dead hero is harmless.
     */
    public void loseLife() {
        if (lives > 0) {
            lives--;
        }
    }

    /**
     * Adds one life unless the hero already has {@value #MAX_LIVES}.
     *
     * @return {@code true} if a life was added, {@code false} if the cap blocked it
     */
    public boolean gainLife() {
        if (lives >= MAX_LIVES) {
            return false;
        }
        lives++;
        return true;
    }
}
