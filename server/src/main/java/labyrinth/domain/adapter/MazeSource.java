package labyrinth.domain.adapter;

import labyrinth.domain.model.InvalidMazeException;
import labyrinth.domain.model.Maze;

/**
 * Anything that can give a Maze (Adapter pattern: the target interface). The rest of the game
 * asks a MazeSource and never knows if the maze came from JSON, text or somewhere else.
 */
public interface MazeSource {

    /**
     * Reads the maze. This only checks the FORMAT (known symbols, same row length). The rules
     * of a playable maze (size, one entrance, reachable exit) are checked later by MazeValidator.
     *
     * @return a new maze
     * @throws InvalidMazeException if the data cannot be read as a maze, with the list of problems
     */
    Maze load();
}
