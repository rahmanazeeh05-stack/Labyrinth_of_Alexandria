package labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.List;
import labyrinth.api.dto.GameStateDto;
import labyrinth.domain.model.Direction;
import labyrinth.domain.strategy.LevelStrategyFactory;
import labyrinth.domain.strategy.RandomWalkStrategy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class GameFacadeTest {

    private GameRegistry registry;
    private GameFacade facade;

    @BeforeEach
    void setUp() {
        registry = GameRegistry.getInstance();
        registry.reset();
        facade = new GameFacade(registry, LevelStrategyFactory.withDefaultLevels());
    }

    @Test
    void catalogueListsTheFourBundledMazes() {
        var ids = facade.listMazes().stream().map(m -> m.id()).toList();
        assertEquals(List.of("catacombs", "hall", "serapeum", "necropolis"), ids);
        assertEquals(12, facade.listMazes().get(0).width());
        assertEquals(9, facade.listMazes().get(0).height());
    }

    @Test
    void levelsAreListedInRegistrationOrder() {
        assertEquals(List.of("EASY", "MEDIUM", "HARD"), facade.listLevels());
    }

    @Test
    void aFourthLevelNeedsOnlyARegistration() {
        LevelStrategyFactory four = LevelStrategyFactory.withDefaultLevels()
                .register("NIGHTMARE", 5, new labyrinth.domain.strategy.ShortestPathChaseStrategy());
        GameFacade bigger = new GameFacade(registry, four);
        assertEquals(List.of("EASY", "MEDIUM", "HARD", "NIGHTMARE"), bigger.listLevels());
        GameStateDto s = bigger.startGame("jana", "catacombs", "nightmare", 5L);
        assertEquals("NIGHTMARE", s.level());
        assertEquals(5, s.enemies().size());
    }

    @ParameterizedTest
    @CsvSource({"EASY,2", "MEDIUM,3", "HARD,4", "easy,2"})
    void levelDecidesTheNumberOfEnemies(String level, int enemies) {
        GameStateDto s = facade.startGame("jana", "catacombs", level, 5L);
        assertEquals(enemies, s.enemies().size());
        assertEquals(level.toUpperCase(), s.level());
        assertEquals("IN_PROGRESS", s.status());
        assertEquals(3, s.hero().lives());
    }

    @Test
    void bothMazeFormatsCanBeStarted() {
        GameStateDto text = facade.startGame("a", "catacombs", "EASY", 1L);
        GameStateDto json = facade.startGame("a", "hall", "EASY", 1L);
        assertEquals(12, text.width());
        assertEquals(10, json.width());
        assertNotEquals(text.gameId(), json.gameId());
    }

    @Test
    void startRejectsUnknownMazeAndUnknownLevel() {
        assertThrows(MazeNotFoundException.class, () -> facade.startGame("a", "nope", "EASY", null));
        assertThrows(UnknownLevelException.class, () -> facade.startGame("a", "hall", "INSANE", null));
    }

    @Test
    void aNewlyRegisteredLevelWorksWithoutChangingAnyClass() {
        LevelStrategyFactory levels = LevelStrategyFactory.withDefaultLevels()
                .register("NIGHTMARE", 5, new RandomWalkStrategy());
        GameFacade extended = new GameFacade(registry, levels);
        assertEquals(5, extended.startGame("a", "hall", "nightmare", 3L).enemies().size());
    }

    @Test
    void sameSeedAndSameMovesGiveIdenticalStates() {
        String a = facade.startGame("a", "catacombs", "HARD", 99L).gameId();
        String b = facade.startGame("b", "catacombs", "HARD", 99L).gameId();
        Direction[] moves = {Direction.RIGHT, Direction.RIGHT, Direction.DOWN, Direction.LEFT,
                Direction.DOWN, Direction.RIGHT, Direction.RIGHT, Direction.RIGHT};
        for (Direction d : moves) {
            List<Object> outcomes = new ArrayList<>();
            outcomes.add(tryMove(a, d));
            outcomes.add(tryMove(b, d));
            assertEquals(outcomes.get(0) == null, outcomes.get(1) == null);
        }
        GameStateDto x = facade.getGame(a);
        GameStateDto y = facade.getGame(b);
        assertEquals(x.hero(), y.hero());
        assertEquals(x.enemies(), y.enemies());
        assertEquals(x.gems(), y.gems());
        assertEquals(x.events(), y.events());
        assertEquals(x.hud(), y.hud());
        assertEquals(x.status(), y.status());
    }

    private Object tryMove(String id, Direction d) {
        try {
            return facade.move(id, d);
        } catch (IllegalMoveException | GameFinishedException e) {
            return null;
        }
    }

    @Test
    void moveHudRestartAndGetDelegateToTheStoredGame() {
        PlayableGame stored = mock(PlayableGame.class);
        GameStateDto state = facade.startGame("a", "hall", "EASY", 1L);
        when(stored.id()).thenReturn("gX");
        when(stored.toDto()).thenReturn(state);
        when(stored.toHud()).thenReturn(state.hud());
        registry.put(stored);

        assertSame(state, facade.move("gX", Direction.DOWN));
        verify(stored).move(Direction.DOWN);
        assertSame(state.hud(), facade.getHud("gX"));
        assertSame(state, facade.restart("gX"));
        verify(stored).reset();
        assertSame(state, facade.getGame("gX"));
    }

    @Test
    void facadeLetsGameExceptionsThrough() {
        PlayableGame stored = mock(PlayableGame.class);
        when(stored.id()).thenReturn("gY");
        org.mockito.Mockito.doThrow(new GameFinishedException("gY")).when(stored).move(Direction.UP);
        registry.put(stored);
        assertThrows(GameFinishedException.class, () -> facade.move("gY", Direction.UP));
    }

    @Test
    void restartKeepsTheIdAndClearsTheTurnCounter() {
        String id = facade.startGame("a", "catacombs", "EASY", 4L).gameId();
        facade.move(id, Direction.RIGHT);
        GameStateDto s = facade.restart(id);
        assertEquals(id, s.gameId());
        assertEquals(0, s.turn());
        assertTrue(s.events().isEmpty());
        assertEquals(1, s.hero().x());
    }

    @Test
    void unknownIdsAreRejectedEverywhere() {
        assertThrows(GameNotFoundException.class, () -> facade.move("nope", Direction.UP));
        assertThrows(GameNotFoundException.class, () -> facade.getHud("nope"));
        assertThrows(GameNotFoundException.class, () -> facade.restart("nope"));
        assertThrows(GameNotFoundException.class, () -> facade.getGame("nope"));
        assertThrows(GameNotFoundException.class, () -> facade.delete("nope"));
    }

    @Test
    void deleteRemovesTheGame() {
        String id = facade.startGame("a", "hall", "EASY", 1L).gameId();
        facade.delete(id);
        assertThrows(GameNotFoundException.class, () -> facade.getGame(id));
    }
}
