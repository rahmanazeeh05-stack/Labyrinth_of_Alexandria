package labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class GameRegistryTest {

    private final GameRegistry registry = GameRegistry.getInstance();

    @BeforeEach
    void clean() {
        registry.reset();
    }

    @Test
    void sameInstanceAcrossThreads() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            List<Callable<GameRegistry>> tasks = new ArrayList<>();
            for (int i = 0; i < 50; i++) {
                tasks.add(GameRegistry::getInstance);
            }
            for (Future<GameRegistry> f : pool.invokeAll(tasks)) {
                assertSame(registry, f.get());
            }
        } finally {
            pool.shutdown();
        }
    }

    @Test
    void putFindRemoveRoundTrip() {
        PlayableGame game = stubGame(registry.nextGameId());
        registry.put(game);
        assertSame(game, registry.find(game.id()).orElseThrow());
        assertTrue(registry.remove(game.id()));
        assertTrue(registry.find(game.id()).isEmpty());
        assertFalse(registry.remove(game.id()));
    }

    @Test
    void gameIdsAreUniqueUnderConcurrency() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            List<Callable<String>> tasks = new ArrayList<>();
            for (int i = 0; i < 200; i++) {
                tasks.add(registry::nextGameId);
            }
            Set<String> ids = new HashSet<>();
            for (Future<String> f : pool.invokeAll(tasks)) {
                ids.add(f.get());
            }
            assertEquals(200, ids.size());
        } finally {
            pool.shutdown();
        }
    }

    @Test
    void resetRestartsNumberingAndClearsGames() {
        String first = registry.nextGameId();
        registry.put(stubGame(first));
        registry.reset();
        assertTrue(registry.find(first).isEmpty());
        assertEquals(first, registry.nextGameId());
        assertNotEquals(first, registry.nextGameId());
    }

    @Test
    void catalogueHasFourMazesAndAnswersMembership() {
        assertEquals(4, registry.mazes().size());
        assertTrue(registry.hasMaze("catacombs"));
        assertTrue(registry.findMaze("hall").isPresent());
        assertFalse(registry.hasMaze("missing"));
        assertTrue(registry.findMaze("missing").isEmpty());
    }

    private static PlayableGame stubGame(String id) {
        PlayableGame game = org.mockito.Mockito.mock(PlayableGame.class);
        org.mockito.Mockito.when(game.id()).thenReturn(id);
        return game;
    }
}
