package labyrinth.domain.events;

import labyrinth.domain.model.GameStatus;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SimpleEventPublisherTest {

    private final SimpleEventPublisher publisher = new SimpleEventPublisher();
    private final GameEvent event = new GameEvent.GameEnded(3, GameStatus.WON);

    @Test
    void everyListenerReceivesTheEventInTheOrderTheySubscribed() {
        List<String> calls = new ArrayList<>();
        publisher.subscribe(e -> calls.add("first"));
        publisher.subscribe(e -> calls.add("second"));
        publisher.publish(event);
        assertEquals(List.of("first", "second"), calls);
    }

    @Test
    void aNewListenerNeedsNoChangeInThePublisher() {
        // an anonymous listener written inside the test, nothing in production code is touched
        List<GameEvent> received = new ArrayList<>();
        publisher.subscribe(new GameEventListener() {
            @Override
            public void onEvent(GameEvent e) {
                received.add(e);
            }
        });
        publisher.publish(event);
        assertEquals(List.of(event), received);
    }

    @Test
    void subscribingTheSameListenerTwiceDeliversOnce() {
        List<GameEvent> received = new ArrayList<>();
        GameEventListener listener = received::add;
        publisher.subscribe(listener);
        publisher.subscribe(listener);
        publisher.publish(event);
        assertEquals(1, received.size());
    }

    @Test
    void anUnsubscribedListenerHearsNothing() {
        List<GameEvent> received = new ArrayList<>();
        GameEventListener listener = received::add;
        publisher.subscribe(listener);
        publisher.unsubscribe(listener);
        publisher.publish(event);
        assertEquals(0, received.size());
    }

    @Test
    void unsubscribingAnUnknownListenerIsHarmless() {
        publisher.unsubscribe(e -> { });
        publisher.publish(event);
    }

    @Test
    void aListenerMayUnsubscribeItselfWhileItIsCalled() {
        List<String> calls = new ArrayList<>();
        GameEventListener[] self = new GameEventListener[1];
        self[0] = e -> {
            calls.add("once");
            publisher.unsubscribe(self[0]);
        };
        publisher.subscribe(self[0]);
        publisher.subscribe(e -> calls.add("other"));
        publisher.publish(event);
        publisher.publish(event);
        assertEquals(List.of("once", "other", "other"), calls);
    }

    @Test
    void rejectsNulls() {
        assertThrows(NullPointerException.class, () -> publisher.subscribe(null));
        assertThrows(NullPointerException.class, () -> publisher.publish(null));
    }
}
