package com.alexu.cse223.labyrinth.domain.model;

/** The kinds of cell a maze is made of, and who is allowed to walk on each one. */
public enum CellType {
    /** Normal floor, everyone can walk here. */
    FLOOR(true, true),
    /** Blocks everyone. */
    WALL(false, false),
    /** Where the hero starts and where she returns after losing a life. */
    ENTRANCE(true, true),
    /** Stepping on it wins the game. */
    EXIT(true, true),
    /** The hero loses a life here. Enemies never enter it. */
    WELL(true, false),
    /** Sends the hero to its partner loophole. Enemies never enter it. */
    LOOPHOLE(true, false);

    private final boolean heroCanEnter;
    private final boolean enemyCanEnter;

    CellType(boolean heroCanEnter, boolean enemyCanEnter) {
        this.heroCanEnter = heroCanEnter;
        this.enemyCanEnter = enemyCanEnter;
    }

    /**
     * Tells if the hero may step on this kind of cell. Wells and loopholes are allowed on
     * purpose: they are dangerous or special, not blocked.
     *
     * @return false only for WALL
     */
    public boolean isHeroPassable() {
        return heroCanEnter;
    }

    /**
     * Tells if an enemy may step on this kind of cell. Enemy strategies use it to pick only
     * legal neighbours.
     *
     * @return false for WALL, WELL and LOOPHOLE
     */
    public boolean isEnemyPassable() {
        return enemyCanEnter;
    }
}
