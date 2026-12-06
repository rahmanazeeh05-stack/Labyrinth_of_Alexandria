package com.alexu.cse223.labyrinth.domain.model;

import java.util.Objects;

/** The player's character. Her lives can only change through loseLife() and gainLife(). */
public final class Hero {

    /** Lives a new hero starts with. */
    public static final int INITIAL_LIVES = 3;
    /** The most lives a hero can ever have. */
    public static final int MAX_LIVES = 5;

    private Position position;
    private int lives;

    /**
     * Creates a hero with the normal 3 lives.
     *
     * @param start the cell she stands on, normally the ENTRANCE
     * @throws NullPointerException if start is null
     */
    public Hero(Position start) {
        this(start, INITIAL_LIVES);
    }

    /**
     * Creates a hero with a chosen number of lives. Useful in tests, for example to check
     * the life cap or losing the last life.
     *
     * @param start the cell she stands on
     * @param lives how many lives to start with, from 1 to 5 (a hero cannot start dead)
     * @throws IllegalArgumentException if lives is below 1 or above 5
     * @throws NullPointerException if start is null
     */
    public Hero(Position start, int lives) {
        if (lives < 1 || lives > MAX_LIVES) {
            throw new IllegalArgumentException("lives must be between 1 and " + MAX_LIVES);
        }
        this.position = Objects.requireNonNull(start);
        this.lives = lives;
    }

    /**
     * Says where the hero is. At the start of a game, and after every lost life, this is
     * the ENTRANCE.
     *
     * @return the cell the hero stands on
     */
    public Position getPosition() {
        return position;
    }

    /**
     * Says how many lives are left. When this reaches 0 the game is lost.
     *
     * @return the lives left, from 0 to 5
     */
    public int getLives() {
        return lives;
    }

    /**
     * Tells if the hero can still play. The engine uses it to decide when the game ends as LOST.
     *
     * @return true while she has at least one life
     */
    public boolean isAlive() {
        return lives > 0;
    }

    /**
     * Puts the hero on a cell. There are no checks here (walls, edges): the engine checks the
     * move first and only then calls this. It is also used to send her back to the entrance
     * or through a loophole.
     *
     * @param target the new cell
     * @throws NullPointerException if target is null
     */
    public void moveTo(Position target) {
        this.position = Objects.requireNonNull(target);
    }

    /**
     * Takes one life away, for an enemy or a well. At 0 it does nothing, so lives are never
     * negative. It does not move the hero back to the entrance, the engine does that.
     */
    public void loseLife() {
        if (lives > 0) {
            lives--;
        }
    }

    /**
     * Adds one life, used when she picks up a gem. She can never have more than 5.
     *
     * @return true if a life was added, false if she was already at 5 (the gem gives nothing)
     */
    public boolean gainLife() {
        if (lives >= MAX_LIVES) {
            return false;
        }
        lives++;
        return true;
    }
}
