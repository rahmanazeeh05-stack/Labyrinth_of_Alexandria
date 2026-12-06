package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameState;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The hooks: enemy movement and gem spawning. */
class GameEngineTest {

    private GameState game(Maze maze, Enemy... enemies) {
        return new GameState(maze, new Hero(maze.entrance().get()), List.of(enemies), List.of());
    }

    private GameEngine engine(GameState state, double gemChance, int maxGems, EnemyMover mover) {
        RandomSource random = new SeededRandom(5);
        return new GameEngine(state, new GemSpawner(random, gemChance, maxGems), mover, random);
    }

    @Test
    void aGemMayAppearAfterAPlayedTurn() {
        GameState state = game(TestMazes.corridor());
        TurnResult result = engine(state, 1.0, 3, EnemyMover.STAND_STILL).move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.GEM_SPAWNED), result.effects());
        assertEquals(1, state.getGems().size());
        assertTrue(!state.getGems().get(0).position().equals(state.getHero().getPosition()));
    }

    @Test
    void noGemAppearsAfterARefusedMove() {
        GameState state = game(TestMazes.corridor());
        engine(state, 1.0, 3, EnemyMover.STAND_STILL).move(Direction.UP);
        assertTrue(state.getGems().isEmpty());
    }

    @Test
    void noGemAppearsOnTheTurnThatEndsTheGame() {
        GameState state = game(TestMazes.of("S.E."));
        GameEngine engine = engine(state, 1.0, 3, EnemyMover.STAND_STILL);
        engine.move(Direction.RIGHT);
        TurnResult win = engine.move(Direction.RIGHT);
        assertEquals(List.of(TurnEffect.REACHED_EXIT), win.effects());
    }

    @Test
    void gemsOnTheBoardNeverGoAboveTheMaximum() {
        GameState state = game(TestMazes.open(10, 10));
        GameEngine engine = engine(state, 1.0, 2, EnemyMover.STAND_STILL);
        Direction[] walk = {Direction.RIGHT, Direction.RIGHT, Direction.LEFT, Direction.LEFT,
                Direction.DOWN, Direction.UP, Direction.RIGHT, Direction.LEFT};
        for (Direction d : walk) {
            engine.move(d);
            assertTrue(state.getGems().size() <= 2);
        }
    }

    @Test
    void theEnemyMoverIsCalledOncePerPlayedTurnWithTheGameRandom() {
        GameState state = game(TestMazes.corridor());
        List<GameState> calls = new ArrayList<>();
        RandomSource random = new SeededRandom(1);
        List<RandomSource> seen = new ArrayList<>();
        EnemyMover mover = (s, r) -> {
            calls.add(s);
            seen.add(r);
        };
        GameEngine engine = new GameEngine(state, new GemSpawner(random, 0, 0), mover, random);
        engine.move(Direction.RIGHT);
        engine.move(Direction.UP);      // refused, mover must not run
        engine.move(Direction.RIGHT);
        assertEquals(2, calls.size());
        assertSame(state, calls.get(0));
        assertSame(random, seen.get(0));
    }

    @Test
    void anEnemyThatWalksIntoTheHeroCostsALife() {
        GameState state = game(TestMazes.corridor(), new Enemy(new Position(3, 1)));
        Enemy enemy = state.getEnemies().get(0);
        EnemyMover walkLeft = (s, r) -> enemy.moveTo(new Position(enemy.getPosition().x() - 1, 1));
        GameEngine engine = engine(state, 0, 0, walkLeft);
        engine.move(Direction.RIGHT);                      // hero (1,1), enemy goes to (2,1)
        TurnResult result = engine.move(Direction.DOWN);   // refused wall, nothing moves
        assertTrue(result.effects().isEmpty());
        TurnResult hit = engine.move(Direction.RIGHT);     // hero onto (2,1) where the enemy stands
        assertTrue(hit.effects().contains(TurnEffect.LIFE_LOST_TO_ENEMY));
        assertEquals(2, state.getHero().getLives());
    }
}
