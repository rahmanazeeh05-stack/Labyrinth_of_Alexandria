package labyrinth.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import labyrinth.domain.adapter.TextMazeAdapter;
import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.engine.SeededRandom;
import labyrinth.domain.events.EventLogListener;
import labyrinth.domain.events.GameEvent;
import labyrinth.domain.events.GameEventListener;
import labyrinth.domain.events.SimpleEventPublisher;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.strategy.EnemyMovementStrategy;
import labyrinth.domain.strategy.GreedyChaseStrategy;
import labyrinth.domain.strategy.LevelStrategyFactory;
import labyrinth.domain.strategy.RandomWalkStrategy;
import labyrinth.domain.strategy.ShortestPathChaseStrategy;
import org.junit.jupiter.api.Test;

class ObserverAndStrategySwapTest {

    private static final String DRAWING = String.join("\n",
            "########",
            "#S.....#",
            "#..W...#",
            "#......#",
            "#.L..L.#",
            "#......#",
            "#.....E#",
            "########");

    private static Maze maze() {
        return new TextMazeAdapter(DRAWING).load();
    }

    @Test
    void publisherDeliversToEverySubscriberOnceAndStopsAfterUnsubscribe() {
        SimpleEventPublisher publisher = new SimpleEventPublisher();
        List<GameEvent> first = new ArrayList<>();
        GameEventListener a = first::add;
        List<GameEvent> second = new ArrayList<>();
        publisher.subscribe(a);
        publisher.subscribe(a);
        publisher.subscribe(second::add);
        GameEvent event = new GameEvent.GemCollected(1, 1, 3);
        publisher.publish(event);
        assertEquals(List.of(event), first);
        assertEquals(List.of(event), second);
        publisher.unsubscribe(a);
        publisher.publish(event);
        assertEquals(1, first.size());
        assertEquals(2, second.size());
    }

    @Test
    void drainReturnsOnlyEventsSinceTheLastDrain() {
        EventLogListener log = new EventLogListener();
        log.onEvent(new GameEvent.GemCollected(1, 1, 3));
        assertEquals(1, log.drain().size());
        assertTrue(log.drain().isEmpty());
        log.onEvent(new GameEvent.GemCollected(2, 2, 3));
        assertEquals(List.of(new GameEvent.GemCollected(2, 2, 3)), log.drain());
        assertEquals(2, log.events().size());
    }

    @Test
    void everyEventReportsItsClassNameAsType() {
        assertEquals("HeroMoved", new GameEvent.HeroMoved(1, new Position(1, 1)).type());
        assertEquals("LifeLost", new GameEvent.LifeLost(1, GameEvent.LifeLossCause.WELL, 2).type());
        assertEquals("GemSpawned", new GameEvent.GemSpawned(1, new Position(1, 1)).type());
        assertEquals("TeleportedThroughLoophole",
                new GameEvent.TeleportedThroughLoophole(1, new Position(1, 1)).type());
        assertEquals("EnemyMoved", new GameEvent.EnemyMoved(1, List.of()).type());
    }

    @Test
    void factoryRejectsUnknownBlankAndDuplicateLevels() {
        LevelStrategyFactory factory = LevelStrategyFactory.withDefaultLevels();
        assertThrows(IllegalArgumentException.class, () -> factory.level("INSANE"));
        assertThrows(IllegalArgumentException.class, () -> factory.register(" ", 1, new RandomWalkStrategy()));
        assertThrows(IllegalArgumentException.class, () -> factory.register("easy", 1, new RandomWalkStrategy()));
        assertThrows(IllegalArgumentException.class, () -> factory.register("X", -1, new RandomWalkStrategy()));
        assertEquals("MEDIUM", factory.level(" medium ").id());
    }

    @Test
    void defaultLevelsMapToTheDocumentedEnemyCounts() {
        LevelStrategyFactory factory = LevelStrategyFactory.withDefaultLevels();
        assertEquals(2, factory.level("EASY").enemyCount());
        assertEquals(3, factory.level("MEDIUM").enemyCount());
        assertEquals(4, factory.level("HARD").enemyCount());
    }

    @Test
    void everyStrategyOnlyStepsOntoEnemyPassableFreeCells() {
        Maze maze = maze();
        RandomSource random = new SeededRandom(7);
        Hero hero = new Hero(new Position(1, 1));
        List<EnemyMovementStrategy> strategies = List.of(
                new RandomWalkStrategy(), new GreedyChaseStrategy(), new ShortestPathChaseStrategy());
        for (EnemyMovementStrategy strategy : strategies) {
            Enemy enemy = new Enemy(new Position(5, 5));
            Position other = new Position(4, 3);
            for (int i = 0; i < 200; i++) {
                Position next = strategy.next(enemy, hero, maze, List.of(other), random);
                assertTrue(maze.typeAt(next).isEnemyPassable(), strategy + " stepped onto " + next);
                assertFalse(next.equals(other), strategy + " stepped onto another enemy");
                assertTrue(next.manhattanDistanceTo(enemy.getPosition()) <= 1, strategy + " jumped");
                enemy.moveTo(next);
            }
        }
    }
}
