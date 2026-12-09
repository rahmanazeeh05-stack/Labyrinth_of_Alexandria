package labyrinth.repository;

import java.util.List;
import java.util.Optional;

/** Read-only source of the mazes a game can be played on. */
public interface MazeRepository {

    /**
     * Lists every available maze in a stable order.
     *
     * @return the catalogue, never empty
     */
    List<MazeEntry> all();

    /**
     * Looks one maze up.
     *
     * @param id the maze id
     * @return the entry, or empty if the id is unknown
     */
    Optional<MazeEntry> find(String id);
}
