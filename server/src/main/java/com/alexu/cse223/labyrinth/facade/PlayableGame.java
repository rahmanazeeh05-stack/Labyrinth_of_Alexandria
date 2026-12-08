package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.api.dto.GameStateDto;
import com.alexu.cse223.labyrinth.api.dto.HudDto;
import com.alexu.cse223.labyrinth.domain.model.Direction;

/**
 * What the facade and registry need from one live game. The stub game
 * implements it today; an adapter around the real engine implements it
 * tomorrow, so neither the facade nor the registry changes when the engine
 * arrives.
 */
public interface PlayableGame {

    /**
     * Identifier of this game.
     *
     * @return the id used in every API path
     */
    String id();

    /**
     * Plays one turn.
     *
     * @param d direction the hero tries to move
     * @throws IllegalMoveException if the move hits a wall or leaves the grid
     * @throws GameFinishedException if the game is already WON or LOST
     */
    void move(Direction d);

    /** Puts the game back to its initial state, keeping id, maze and level. */
    void reset();

    /**
     * Snapshot of the current state, including the events of the last turn.
     *
     * @return the state as sent to the client
     */
    GameStateDto toDto();

    /**
     * HUD values of the current state.
     *
     * @return lives, position, turn, gems, level and bearing
     */
    HudDto toHud();
}
