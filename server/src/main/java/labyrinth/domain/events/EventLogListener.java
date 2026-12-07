package labyrinth.domain.events;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * A listener that remembers every event. The facade uses drain() after a move to put "the
 * events of this turn" in the response, and tests use events() to check what was published.
 */
public final class EventLogListener implements GameEventListener {

    private final List<GameEvent> all = new ArrayList<>();
    private int drained = 0;

    /**
     * Creates an empty log.
     */
    public EventLogListener() {
    }

    @Override
    public synchronized void onEvent(GameEvent event) {
        all.add(Objects.requireNonNull(event));
    }

    /**
     * Gives every event received so far.
     *
     * @return a copy of the whole history, oldest first
     */
    public synchronized List<GameEvent> events() {
        return List.copyOf(all);
    }

    /**
     * Gives the events that arrived since the last call and marks them as taken. The history
     * returned by events() is not changed.
     *
     * @return the new events, oldest first, empty if nothing happened since the last call
     */
    public synchronized List<GameEvent> drain() {
        List<GameEvent> fresh = List.copyOf(all.subList(drained, all.size()));
        drained = all.size();
        return fresh;
    }
}
