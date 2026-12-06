package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.GameState;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Gem;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

class GameSessionTest {

    private final TestClock clock = new TestClock();

    private GameSession session(Maze maze, int lives, Gem... gems) {
        GameState state = new GameState(maze, new Hero(maze.entrance().get(), lives), List.of(), List.of(gems));
        RandomSource random = new SeededRandom(1);
        GameEngine engine = new GameEngine(state, new GemSpawner(random, 0, 0), EnemyMover.STAND_STILL, random);
        return new GameSession(state, engine, clock, 123L, "MEDIUM");
    }

    @Test
    void keepsItsSeedAndLevel() {
        GameSession s = session(TestMazes.corridor(), 3);
        assertEquals(123L, s.getSeed());
        assertEquals("MEDIUM", s.getLevel());
    }

    @Test
    void playsMovesWhileInProgress() {
        GameSession s = session(TestMazes.corridor(), 3);
        assertEquals(MoveOutcome.MOVED, s.move(Direction.RIGHT).outcome());
        assertEquals(GameStatus.IN_PROGRESS, s.getState().getStatus());
    }

    @Test
    void afterAWinEveryMoveIsRefused() {
        GameSession s = session(TestMazes.of("SE"), 3);
        s.move(Direction.RIGHT);
        assertEquals(GameStatus.WON, s.getState().getStatus());
        assertEquals(MoveOutcome.GAME_FINISHED, s.move(Direction.LEFT).outcome());
        assertEquals(1, s.getState().getTurn());
    }

    @Test
    void afterALossEveryMoveIsRefused() {
        GameSession s = session(TestMazes.withWell(), 1);
        s.move(Direction.RIGHT);
        s.move(Direction.RIGHT);
        assertEquals(GameStatus.LOST, s.getState().getStatus());
        for (Direction d : Direction.values()) {
            assertEquals(MoveOutcome.GAME_FINISHED, s.move(d).outcome());
        }
        assertEquals(2, s.getState().getTurn());
    }

    @Test
    void scoreShowsGemsTurnsLivesAndTime() {
        GameSession s = session(TestMazes.corridor(), 3, new Gem(new Position(1, 1)));
        s.move(Direction.RIGHT);   // takes the gem
        s.move(Direction.UP);      // refused, not a turn
        clock.advanceSeconds(7);
        assertEquals(new Score(1, 1, 4, 7), s.score());
    }

    @Test
    void timeStopsWhenTheGameEnds() {
        GameSession s = session(TestMazes.of("SE"), 3);
        clock.advanceSeconds(10);
        s.move(Direction.RIGHT);   // wins after 10 seconds
        clock.advanceSeconds(500);
        assertEquals(10, s.score().elapsedSeconds());
    }

    @Test
    void aLostGameShowsZeroLives() {
        GameSession s = session(TestMazes.withWell(), 1);
        s.move(Direction.RIGHT);
        s.move(Direction.RIGHT);
        assertEquals(0, s.score().livesRemaining());
    }

    @Test
    void nullDirectionThrows() {
        GameSession s = session(TestMazes.corridor(), 3);
        assertThrows(NullPointerException.class, () -> s.move(null));
    }

    @Test
    void getStateGivesTheLiveState() {
        GameSession s = session(TestMazes.corridor(), 3);
        assertSame(s.getState(), s.getState());
    }
}
