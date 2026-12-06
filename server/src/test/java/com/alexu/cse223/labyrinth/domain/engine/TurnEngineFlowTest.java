package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameState;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.MazeValidator;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static com.alexu.cse223.labyrinth.domain.model.Direction.DOWN;
import static com.alexu.cse223.labyrinth.domain.model.Direction.LEFT;
import static com.alexu.cse223.labyrinth.domain.model.Direction.RIGHT;
import static com.alexu.cse223.labyrinth.domain.model.Direction.UP;
import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * Higher-level tests: whole games played move by move. The real maze, validator, state and
 * engine work together, nothing is faked.
 */
class TurnEngineFlowTest {

    // The direct way along the top row goes through the well at (3,1).
    // The safe way is: down 2, right 7 along row 3, up 2 to the exit at (8,1).
    private static final Maze WELL_MAZE = TestMazes.of(
            "##########",
            "#S.W....E#",
            "#.######.#",
            "#........#",
            "##########",
            "##########",
            "##########",
            "##########");

    // Row 1 has a wall at (5,1), row 2 is a way around it. The loopholes at (3,1) and (7,1)
    // are the 1st and 2nd in reading order, so they are partners: a shortcut to the exit.
    private static final Maze LOOPHOLE_MAZE = TestMazes.of(
            "##########",
            "#S.L.#.LE#",
            "#........#",
            "##########",
            "##########",
            "##########",
            "##########",
            "##########");

    private static final Direction[] SAFE_WAY = {
            DOWN, DOWN, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT, RIGHT, UP, UP};

    private GameState newGame(Maze maze, Enemy... enemies) {
        new MazeValidator().validate(maze);
        Hero hero = new Hero(maze.entrance().get());
        return new GameState(maze, hero, List.of(enemies), List.of());
    }

    private void play(TurnEngine engine, Direction... moves) {
        for (Direction move : moves) {
            engine.move(move);
        }
    }

    @Test
    void playerWinsTheLongWayAroundTheWell() {
        GameState state = newGame(WELL_MAZE);
        TurnEngine engine = new TurnEngine(state);
        play(engine, SAFE_WAY);
        assertEquals(GameStatus.WON, state.getStatus());
        assertEquals(3, state.getHero().getLives());
        assertEquals(SAFE_WAY.length, state.getTurn());
    }

    @Test
    void bumpingIntoWallsOnTheWayDoesNotCountAsTurns() {
        GameState state = newGame(WELL_MAZE);
        TurnEngine engine = new TurnEngine(state);
        engine.move(UP);    // wall
        engine.move(LEFT);  // wall
        play(engine, SAFE_WAY);
        engine.move(DOWN);  // refused: game already won
        assertEquals(GameStatus.WON, state.getStatus());
        assertEquals(SAFE_WAY.length, state.getTurn());
    }

    @Test
    void playerFallsInTheWellTwiceThenEscapesWithOneLife() {
        GameState state = newGame(WELL_MAZE);
        TurnEngine engine = new TurnEngine(state);
        play(engine, RIGHT, RIGHT);
        assertEquals(2, state.getHero().getLives());
        assertEquals(new Position(1, 1), state.getHero().getPosition());
        play(engine, RIGHT, RIGHT);
        assertEquals(1, state.getHero().getLives());
        play(engine, SAFE_WAY);
        assertEquals(GameStatus.WON, state.getStatus());
        assertEquals(1, state.getHero().getLives());
        assertEquals(4 + SAFE_WAY.length, state.getTurn());
    }

    @Test
    void thirdFallLosesTheGameAndFurtherMovesAreRefused() {
        GameState state = newGame(WELL_MAZE);
        TurnEngine engine = new TurnEngine(state);
        for (int i = 0; i < 3; i++) {
            play(engine, RIGHT, RIGHT);
        }
        assertEquals(GameStatus.LOST, state.getStatus());
        assertEquals(0, state.getHero().getLives());
        for (Direction d : Direction.values()) {
            assertEquals(MoveOutcome.GAME_FINISHED, engine.move(d).outcome());
        }
        assertEquals(6, state.getTurn());
    }

    @Test
    void loopholeIsAShortcutToTheExitAndCostsNoLife() {
        GameState state = newGame(LOOPHOLE_MAZE);
        TurnEngine engine = new TurnEngine(state);
        engine.move(RIGHT);                                   // (2,1)
        TurnResult jump = engine.move(RIGHT);                 // (3,1) loophole -> (7,1)
        assertEquals(List.of(TurnEffect.TELEPORTED), jump.effects());
        assertEquals(new Position(7, 1), state.getHero().getPosition());
        engine.move(RIGHT);                                   // (8,1) exit
        assertEquals(GameStatus.WON, state.getStatus());
        assertEquals(3, state.getHero().getLives());
        assertEquals(3, state.getTurn());
    }

    @Test
    void enemyOnTheRouteCostsALifeAndTheGameGoesOn() {
        GameState state = newGame(WELL_MAZE, new Enemy(new Position(1, 3)));
        TurnEngine engine = new TurnEngine(state);
        play(engine, DOWN, DOWN);
        assertEquals(2, state.getHero().getLives());
        assertEquals(new Position(1, 1), state.getHero().getPosition());
        assertEquals(GameStatus.IN_PROGRESS, state.getStatus());
    }

    @Test
    void sameMovesAlwaysGiveTheSameResult() {
        GameState first = newGame(WELL_MAZE);
        GameState second = newGame(WELL_MAZE);
        Direction[] moves = {RIGHT, RIGHT, DOWN, UP, LEFT, DOWN, DOWN, RIGHT};
        play(new TurnEngine(first), moves);
        play(new TurnEngine(second), moves);
        assertEquals(first.getHero().getPosition(), second.getHero().getPosition());
        assertEquals(first.getHero().getLives(), second.getHero().getLives());
        assertEquals(first.getTurn(), second.getTurn());
    }
}
