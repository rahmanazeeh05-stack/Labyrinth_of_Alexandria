package labyrinth.domain.events;

/** Someone who wants to hear about game events: the HUD, a log, later a minimap. */
public interface GameEventListener {

    /**
     * Called once for every event, in the order the events happened.
     *
     * @param event what happened, never null
     */
    void onEvent(GameEvent event);
}
