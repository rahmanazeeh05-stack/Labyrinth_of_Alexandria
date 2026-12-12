package labyrinth.domain.engine;

import labyrinth.domain.creation.EnemyPlacement;
import labyrinth.domain.model.GameState;

import java.util.List;
import java.util.Objects;

/**
 * The full engine of a game: the rules of TurnEngine plus enemy movement and gem spawning,
 * which fill two of the empty hooks of TurnProcessor. The third hook (notify) is for the
 * observers and is still empty.
 */
public class GameEngine extends TurnEngine {

    private final GemSpawner spawner;
    private final EnemyMover enemyMover;
    private final RandomSource random;

    /**
     * Creates the engine.
     *
     * @param state the game to play
     * @param spawner decides when gems appear
     * @param enemyMover moves the enemies each turn, use EnemyMover.STAND_STILL for none
     * @param random the random numbers of this game, handed to the enemy mover
     * @throws NullPointerException if any argument is null
     * @throws IllegalArgumentException if the maze has no entrance
     */
    public GameEngine(GameState state, GemSpawner spawner, EnemyMover enemyMover, RandomSource random) {
        super(state);
        this.spawner = Objects.requireNonNull(spawner);
        this.enemyMover = Objects.requireNonNull(enemyMover);
        this.random = Objects.requireNonNull(random);
    }

    @Override
    protected void moveEnemies(List<TurnEffect> effects) {
        enemyMover.moveEnemies(state(), random);
    }

    /**
     * After the enemies have taken their step, if the hero lost a life and is still alive,
     * every guardian is moved away from the ENTRANCE (spec 2.2 is silent on this; see README).
     * The last life leaves them where they stood, because the game is already over.
     */
    @Override
    protected void recheckCollisions(List<TurnEffect> effects) {
        super.recheckCollisions(effects);
        if (!state().getHero().isAlive()) {
            return;
        }
        if (!effects.contains(TurnEffect.LIFE_LOST_TO_WELL)
                && !effects.contains(TurnEffect.LIFE_LOST_TO_ENEMY)) {
            return;
        }
        EnemyPlacement.relocateAll(state(), random);
    }

    @Override
    protected void maybeSpawnGem(List<TurnEffect> effects) {
        spawner.maybeSpawn(state()).ifPresent(gem -> effects.add(TurnEffect.GEM_SPAWNED));
    }
}
