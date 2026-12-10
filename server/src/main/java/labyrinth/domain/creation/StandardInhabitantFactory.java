package labyrinth.domain.creation;

import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.InhabitantFactory;
import labyrinth.domain.model.Position;

/** The normal inhabitants of the game. The only class that calls their constructors. */
public final class StandardInhabitantFactory implements InhabitantFactory {

    /** Creates the factory. It has no settings. */
    public StandardInhabitantFactory() {
    }

    /**
     * Makes a hero with the default 3 lives.
     *
     * @param position the start cell
     * @return the new hero
     * @throws NullPointerException if position is null
     */
    @Override
    public Hero createHero(Position position) {
        return new Hero(position);
    }

    /**
     * Makes a normal enemy.
     *
     * @param position the start cell
     * @return the new enemy
     * @throws NullPointerException if position is null
     */
    @Override
    public Enemy createEnemy(Position position) {
        return new Enemy(position);
    }

    /**
     * Makes a gem.
     *
     * @param position the cell the gem lies on
     * @return the new gem
     * @throws NullPointerException if position is null
     */
    @Override
    public Gem createGem(Position position) {
        return new Gem(position);
    }
}
