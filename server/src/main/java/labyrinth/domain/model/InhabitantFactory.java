package labyrinth.domain.model;

/**
 * Abstract Factory for the things that live in the maze. This is the only way the game code
 * makes a hero, an enemy or a gem, so a new kind (for example a stronger enemy) is one new
 * factory and no other change.
 */
public interface InhabitantFactory {

    /**
     * Makes the hero for a new game.
     *
     * @param position the cell the hero starts on
     * @return a new hero with the starting number of lives
     * @throws NullPointerException if position is null
     */
    Hero createHero(Position position);

    /**
     * Makes an enemy.
     *
     * @param position the cell the enemy starts on
     * @return a new enemy
     * @throws NullPointerException if position is null
     */
    Enemy createEnemy(Position position);

    /**
     * Makes a gem.
     *
     * @param position the cell the gem lies on
     * @return a new gem
     * @throws NullPointerException if position is null
     */
    Gem createGem(Position position);
}
