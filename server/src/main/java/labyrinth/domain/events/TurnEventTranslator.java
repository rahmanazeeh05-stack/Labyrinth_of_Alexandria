package labyrinth.domain.events;

import labyrinth.domain.engine.TurnEffect;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Position;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Turns what the engine reports (the TurnEffect list of Student 1) into domain events with
 * data. It reads the game at the end of the turn, so positions are final positions. It keeps
 * no state and has no side effect, which makes it easy to test alone.
 */
public final class TurnEventTranslator {

    /**
     * Creates the translator.
     */
    public TurnEventTranslator() {
    }

    /**
     * Builds the events of one played turn, in this order: HeroMoved, one event per effect (in
     * the order the effects happened), EnemyMoved if the game has enemies, and GameEnded if
     * the game is over. REACHED_EXIT and GAME_LOST give no event of their own, GameEnded covers them.
     *
     * @param state the game as it is at the end of the turn
     * @param effects what happened in the turn, see TurnEffect
     * @return the events, never empty (HeroMoved is always there)
     * @throws NullPointerException if an argument is null
     */
    public List<GameEvent> translate(GameState state, List<TurnEffect> effects) {
        return translate(state, effects, null);
    }

    /**
     * Builds the events of one played turn, with the index of the enemy that
     * caught the hero (set by the engine where the collision was detected).
     *
     * @param state the game as it is at the end of the turn
     * @param effects what happened in the turn, see TurnEffect
     * @param enemyIndex index of the catching enemy, or null for a well / no catch
     * @return the events, never empty (HeroMoved is always there)
     * @throws NullPointerException if an argument is null
     */
    public List<GameEvent> translate(GameState state, List<TurnEffect> effects, Integer enemyIndex) {
        Objects.requireNonNull(state);
        Objects.requireNonNull(effects);
        int turn = state.getTurn();
        Position hero = state.getHero().getPosition();
        int lives = state.getHero().getLives();

        List<GameEvent> events = new ArrayList<>();
        events.add(new GameEvent.HeroMoved(turn, hero));
        for (TurnEffect effect : effects) {
            switch (effect) {
                case LIFE_LOST_TO_WELL -> events.add(new GameEvent.LifeLost(turn, GameEvent.LifeLossCause.WELL, lives));
                case LIFE_LOST_TO_ENEMY -> events.add(new GameEvent.LifeLost(turn, GameEvent.LifeLossCause.ENEMY, lives, enemyIndex));
                case TELEPORTED -> events.add(new GameEvent.TeleportedThroughLoophole(turn, hero));
                case GEM_COLLECTED -> events.add(new GameEvent.GemCollected(turn, state.getGemsCollected(), lives));
                case GEM_SPAWNED -> events.add(new GameEvent.GemSpawned(turn, newestGem(state)));
                case REACHED_EXIT, GAME_LOST -> { } // GameEnded below says it
            }
        }
        if (!state.getEnemies().isEmpty()) {
            events.add(new GameEvent.EnemyMoved(turn, enemyPositions(state)));
        }
        if (state.getStatus().isFinished()) {
            events.add(new GameEvent.GameEnded(turn, state.getStatus()));
        }
        return events;
    }

    // The spawner adds a gem as the last step of the turn, so the new gem is the last in the list.
    private Position newestGem(GameState state) {
        List<Gem> gems = state.getGems();
        return gems.get(gems.size() - 1).position();
    }

    private List<Position> enemyPositions(GameState state) {
        List<Position> positions = new ArrayList<>();
        for (Enemy enemy : state.getEnemies()) {
            positions.add(enemy.getPosition());
        }
        return positions;
    }
}
