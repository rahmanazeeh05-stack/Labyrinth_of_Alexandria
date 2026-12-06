package edu.alexandria.labyrinth.domain.model;

import java.util.Objects;

/**
 * A collectable gem lying on a floor cell. Collecting it gives the hero one life
 * (up to {@link Hero#MAX_LIVES}).
 *
 * @param position where the gem lies, never {@code null}
 */
public record Gem(Position position) {

    /**
     * Creates a gem.
     *
     * @param position where the gem lies
     * @throws NullPointerException if {@code position} is {@code null}
     */
    public Gem {
        Objects.requireNonNull(position, "position");
    }
}
