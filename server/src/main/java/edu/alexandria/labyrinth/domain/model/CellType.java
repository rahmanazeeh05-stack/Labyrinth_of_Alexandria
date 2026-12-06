package edu.alexandria.labyrinth.domain.model;

/**
 * The kind of terrain a maze cell has.
 *
 * <p>Passability rules live here (not in {@code if} chains in the engine) so that
 * the engine and the enemy strategies ask the cell type instead of switching on it.
 */
public enum CellType {
    /** Ordinary walkable floor. */
    FLOOR(true, true),
    /** Impassable wall. */
    WALL(false, false),
    /** The hero's start cell and respawn point after losing a life. */
    ENTRANCE(true, true),
    /** Reaching it wins the game. */
    EXIT(true, true),
    /** Hero may enter it and loses a life; enemies never enter it. */
    WELL(true, false),
    /** Teleports the hero to its partner loophole; enemies never enter it. */
    LOOPHOLE(true, false);

    private final boolean heroPassable;
    private final boolean enemyPassable;

    CellType(boolean heroPassable, boolean enemyPassable) {
        this.heroPassable = heroPassable;
        this.enemyPassable = enemyPassable;
    }

    /**
     * Tells whether the hero is allowed to step onto this kind of cell.
     *
     * @return {@code false} only for {@link #WALL}
     */
    public boolean isHeroPassable() {
        return heroPassable;
    }

    /**
     * Tells whether an enemy is allowed to step onto this kind of cell.
     *
     * @return {@code false} for {@link #WALL}, {@link #WELL} and {@link #LOOPHOLE}
     */
    public boolean isEnemyPassable() {
        return enemyPassable;
    }
}
