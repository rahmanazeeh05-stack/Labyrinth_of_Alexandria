package labyrinth.facade;

import java.util.Set;

/** Thrown when a game is started with a level that is not registered. Mapped to HTTP 400. */
public class UnknownLevelException extends RuntimeException {

    /**
     * Creates the exception for an unknown level.
     *
     * @param level the level that was requested
     * @param known the registered level ids
     */
    public UnknownLevelException(String level, Set<String> known) {
        super("Unknown level '" + level + "', known levels: " + known);
    }
}
