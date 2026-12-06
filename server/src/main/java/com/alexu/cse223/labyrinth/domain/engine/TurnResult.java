package com.alexu.cse223.labyrinth.domain.engine;

import java.util.List;
import java.util.Objects;

/**
 * The answer to one move request: what happened to the move and, if it was played, the
 * effects it caused.
 *
 * @param outcome whether the move was played or why it was refused
 * @param effects the effects of the turn in order, empty if nothing special happened
 *                (always empty when the move was refused)
 */
public record TurnResult(MoveOutcome outcome, List<TurnEffect> effects) {

    /**
     * Creates a result. The list is copied, so the result cannot be changed afterwards.
     *
     * @param outcome whether the move was played or why it was refused
     * @param effects the effects of the turn
     * @throws NullPointerException if outcome or effects is null
     */
    public TurnResult {
        Objects.requireNonNull(outcome);
        effects = List.copyOf(effects);
    }

    /**
     * Tells if the move was played.
     *
     * @return true only for MOVED, false for every refused move
     */
    public boolean wasPlayed() {
        return outcome == MoveOutcome.MOVED;
    }
}
