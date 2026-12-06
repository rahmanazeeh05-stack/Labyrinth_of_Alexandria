package com.alexu.cse223.labyrinth.domain.engine;

/** What happened to a move request. Only MOVED uses up a turn. */
public enum MoveOutcome {
    /** The hero moved one cell and the turn was played. */
    MOVED,
    /** The next cell is a wall. Nothing changed and no turn was used. */
    BLOCKED_BY_WALL,
    /** The next cell is outside the maze. Nothing changed and no turn was used. */
    OFF_GRID,
    /** The game was already WON or LOST, so the move was refused. Nothing changed. */
    GAME_FINISHED
}
