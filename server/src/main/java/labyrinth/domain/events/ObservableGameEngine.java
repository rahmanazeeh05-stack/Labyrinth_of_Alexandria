package labyrinth.domain.events;

import labyrinth.domain.engine.EnemyMover;
import labyrinth.domain.engine.GameEngine;
import labyrinth.domain.engine.GemSpawner;
import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.engine.TurnEffect;
import labyrinth.domain.model.GameState;

import java.util.List;
import java.util.Objects;

/**
 * Fills the last empty hook of the turn (step 6, notify). After every played turn it turns the
 * effects into events and publishes them. The engine itself knows nothing about the HUD or any
 * UI: it only knows a GameEventPublisher, so a new listener never needs an engine change.
 */
public final class ObservableGameEngine extends GameEngine {

    private final GameEventPublisher publisher;
    private final TurnEventTranslator translator = new TurnEventTranslator();

    /**
     * Creates the engine.
     *
     * @param state the game to play
     * @param spawner decides when gems appear
     * @param enemyMover moves the enemies each turn
     * @param random the random numbers of this game
     * @param publisher where the events of each turn are sent
     * @throws NullPointerException if any argument is null
     * @throws IllegalArgumentException if the maze has no entrance
     */
    public ObservableGameEngine(GameState state, GemSpawner spawner, EnemyMover enemyMover,
                                RandomSource random, GameEventPublisher publisher) {
        super(state, spawner, enemyMover, random);
        this.publisher = Objects.requireNonNull(publisher);
    }

    @Override
    protected void notifyListeners(List<TurnEffect> effects) {
        for (GameEvent event : translator.translate(state(), effects, enemyCollisionIndex())) {
            publisher.publish(event);
        }
    }
}
