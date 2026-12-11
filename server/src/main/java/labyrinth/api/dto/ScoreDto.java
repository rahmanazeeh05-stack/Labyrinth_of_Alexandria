package labyrinth.api.dto;

/**
 * The end-of-game score the spec requires (section 2.2): gems collected,
 * turns taken, lives remaining and elapsed time. The server is the only
 * source of these numbers; the client displays them as given.
 *
 * @param gemsCollected  gems the hero picked up during the whole game, including
 *                       gems picked up while already at the 5-life cap
 * @param turnsTaken     turns played; a refused move into a wall or off the grid
 *                       is not counted
 * @param livesRemaining lives left when the game ended, 0 for a LOST game
 * @param elapsedSeconds whole seconds from the start of the game to the turn that
 *                       ended it; the clock stops when the game ends
 */
public record ScoreDto(int gemsCollected, int turnsTaken, int livesRemaining, long elapsedSeconds) {
}
