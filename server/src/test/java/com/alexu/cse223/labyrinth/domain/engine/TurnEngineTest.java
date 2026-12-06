package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameState;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TurnEngineTest {

    private GameState state;
    private TurnEngine engine;

    // Starts a game with the hero on the entrance, 3 lives and the given enemies.
    private void start(Maze maze, Enemy... enemies) {
        start(maze, 3, enemies);
    }

    private void start(Maze maze, int lives, Enemy... enemies) {
        Position entrance = maze.entrance().get();
        state = new GameState(maze, new Hero(entrance, lives), List.of(enemies), List.of());
        engine = new TurnEngine(state);
    }

    private Position heroAt() {
        return state.getHero().getPosition();
    }

    // ---- legal and illegal moves ----

    @Test
    void legalMoveMovesOneCellAndCountsATurn() {
        start(TestMazes.corridor());
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(MoveOutcome.MOVED, result.outcome());
        assertTrue(result.wasPlayed());
        assertTrue(result.effects().isEmpty());
        assertEquals(new Position(1, 1), heroAt());
        assertEquals(1, state.getTurn());
    }

    @Test
    void moveIntoWallIsRefusedAndDoesNotCountATurn() {
        start(TestMazes.corridor());
        TurnResult result = engine.move(Direction.UP);
        assertEquals(MoveOutcome.BLOCKED_BY_WALL, result.outcome());
        assertEquals(new Position(0, 1), heroAt());
        assertEquals(0, state.getTurn());
    }

    @Test
    void moveOffTheGridIsRefusedOnEveryEdge() {
        // the hero stands on the entrance S, in a different corner each time
        start(TestMazes.of("S.", ".E"));      // top-left
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.UP).outcome());
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.LEFT).outcome());
        start(TestMazes.of(".S", "E."));      // top-right
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.UP).outcome());
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.RIGHT).outcome());
        start(TestMazes.of("E.", "S."));      // bottom-left
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.DOWN).outcome());
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.LEFT).outcome());
        start(TestMazes.of("E.", ".S"));      // bottom-right
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.DOWN).outcome());
        assertEquals(MoveOutcome.OFF_GRID, engine.move(Direction.RIGHT).outcome());
        assertEquals(0, state.getTurn());
        assertEquals(new Position(1, 1), heroAt());
    }

    @Test
    void refusedMovesChangeNothingAtAll() {
        start(TestMazes.corridor());
        engine.move(Direction.UP);
        engine.move(Direction.DOWN);
        assertEquals(3, state.getHero().getLives());
        assertEquals(GameStatus.IN_PROGRESS, state.getStatus());
        assertEquals(0, state.getTurn());
    }

    @Test
    void nullDirectionIsAProgrammingErrorAndThrows() {
        start(TestMazes.corridor());
        assertThrows(NullPointerException.class, () -> engine.move(null));
    }

    @Test
    void mazeWithoutEntranceCannotStartAnEngine() {
        Maze noEntrance = TestMazes.of("..E");
        GameState bad = new GameState(noEntrance, new Hero(new Position(0, 0)), List.of(), List.of());
        assertThrows(IllegalArgumentException.class, () -> new TurnEngine(bad));
    }

    // ---- well ----

    @Test
    void wellCostsOneLifeAndSendsHeroBackToEntrance() {
        start(TestMazes.withWell());
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.RIGHT); // onto the well
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_WELL), result.effects());
        assertEquals(2, state.getHero().getLives());
        assertEquals(new Position(0, 1), heroAt());
        assertEquals(GameStatus.IN_PROGRESS, state.getStatus());
        assertEquals(2, state.getTurn()); // the well turn still counts
    }

    @Test
    void wellOnTheLastLifeLosesTheGame() {
        start(TestMazes.withWell(), 1);
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_WELL, TurnEffect.GAME_LOST), result.effects());
        assertEquals(0, state.getHero().getLives());
        assertEquals(GameStatus.LOST, state.getStatus());
    }

    @Test
    void heroCanFallInTheSameWellAgainAndAgain() {
        start(TestMazes.withWell());
        for (int i = 0; i < 2; i++) {
            engine.move(Direction.RIGHT);
            engine.move(Direction.RIGHT);
        }
        assertEquals(1, state.getHero().getLives());
        assertEquals(GameStatus.IN_PROGRESS, state.getStatus());
    }

    // ---- loophole ----

    @Test
    void loopholeTeleportsToThePartnerWithoutLosingALife() {
        start(TestMazes.of("S.L.#.L.E"));
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.RIGHT); // onto the first loophole (2,0)
        assertEquals(List.of(TurnEffect.TELEPORTED), result.effects());
        assertEquals(new Position(6, 0), heroAt());
        assertEquals(3, state.getHero().getLives());
    }

    @Test
    void arrivingOnThePartnerDoesNotTeleportBackRightAway() {
        start(TestMazes.of("S.L.#.L.E"));
        engine.move(Direction.RIGHT);
        engine.move(Direction.RIGHT);
        // she stands on the partner (6,0). Nothing more happened in that turn.
        assertEquals(new Position(6, 0), heroAt());
        assertEquals(2, state.getTurn());
        // walking away works normally
        TurnResult next = engine.move(Direction.RIGHT);
        assertTrue(next.effects().isEmpty());
        assertEquals(new Position(7, 0), heroAt());
    }

    @Test
    void steppingOnALoopholeAgainLaterTeleportsAgain() {
        start(TestMazes.of("S.L.#.L.E"));
        engine.move(Direction.RIGHT);
        engine.move(Direction.RIGHT);           // teleported to (6,0)
        engine.move(Direction.RIGHT);           // (7,0)
        engine.move(Direction.LEFT);            // back onto (6,0): she steps on it, so it works
        assertEquals(new Position(2, 0), heroAt());
    }

    @Test
    void loopholeWithoutPartnerBehavesLikeFloor() {
        start(TestMazes.of("SL..E")); // only one loophole
        TurnResult result = engine.move(Direction.RIGHT);
        assertTrue(result.effects().isEmpty());
        assertEquals(new Position(1, 0), heroAt());
    }

    // ---- exit, win, lose, finished game ----

    @Test
    void steppingOnTheExitWinsTheGame() {
        start(TestMazes.corridor());
        engine.move(Direction.RIGHT);
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(), result.effects());
        TurnResult last = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.REACHED_EXIT), last.effects());
        assertEquals(GameStatus.WON, state.getStatus());
        assertEquals(4, state.getTurn());
    }

    @Test
    void afterWinningNoMoveIsAccepted() {
        start(TestMazes.of("SE"));
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.LEFT);
        assertEquals(MoveOutcome.GAME_FINISHED, result.outcome());
        assertEquals(new Position(1, 0), heroAt());
        assertEquals(1, state.getTurn());
        assertEquals(GameStatus.WON, state.getStatus());
    }

    @Test
    void afterLosingNoMoveIsAccepted() {
        start(TestMazes.withWell(), 1);
        engine.move(Direction.RIGHT);
        engine.move(Direction.RIGHT);
        int turns = state.getTurn();
        for (Direction d : Direction.values()) {
            assertEquals(MoveOutcome.GAME_FINISHED, engine.move(d).outcome());
        }
        assertEquals(turns, state.getTurn());
        assertEquals(GameStatus.LOST, state.getStatus());
        assertEquals(0, state.getHero().getLives());
    }

    // ---- enemy contact ----

    @Test
    void walkingIntoAnEnemyCostsALifeAndSendsHeroBack() {
        start(TestMazes.corridor(), new Enemy(new Position(2, 1)));
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_ENEMY), result.effects());
        assertEquals(2, state.getHero().getLives());
        assertEquals(new Position(0, 1), heroAt());
    }

    @Test
    void enemyContactOnTheLastLifeLosesTheGame() {
        start(TestMazes.corridor(), 1, new Enemy(new Position(1, 1)));
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_ENEMY, TurnEffect.GAME_LOST), result.effects());
        assertEquals(GameStatus.LOST, state.getStatus());
    }

    @Test
    void enemyWaitingOnTheEntranceDoesNotCostASecondLifeAfterAWell() {
        // the enemy stands on the entrance, the hero falls in the well and returns there
        start(TestMazes.withWell(), new Enemy(new Position(0, 1)));
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_WELL), result.effects());
        assertEquals(2, state.getHero().getLives());
    }

    @Test
    void enemyStandingOnTheExitDoesNotStopTheWin() {
        start(TestMazes.of("SE"), new Enemy(new Position(1, 0)));
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.REACHED_EXIT), result.effects());
        assertEquals(GameStatus.WON, state.getStatus());
        assertEquals(3, state.getHero().getLives());
    }

    @Test
    void enemyElsewhereChangesNothing() {
        start(TestMazes.corridor(), new Enemy(new Position(3, 1)));
        TurnResult result = engine.move(Direction.RIGHT);
        assertTrue(result.effects().isEmpty());
        assertEquals(3, state.getHero().getLives());
    }
}
