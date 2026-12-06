package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.GameState;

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

    @Override
    protected void maybeSpawnGem(List<TurnEffect> effects) {
        spawner.maybeSpawn(state()).ifPresent(gem -> effects.add(TurnEffect.GEM_SPAWNED));
    }
}
