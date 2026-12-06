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

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Tests the order of the steps. A recording engine writes down each step as it runs. */
class TurnProcessorTest {

    /** Normal rules, but every step also writes its name in a list. */
    private static class RecordingEngine extends TurnEngine {
        final List<String> steps = new ArrayList<>();
        final List<TurnEffect> notified = new ArrayList<>();

        RecordingEngine(GameState state) {
            super(state);
        }

        @Override
        protected MoveOutcome moveHero(Direction direction) {
            steps.add("moveHero");
            return super.moveHero(direction);
        }

        @Override
        protected void applyCell(List<TurnEffect> effects) {
            steps.add("applyCell");
            super.applyCell(effects);
        }

        @Override
        protected void moveEnemies(List<TurnEffect> effects) {
            steps.add("moveEnemies");
        }

        @Override
        protected void recheckCollisions(List<TurnEffect> effects) {
            steps.add("recheckCollisions");
            super.recheckCollisions(effects);
        }

        @Override
        protected void maybeSpawnGem(List<TurnEffect> effects) {
            steps.add("maybeSpawnGem");
        }

        @Override
        protected void notifyListeners(List<TurnEffect> effects) {
            steps.add("notify");
            notified.addAll(effects);
        }
    }

    private GameState game(Maze maze, int lives, Enemy... enemies) {
        return new GameState(maze, new Hero(maze.entrance().get(), lives), List.of(enemies), List.of());
    }

    @Test
    void stepsRunInTheFixedOrder() {
        RecordingEngine engine = new RecordingEngine(game(TestMazes.corridor(), 3));
        engine.move(Direction.RIGHT);
        assertEquals(List.of("moveHero", "applyCell", "moveEnemies", "recheckCollisions",
                "maybeSpawnGem", "notify"), engine.steps);
    }

    @Test
    void refusedMoveStopsAfterTheFirstStep() {
        RecordingEngine engine = new RecordingEngine(game(TestMazes.corridor(), 3));
        engine.move(Direction.UP);
        assertEquals(List.of("moveHero"), engine.steps);
    }

    @Test
    void moveOnFinishedGameStopsAfterTheFirstStep() {
        GameState state = game(TestMazes.of("SE"), 3);
        RecordingEngine engine = new RecordingEngine(state);
        engine.move(Direction.RIGHT);
        engine.steps.clear();
        engine.move(Direction.LEFT);
        assertEquals(List.of("moveHero"), engine.steps);
    }

    @Test
    void winningSkipsEnemiesAndGemsButStillNotifies() {
        RecordingEngine engine = new RecordingEngine(game(TestMazes.of("SE"), 3));
        engine.move(Direction.RIGHT);
        assertEquals(List.of("moveHero", "applyCell", "notify"), engine.steps);
        assertEquals(List.of(TurnEffect.REACHED_EXIT), engine.notified);
    }

    @Test
    void losingSkipsEnemiesAndGemsButStillNotifies() {
        RecordingEngine engine = new RecordingEngine(game(TestMazes.withWell(), 1));
        engine.move(Direction.RIGHT);
        engine.steps.clear();
        engine.move(Direction.RIGHT);
        assertEquals(List.of("moveHero", "applyCell", "notify"), engine.steps);
        assertEquals(GameStatus.LOST, engine.state().getStatus());
    }

    @Test
    void listenersGetTheSameEffectsAsTheResult() {
        RecordingEngine engine = new RecordingEngine(game(TestMazes.withWell(), 3));
        engine.move(Direction.RIGHT);
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(result.effects(), engine.notified);
    }

    @Test
    void anEnemyThatWalksIntoTheHeroIsCaughtByTheRecheck() {
        // enemy at (3,1) steps left onto the hero at (2,1) during the "move enemies" step
        GameState state = game(TestMazes.corridor(), 3, new Enemy(new Position(3, 1)));
        Enemy enemy = state.getEnemies().get(0);
        TurnEngine engine = new TurnEngine(state) {
            @Override
            protected void moveEnemies(List<TurnEffect> effects) {
                enemy.moveTo(new Position(2, 1));
            }
        };
        engine.move(Direction.RIGHT); // hero to (1,1), no contact yet
        TurnResult result = engine.move(Direction.RIGHT); // hero to (2,1), enemy steps there too
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_ENEMY), result.effects());
        assertEquals(2, state.getHero().getLives());
        assertEquals(new Position(0, 1), state.getHero().getPosition());
    }

    @Test
    void heroWalkingIntoAnEnemyIsCaughtEvenIfTheEnemyThenMovesAway() {
        GameState state = game(TestMazes.corridor(), 3, new Enemy(new Position(1, 1)));
        Enemy enemy = state.getEnemies().get(0);
        TurnEngine engine = new TurnEngine(state) {
            @Override
            protected void moveEnemies(List<TurnEffect> effects) {
                enemy.moveTo(new Position(3, 1));
            }
        };
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_ENEMY), result.effects());
    }

    @Test
    void oneLifeAtMostIsLostPerTurnEvenWithTwoContacts() {
        // hero walks into an enemy, then another enemy moves onto the entrance she returns to
        GameState state = game(TestMazes.corridor(), 3,
                new Enemy(new Position(1, 1)), new Enemy(new Position(4, 1)));
        Enemy second = state.getEnemies().get(1);
        TurnEngine engine = new TurnEngine(state) {
            @Override
            protected void moveEnemies(List<TurnEffect> effects) {
                second.moveTo(new Position(0, 1));
            }
        };
        TurnResult result = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.LIFE_LOST_TO_ENEMY), result.effects());
        assertEquals(2, state.getHero().getLives());
        assertTrue(state.getStatus() == GameStatus.IN_PROGRESS);
    }
}
