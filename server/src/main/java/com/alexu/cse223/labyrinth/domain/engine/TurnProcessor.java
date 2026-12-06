package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.GameState;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * The fixed order of one turn (Template Method pattern). The order is written once, in
 * move(), and it is final, so a subclass can change what a step does but never the order:
 * moveHero, applyCell, moveEnemies, recheckCollisions, maybeSpawnGem, notifyListeners.
 *
 * The first three steps with real rules are abstract and must be written by the subclass.
 * The other three are empty hooks. Enemy movement, gems and events plug in there later
 * without touching this class.
 */
public abstract class TurnProcessor {

    private final GameState state;

    /**
     * Creates a processor for one game.
     *
     * @param state the game to play
     * @throws NullPointerException if state is null
     */
    protected TurnProcessor(GameState state) {
        this.state = Objects.requireNonNull(state);
    }

    /**
     * Gives the game this processor plays, so subclasses can read and change it.
     *
     * @return the game state, never null
     */
    protected GameState state() {
        return state;
    }

    /**
     * Plays one turn in the fixed order. If the move is refused (wall, off the grid, finished
     * game) nothing else runs and no turn is used. If the game ends during the turn (win or
     * loss), the enemies and the gem spawner are skipped, but listeners are still told.
     *
     * @param direction which way the hero tries to go
     * @return what happened, see MoveOutcome and TurnEffect
     * @throws NullPointerException if direction is null
     */
    public final TurnResult move(Direction direction) {
        Objects.requireNonNull(direction);

        MoveOutcome outcome = moveHero(direction);                  // 1
        if (outcome != MoveOutcome.MOVED) {
            return new TurnResult(outcome, List.of());
        }

        List<TurnEffect> effects = new ArrayList<>();
        applyCell(effects);                                         // 2
        if (!state.getStatus().isFinished()) {
            moveEnemies(effects);                                   // 3
            recheckCollisions(effects);                             // 4
        }
        if (!state.getStatus().isFinished()) {
            maybeSpawnGem(effects);                                 // 5
        }
        notifyListeners(effects);                                   // 6
        return new TurnResult(MoveOutcome.MOVED, effects);
    }

    /**
     * Step 1: tries to move the hero one cell and counts the turn if it worked.
     *
     * @param direction which way to go
     * @return MOVED, or the reason the move was refused (nothing may change in that case)
     */
    protected abstract MoveOutcome moveHero(Direction direction);

    /**
     * Step 2: lets the cell the hero stands on act on her (well, loophole, exit), and checks
     * if she walked into an enemy.
     *
     * @param effects the list of this turn, add what happened to it
     */
    protected abstract void applyCell(List<TurnEffect> effects);

    /**
     * Step 4: checks again if the hero and an enemy share a cell, because the enemies have
     * just moved. Needed for an enemy that walks into the hero.
     *
     * @param effects the list of this turn, add what happened to it
     */
    protected abstract void recheckCollisions(List<TurnEffect> effects);

    /**
     * Step 3 (hook): moves the enemies. Does nothing here, so enemies stand still until
     * a subclass uses a movement strategy.
     *
     * @param effects the list of this turn
     */
    protected void moveEnemies(List<TurnEffect> effects) {
        // nothing yet
    }

    /**
     * Step 5 (hook): may put a new gem on the board. Does nothing here.
     *
     * @param effects the list of this turn
     */
    protected void maybeSpawnGem(List<TurnEffect> effects) {
        // nothing yet
    }

    /**
     * Step 6 (hook): tells the listeners (the HUD and others) what happened. Does nothing
     * here. It runs after every played turn, also the turn that ends the game.
     *
     * @param effects what happened in this turn
     */
    protected void notifyListeners(List<TurnEffect> effects) {
        // nothing yet
    }
}
