package com.alexu.cse223.labyrinth.domain.model;

import java.util.Objects;

/**
 * A gem lying on a floor cell. When the hero steps on it she gains one life (up to 5) and the
 * gem disappears. Two gems on the same position are equal.
 *
 * @param position the cell the gem lies on
 */
public record Gem(Position position) {

    /**
     * Creates a gem.
     *
     * @param position the cell the gem lies on
     * @throws NullPointerException if position is null
     */
    public Gem {
        Objects.requireNonNull(position);
    }
}
