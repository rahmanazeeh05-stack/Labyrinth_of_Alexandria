package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.api.dto.MazeSummaryDto;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * The one store of live games and the maze catalogue. This is the GoF
 * Singleton: the constructor is private and the class itself guarantees a
 * single instance through the initialization-on-demand holder idiom, which is
 * thread-safe without explicit locking. Spring receives the same instance
 * through a bean method that returns {@link #getInstance()}.
 */
public final class GameRegistry {

    private static final class Holder {
        private static final GameRegistry INSTANCE = new GameRegistry();
    }

    private final Map<String, PlayableGame> games = new ConcurrentHashMap<>();
    private final AtomicLong nextId = new AtomicLong(1);
    private final List<MazeSummaryDto> mazes = List.of(
            new MazeSummaryDto("catacomb-1", "Kom El-Shoqafa Gallery", 10, 10),
            new MazeSummaryDto("catacomb-2", "Rotunda Shafts", 10, 10));

    private GameRegistry() {
    }

    /**
     * Returns the single registry.
     *
     * @return the same instance on every call from every thread
     */
    public static GameRegistry getInstance() {
        return Holder.INSTANCE;
    }

    /**
     * Reserves the next game id.
     *
     * @return a unique id such as g1, g2, ...
     */
    public String nextGameId() {
        return "g" + nextId.getAndIncrement();
    }

    /**
     * Stores a game under its own id, replacing any game with that id.
     *
     * @param game the game to keep
     */
    public void put(PlayableGame game) {
        games.put(game.id(), game);
    }

    /**
     * Looks a game up.
     *
     * @param id the game id
     * @return the game, or empty if the id is unknown
     */
    public Optional<PlayableGame> find(String id) {
        return Optional.ofNullable(games.get(id));
    }

    /**
     * Removes a game.
     *
     * @param id the game id
     * @return true if a game was removed, false if the id was unknown
     */
    public boolean remove(String id) {
        return games.remove(id) != null;
    }

    /**
     * The maze catalogue.
     *
     * @return the available mazes, never empty
     */
    public List<MazeSummaryDto> mazes() {
        return mazes;
    }

    /**
     * Tells whether a maze id is in the catalogue.
     *
     * @param mazeId the id to check
     * @return true if a maze with that id exists
     */
    public boolean hasMaze(String mazeId) {
        return mazes.stream().anyMatch(m -> m.id().equals(mazeId));
    }

    /** Forgets all games and restarts id numbering. For tests only. */
    void reset() {
        games.clear();
        nextId.set(1);
    }
}
