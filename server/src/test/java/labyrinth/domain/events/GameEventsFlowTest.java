package labyrinth.domain.events;

import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.creation.StandardInhabitantFactory;
import labyrinth.domain.engine.EnemyMover;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.engine.GemSpawner;
import labyrinth.domain.engine.SeededRandom;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Real sessions with the real engine: moves go in, events come out of the publisher. */
class GameEventsFlowTest {

    private final SimpleEventPublisher publisher = new SimpleEventPublisher();
    private final EventLogListener log = new EventLogListener();

    private static Maze corridor(String middle) {
        return TestMazes.of("########",
                            middle,
                            "########", "########", "########", "########", "########", "########");
    }

    private GameSession session(Maze maze) {
        publisher.subscribe(log);
        return new GameSessionBuilder().maze(maze).seed(1).enemyCount(0).gemProbability(0)
                .eventPublisher(publisher).build();
    }

    @Test
    void aWellGivesHeroMovedAndLifeLost() {
        GameSession session = session(corridor("#S.W..E#"));
        session.move(Direction.RIGHT);
        session.move(Direction.RIGHT); // onto the well, back to the entrance
        assertEquals(List.of(
                new GameEvent.HeroMoved(1, new Position(2, 1)),
                new GameEvent.HeroMoved(2, new Position(1, 1)),
                new GameEvent.LifeLost(2, GameEvent.LifeLossCause.WELL, 2)), log.events());
        assertNull(((GameEvent.LifeLost) log.events().get(2)).enemyIndex());
    }

    @Test
    void walkingIntoTheSecondEnemyReportsItsIndex() {
        publisher.subscribe(log);
        Maze maze = corridor("#S....E#");
        GameState state = new GameState(maze, new Hero(new Position(1, 1)),
                List.of(new Enemy(new Position(5, 1)), new Enemy(new Position(2, 1))), List.of());
        var random = new SeededRandom(1);
        ObservableGameEngine engine = new ObservableGameEngine(state,
                new GemSpawner(random, new StandardInhabitantFactory(), 0, 0),
                EnemyMover.STAND_STILL, random, publisher);
        engine.move(Direction.RIGHT); // onto enemy index 1 at (2,1), back to the entrance
        assertEquals(new GameEvent.LifeLost(1, GameEvent.LifeLossCause.ENEMY, 2, 1),
                log.events().stream()
                        .filter(e -> e instanceof GameEvent.LifeLost)
                        .findFirst().orElseThrow());
    }

    @Test
    void aRefusedMoveGivesNoEvent() {
        GameSession session = session(corridor("#S....E#"));
        session.move(Direction.LEFT); // wall
        assertEquals(List.of(), log.events());
    }

    @Test
    void reachingTheExitEndsWithGameEndedAndLaterMovesAddNothing() {
        GameSession session = session(corridor("#S....E#"));
        for (int i = 0; i < 5; i++) {
            session.move(Direction.RIGHT);
        }
        List<GameEvent> events = log.events();
        assertEquals(new GameEvent.GameEnded(5, GameStatus.WON), events.get(events.size() - 1));
        session.move(Direction.RIGHT); // refused, the game is over
        assertEquals(events.size(), log.events().size());
    }

    @Test
    void aLoopholeGivesATeleportEvent() {
        GameSession session = session(corridor("#S.L.LE#"));
        session.move(Direction.RIGHT);
        session.move(Direction.RIGHT); // onto the first loophole, sent to the second at (5,1)
        assertEquals(new GameEvent.TeleportedThroughLoophole(2, new Position(5, 1)), log.events().get(2));
    }

    @Test
    void aSpawnedGemAndItsPickupAreBothReported() {
        publisher.subscribe(log);
        GameSession session = new GameSessionBuilder().maze(corridor("#S....E#")).seed(3).enemyCount(0)
                .gemProbability(1.0).maxGems(1).eventPublisher(publisher).build();
        session.move(Direction.RIGHT);
        assertTrue(log.events().stream().anyMatch(e -> e instanceof GameEvent.GemSpawned));
        for (int i = 0; i < 3; i++) {
            session.move(Direction.RIGHT);
        }
        assertTrue(log.events().stream().anyMatch(e -> e instanceof GameEvent.GemCollected));
    }

    @Test
    void enemiesAreReportedEachTurn() {
        publisher.subscribe(log);
        GameSession session = new GameSessionBuilder().maze(TestMazes.open(10, 10)).seed(2).enemyCount(2)
                .gemProbability(0).eventPublisher(publisher).build();
        session.move(Direction.RIGHT);
        GameEvent.EnemyMoved moved = (GameEvent.EnemyMoved) log.events().stream()
                .filter(e -> e instanceof GameEvent.EnemyMoved).findFirst().orElseThrow();
        assertEquals(2, moved.positions().size());
    }

    @Test
    void aRestartKeepsTheListenersSubscribed() {
        publisher.subscribe(log);
        GameSessionBuilder builder = new GameSessionBuilder().maze(corridor("#S....E#")).seed(1).enemyCount(0)
                .gemProbability(0).eventPublisher(publisher);
        builder.build().move(Direction.RIGHT);
        builder.build().move(Direction.RIGHT); // a fresh game, the same publisher
        assertEquals(2, log.events().size());
        assertEquals(1, log.events().get(1).turn());
    }

    @Test
    void aGameWithoutAPublisherStillWorks() {
        GameSession session = new GameSessionBuilder().maze(corridor("#S....E#")).seed(1).enemyCount(0)
                .gemProbability(0).build();
        session.move(Direction.RIGHT);
        assertEquals(new Position(2, 1), session.getState().getHero().getPosition());
    }
}
