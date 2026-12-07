package labyrinth.domain.events;

import java.util.Objects;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * The normal publisher. It keeps its listeners in a list that is safe to change while an event
 * is being sent, so a listener may unsubscribe itself inside onEvent. A listener that throws
 * stops the rest of that publish call: errors are not hidden.
 */
public final class SimpleEventPublisher implements GameEventPublisher {

    private final CopyOnWriteArrayList<GameEventListener> listeners = new CopyOnWriteArrayList<>();

    /**
     * Creates a publisher with no listeners.
     */
    public SimpleEventPublisher() {
    }

    @Override
    public void subscribe(GameEventListener listener) {
        Objects.requireNonNull(listener);
        listeners.addIfAbsent(listener);
    }

    @Override
    public void unsubscribe(GameEventListener listener) {
        listeners.remove(listener);
    }

    @Override
    public void publish(GameEvent event) {
        Objects.requireNonNull(event);
        for (GameEventListener listener : listeners) {
            listener.onEvent(event);
        }
    }
}
