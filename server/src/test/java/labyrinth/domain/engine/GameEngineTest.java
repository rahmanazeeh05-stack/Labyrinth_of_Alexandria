package labyrinth.domain.engine;

import labyrinth.domain.creation.EnemyPlacement;
import labyrinth.domain.creation.StandardInhabitantFactory;
import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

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
        return new GameEngine(state, new GemSpawner(random, new StandardInhabitantFactory(), gemChance, maxGems), mover, random);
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
        GameEngine engine = new GameEngine(state, new GemSpawner(random, new StandardInhabitantFactory(), 0, 0), mover, random);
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

    @Test
    void afterALifeLostEnemiesAreMovedAwayFromTheEntrance() {
        Maze maze = TestMazes.open(10, 10);
        Position entrance = maze.entrance().get();
        GameState state = game(maze, new Enemy(new Position(2, 1)), new Enemy(new Position(1, 2)));
        engine(state, 0, 0, EnemyMover.STAND_STILL).move(Direction.RIGHT);
        assertEquals(entrance, state.getHero().getPosition());
        assertEquals(2, state.getHero().getLives());
        Set<Position> seen = new HashSet<>();
        for (Enemy enemy : state.getEnemies()) {
            Position p = enemy.getPosition();
            assertEquals(CellType.FLOOR, maze.typeAt(p));
            assertTrue(p.manhattanDistanceTo(entrance) >= EnemyPlacement.MIN_DISTANCE_FROM_ENTRANCE);
            assertTrue(seen.add(p), "two enemies on " + p);
        }
    }

    @Test
    void aWellAlsoScattersEnemiesThatWereCampingTheEntrance() {
        Maze maze = TestMazes.of(
                "##########",
                "#S.W....E#",
                "#........#",
                "#........#",
                "#........#",
                "#........#",
                "#........#",
                "#........#",
                "#........#",
                "##########");
        Position entrance = maze.entrance().get();
        GameState state = game(maze, new Enemy(entrance));
        GameEngine engine = engine(state, 0, 0, EnemyMover.STAND_STILL);
        engine.move(Direction.RIGHT);
        engine.move(Direction.RIGHT); // onto the well
        assertEquals(entrance, state.getHero().getPosition());
        assertEquals(2, state.getHero().getLives());
        Position after = state.getEnemies().get(0).getPosition();
        assertTrue(after.manhattanDistanceTo(entrance) >= EnemyPlacement.MIN_DISTANCE_FROM_ENTRANCE);
    }

    @Test
    void theLastLifeLeavesEnemiesWhereTheyAre() {
        Maze maze = TestMazes.open(10, 10);
        Position camp = new Position(2, 1);
        GameState state = new GameState(maze, new Hero(maze.entrance().get(), 1),
                List.of(new Enemy(camp)), List.of());
        TurnResult result = engine(state, 0, 0, EnemyMover.STAND_STILL).move(Direction.RIGHT);
        assertTrue(result.effects().contains(TurnEffect.GAME_LOST));
        assertEquals(GameStatus.LOST, state.getStatus());
        assertEquals(camp, state.getEnemies().get(0).getPosition());
    }
}
