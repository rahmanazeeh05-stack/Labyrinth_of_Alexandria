package labyrinth.domain.engine;

import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Gem pick-up and the 5-life cap. */
class TurnEngineGemTest {

    private GameState game(int lives, List<Enemy> enemies, Gem... gems) {
        return new GameState(TestMazes.corridor(), new Hero(new Position(0, 1), lives),
                enemies, List.of(gems));
    }

    @Test
    void pickingUpAGemGivesALifeAndRemovesTheGem() {
        GameState state = game(3, List.of(), new Gem(new Position(1, 1)));
        TurnResult result = new TurnEngine(state).move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.GEM_COLLECTED), result.effects());
        assertEquals(4, state.getHero().getLives());
        assertTrue(state.getGems().isEmpty());
        assertEquals(1, state.getGemsCollected());
    }

    @Test
    void atFiveLivesTheGemIsStillTakenButGivesNoExtraLife() {
        GameState state = game(5, List.of(), new Gem(new Position(1, 1)));
        TurnResult result = new TurnEngine(state).move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.GEM_COLLECTED), result.effects());
        assertEquals(5, state.getHero().getLives());
        assertTrue(state.getGems().isEmpty());
        assertEquals(1, state.getGemsCollected());
    }

    @Test
    void fourLivesGoToFiveAndNoFurther() {
        GameState state = game(4, List.of(), new Gem(new Position(1, 1)), new Gem(new Position(2, 1)));
        TurnEngine engine = new TurnEngine(state);
        engine.move(Direction.RIGHT);
        engine.move(Direction.RIGHT);
        assertEquals(5, state.getHero().getLives());
        assertEquals(2, state.getGemsCollected());
    }

    @Test
    void walkingPastAGemWithoutStepOnItLeavesItThere() {
        GameState state = game(3, List.of(), new Gem(new Position(3, 1)));
        new TurnEngine(state).move(Direction.RIGHT);
        assertEquals(1, state.getGems().size());
        assertEquals(0, state.getGemsCollected());
    }

    @Test
    void gemAndEnemyOnTheSameCellStillCostsALife() {
        Position cell = new Position(1, 1);
        GameState state = game(3, List.of(new Enemy(cell)), new Gem(cell));
        TurnResult result = new TurnEngine(state).move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.GEM_COLLECTED, TurnEffect.LIFE_LOST_TO_ENEMY), result.effects());
        assertEquals(2, state.getHero().getLives());
    }

    @Test
    void oneLifeLeftWithGemAndEnemyStillLosesTheGame() {
        Position cell = new Position(1, 1);
        GameState state = game(1, List.of(new Enemy(cell)), new Gem(cell));
        TurnResult result = new TurnEngine(state).move(Direction.RIGHT);
        assertTrue(result.effects().contains(TurnEffect.LIFE_LOST_TO_ENEMY));
        assertTrue(result.effects().contains(TurnEffect.GAME_LOST));
        assertEquals(0, state.getHero().getLives());
        assertEquals(labyrinth.domain.model.GameStatus.LOST, state.getStatus());
    }

    @Test
    void aRefusedMoveDoesNotPickUpAnything() {
        GameState state = game(3, List.of(), new Gem(new Position(1, 1)));
        new TurnEngine(state).move(Direction.UP);
        assertEquals(1, state.getGems().size());
        assertEquals(0, state.getGemsCollected());
    }
}
