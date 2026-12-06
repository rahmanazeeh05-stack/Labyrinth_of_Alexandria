package edu.alexandria.labyrinth.domain.model;

/** The kinds of cells a maze can have, and who is allowed to walk on them. */
public enum CellType {
    /** Normal floor. */
    FLOOR(true, true),
    /** Blocks everyone. */
    WALL(false, false),
    /** Where the hero starts and comes back after losing a life. */
    ENTRANCE(true, true),
    /** Reaching it wins the game. */
    EXIT(true, true),
    /** The hero loses a life here. Enemies stay out. */
    WELL(true, false),
    /** Teleports the hero to its partner loophole. Enemies stay out. */
    LOOPHOLE(true, false);

    private final boolean heroCanEnter;
    private final boolean enemyCanEnter;

    CellType(boolean heroCanEnter, boolean enemyCanEnter) {
        this.heroCanEnter = heroCanEnter;
        this.enemyCanEnter = enemyCanEnter;
    }

    /** @return true if the hero can step here (everything except walls) */
    public boolean isHeroPassable() {
        return heroCanEnter;
    }

    /** @return true if an enemy can step here (not walls, wells or loopholes) */
    public boolean isEnemyPassable() {
        return enemyCanEnter;
    }
}
