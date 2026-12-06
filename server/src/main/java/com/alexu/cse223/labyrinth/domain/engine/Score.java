package com.alexu.cse223.labyrinth.domain.engine;

/**
 * The numbers shown at the end of a game.
 *
 * @param gemsCollected gems the hero picked up, also those picked up at 5 lives
 * @param turns turns played, a refused move is not a turn
 * @param livesRemaining lives left, 0 if the game was lost
 * @param elapsedSeconds seconds from the start of the game to now, or to its end if it is over
 */
public record Score(int gemsCollected, int turns, int livesRemaining, long elapsedSeconds) {
}
