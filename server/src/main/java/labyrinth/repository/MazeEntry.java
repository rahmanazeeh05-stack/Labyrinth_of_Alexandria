package labyrinth.repository;

import labyrinth.domain.model.Maze;

/**
 * One maze in the catalogue.
 *
 * @param id identifier clients pass as mazeId
 * @param name human-readable name
 * @param maze the loaded and validated maze
 */
public record MazeEntry(String id, String name, Maze maze) {
}
