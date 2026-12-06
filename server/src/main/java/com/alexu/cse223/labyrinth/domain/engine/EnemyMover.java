package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.GameState;

/**
 * Moves all the enemies by one cell. The engine calls it once per turn, in the "move enemies"
 * step. The movement strategies (easy, medium, hard) plug in here. An implementation must keep
 * the rules: no enemy enters a wall, well or loophole, and two enemies never share a cell.
 */
public interface EnemyMover {

    /** A mover that does nothing, so enemies stand still. Used until a strategy is plugged in. */
    EnemyMover STAND_STILL = (state, random) -> { };

    /**
     * Moves every enemy of the game one step.
     *
     * @param state the game, read the maze, hero and enemies from it
     * @param random the random numbers of this game, use it instead of Math.random()
     */
    void moveEnemies(GameState state, RandomSource random);
}
