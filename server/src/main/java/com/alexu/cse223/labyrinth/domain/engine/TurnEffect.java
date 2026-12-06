package com.alexu.cse223.labyrinth.domain.engine;

/**
 * Things that can happen during one accepted turn, in the order they happened. Later the
 * events package turns these into domain events for the HUD.
 */
public enum TurnEffect {
    /** The hero stepped into a well, lost a life and went back to the entrance. */
    LIFE_LOST_TO_WELL,
    /** The hero and an enemy met, she lost a life and went back to the entrance. */
    LIFE_LOST_TO_ENEMY,
    /** The hero stepped on a loophole and was sent to its partner. No life lost. */
    TELEPORTED,
    /** The hero stepped on an exit. The game is WON. */
    REACHED_EXIT,
    /** The hero picked up a gem and the gem is gone. She gains a life unless she already has 5. */
    GEM_COLLECTED,
    /** A new gem appeared on a free floor cell at the end of the turn. */
    GEM_SPAWNED,
    /** The hero has no lives left. The game is LOST. */
    GAME_LOST
}
