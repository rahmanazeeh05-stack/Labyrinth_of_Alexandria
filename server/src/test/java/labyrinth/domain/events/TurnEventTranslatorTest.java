package labyrinth.domain.events;

import labyrinth.domain.engine.TurnEffect;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class TurnEventTranslatorTest {

    private final TurnEventTranslator translator = new TurnEventTranslator();
    private final Maze maze = TestMazes.open(8, 8);

    private GameState state(List<Enemy> enemies, List<Gem> gems) {
        GameState state = new GameState(maze, new Hero(new Position(2, 2)), enemies, gems);
        state.nextTurn();
        state.nextTurn();
        state.nextTurn(); // turn 3
        return state;
    }

    @Test
    void aQuietTurnGivesOnlyTheHeroMove() {
        List<GameEvent> events = translator.translate(state(List.of(), List.of()), List.of());
        assertEquals(List.of(new GameEvent.HeroMoved(3, new Position(2, 2))), events);
    }

    @Test
    void aWellGivesALifeLostEventWithItsCauseAndNoEnemyIndex() {
        List<GameEvent> events = translator.translate(state(List.of(), List.of()), List.of(TurnEffect.LIFE_LOST_TO_WELL));
        assertEquals(new GameEvent.LifeLost(3, GameEvent.LifeLossCause.WELL, 3, null), events.get(1));
        assertNull(((GameEvent.LifeLost) events.get(1)).enemyIndex());
    }

    @Test
    void anEnemyGivesALifeLostEventWithItsCauseAndEnemyIndex() {
        List<GameEvent> events = translator.translate(state(List.of(), List.of()), List.of(TurnEffect.LIFE_LOST_TO_ENEMY), 1);
        assertEquals(new GameEvent.LifeLost(3, GameEvent.LifeLossCause.ENEMY, 3, 1), events.get(1));
        assertEquals(1, ((GameEvent.LifeLost) events.get(1)).enemyIndex());
    }

    @Test
    void aLoopholeGivesATeleportEventAtTheDestination() {
        List<GameEvent> events = translator.translate(state(List.of(), List.of()), List.of(TurnEffect.TELEPORTED));
        assertEquals(new GameEvent.TeleportedThroughLoophole(3, new Position(2, 2)), events.get(1));
    }

    @Test
    void aSpawnedGemIsTheNewestGemOnTheBoard() {
        GameState state = state(List.of(), List.of(new Gem(new Position(1, 1)), new Gem(new Position(5, 4))));
        List<GameEvent> events = translator.translate(state, List.of(TurnEffect.GEM_SPAWNED));
        assertEquals(new GameEvent.GemSpawned(3, new Position(5, 4)), events.get(1));
    }

    @Test
    void aCollectedGemReportsTheTotal() {
        GameState state = state(List.of(), List.of());
        state.recordGemCollected();
        state.recordGemCollected();
        List<GameEvent> events = translator.translate(state, List.of(TurnEffect.GEM_COLLECTED));
        assertEquals(new GameEvent.GemCollected(3, 2, 3), events.get(1));
    }

    @Test
    void enemiesAreReportedAfterTheEffects() {
        GameState state = state(List.of(new Enemy(new Position(4, 4)), new Enemy(new Position(6, 1))), List.of());
        List<GameEvent> events = translator.translate(state, List.of(TurnEffect.LIFE_LOST_TO_WELL));
        assertEquals(3, events.size());
        assertEquals(new GameEvent.EnemyMoved(3, List.of(new Position(4, 4), new Position(6, 1))), events.get(2));
    }

    @Test
    void aFinishedGameEndsWithGameEndedAndNeverRepeatsTheExitOrLossEffect() {
        GameState state = state(List.of(), List.of());
        state.setStatus(GameStatus.LOST);
        List<GameEvent> events = translator.translate(state,
                List.of(TurnEffect.LIFE_LOST_TO_WELL, TurnEffect.GAME_LOST));
        assertEquals(3, events.size());
        assertEquals(new GameEvent.GameEnded(3, GameStatus.LOST), events.get(2));
    }

    @Test
    void reachingTheExitGivesHeroMovedThenGameEndedWon() {
        GameState state = state(List.of(), List.of());
        state.setStatus(GameStatus.WON);
        List<GameEvent> events = translator.translate(state, List.of(TurnEffect.REACHED_EXIT));
        assertEquals(List.of(new GameEvent.HeroMoved(3, new Position(2, 2)),
                             new GameEvent.GameEnded(3, GameStatus.WON)), events);
    }
}
