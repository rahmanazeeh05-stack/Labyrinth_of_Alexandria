package labyrinth.domain.events;

/** The subject of the Observer pattern: listeners subscribe, the engine publishes. */
public interface GameEventPublisher {

    /**
     * Starts sending events to a listener. Subscribing the same listener twice has no effect.
     *
     * @param listener the listener to add
     * @throws NullPointerException if listener is null
     */
    void subscribe(GameEventListener listener);

    /**
     * Stops sending events to a listener. Does nothing if it was not subscribed.
     *
     * @param listener the listener to remove
     */
    void unsubscribe(GameEventListener listener);

    /**
     * Sends an event to every subscribed listener, in the order they subscribed.
     *
     * @param event the event to send
     * @throws NullPointerException if event is null
     */
    void publish(GameEvent event);
}
