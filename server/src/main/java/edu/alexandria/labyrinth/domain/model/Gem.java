package edu.alexandria.labyrinth.domain.model;

import java.util.Objects;

/**
 * A gem on the floor. Picking it up gives the hero one life.
 *
 * @param position where the gem is
 */
public record Gem(Position position) {

    /**
     * Makes sure the position is not null.
     *
     * @param position where the gem is
     */
    public Gem {
        Objects.requireNonNull(position);
    }
}
