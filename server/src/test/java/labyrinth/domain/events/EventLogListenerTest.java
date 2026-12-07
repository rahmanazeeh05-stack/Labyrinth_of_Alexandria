package labyrinth.domain.events;

import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EventLogListenerTest {

    private final GameEvent moved = new GameEvent.HeroMoved(1, new Position(2, 1));
    private final GameEvent ended = new GameEvent.GameEnded(2, GameStatus.LOST);

    @Test
    void remembersEveryEventInOrder() {
        EventLogListener log = new EventLogListener();
        log.onEvent(moved);
        log.onEvent(ended);
        assertEquals(List.of(moved, ended), log.events());
    }

    @Test
    void drainGivesOnlyTheEventsSinceTheLastDrain() {
        EventLogListener log = new EventLogListener();
        log.onEvent(moved);
        assertEquals(List.of(moved), log.drain());
        assertEquals(List.of(), log.drain());
        log.onEvent(ended);
        assertEquals(List.of(ended), log.drain());
    }

    @Test
    void drainDoesNotEraseTheHistory() {
        EventLogListener log = new EventLogListener();
        log.onEvent(moved);
        log.drain();
        assertEquals(List.of(moved), log.events());
    }

    @Test
    void rejectsNull() {
        assertThrows(NullPointerException.class, () -> new EventLogListener().onEvent(null));
    }

    @Test
    void eventsKnowTheirTypeNameAndTurnForTheJsonContract() {
        assertEquals("HeroMoved", moved.type());
        assertEquals(1, moved.turn());
        assertEquals("GameEnded", ended.type());
    }
}
