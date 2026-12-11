package labyrinth.domain.engine;

import labyrinth.domain.creation.StandardInhabitantFactory;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class GemSpawnerTest {

    // free floor cells of the corridor are (1,1) (2,1) (3,1); the hero stands on the entrance (0,1)
    private GameState corridorGame() {
        Maze maze = TestMazes.corridor();
        return new GameState(maze, new Hero(new Position(0, 1)), List.of(), List.of());
    }

    @Test
    void probabilityOneSpawnsOnFloorUntilNoCellIsFree() {
        GameState state = corridorGame();
        GemSpawner spawner = new GemSpawner(new SeededRandom(3), new StandardInhabitantFactory(), 1.0, 100);
        for (int i = 0; i < 3; i++) {
            assertTrue(spawner.maybeSpawn(state).isPresent());
        }
        assertEquals(3, state.getGems().size());
        assertTrue(spawner.maybeSpawn(state).isEmpty());
        for (Gem gem : state.getGems()) {
            assertTrue(gem.position().x() >= 1 && gem.position().x() <= 3);
            assertEquals(1, gem.position().y());
        }
    }

    @Test
    void probabilityZeroNeverSpawns() {
        GameState state = corridorGame();
        GemSpawner spawner = new GemSpawner(new SeededRandom(3), new StandardInhabitantFactory(), 0.0, 3);
        for (int i = 0; i < 50; i++) {
            spawner.maybeSpawn(state);
        }
        assertTrue(state.getGems().isEmpty());
    }

    @Test
    void neverMoreThanTheMaximumOnTheBoard() {
        GameState state = corridorGame();
        GemSpawner spawner = new GemSpawner(new SeededRandom(3), new StandardInhabitantFactory(), 1.0, 2);
        for (int i = 0; i < 10; i++) {
            spawner.maybeSpawn(state);
        }
        assertEquals(2, state.getGems().size());
    }

    @Test
    void maximumZeroMeansNoGemsAtAll() {
        GameState state = corridorGame();
        new GemSpawner(new SeededRandom(3), new StandardInhabitantFactory(), 1.0, 0).maybeSpawn(state);
        assertTrue(state.getGems().isEmpty());
    }

    @Test
    void neverOnTheHeroAnEnemyOrAnotherGem() {
        Maze maze = TestMazes.corridor();
        GameState state = new GameState(maze, new Hero(new Position(1, 1)),
                List.of(new Enemy(new Position(2, 1))), List.of(new Gem(new Position(3, 1))));
        Optional<Gem> result = new GemSpawner(new SeededRandom(3), new StandardInhabitantFactory(), 1.0, 10).maybeSpawn(state);
        assertTrue(result.isEmpty());
        assertEquals(1, state.getGems().size());
    }

    @Test
    void neverOnEntranceExitWellOrLoophole() {
        Maze maze = TestMazes.of("SWLLE");
        GameState state = new GameState(maze, new Hero(new Position(0, 0)), List.of(), List.of());
        assertTrue(new GemSpawner(new SeededRandom(1), new StandardInhabitantFactory(), 1.0, 10).maybeSpawn(state).isEmpty());
    }

    @Test
    void chanceIsComparedWithTheRandomNumber() {
        // p = 0.6: a draw of 0.5 spawns, and the second number picks the second free cell
        GameState state = corridorGame();
        ScriptedRandom script = new ScriptedRandom().doubles(0.5).ints(1);
        Optional<Gem> gem = new GemSpawner(script, new StandardInhabitantFactory(), 0.6, 3).maybeSpawn(state);
        assertEquals(new Position(2, 1), gem.get().position());
    }

    @Test
    void aDrawEqualToTheChanceDoesNotSpawn() {
        GameState state = corridorGame();
        ScriptedRandom script = new ScriptedRandom().doubles(0.5);
        assertTrue(new GemSpawner(script, new StandardInhabitantFactory(), 0.5, 3).maybeSpawn(state).isEmpty());
    }

    @Test
    void sameSeedGivesTheSameGems() {
        GameState first = corridorGame();
        GameState second = corridorGame();
        GemSpawner a = new GemSpawner(new SeededRandom(99), new StandardInhabitantFactory(), 0.7, 3);
        GemSpawner b = new GemSpawner(new SeededRandom(99), new StandardInhabitantFactory(), 0.7, 3);
        for (int i = 0; i < 10; i++) {
            a.maybeSpawn(first);
            b.maybeSpawn(second);
        }
        assertEquals(first.getGems(), second.getGems());
    }

    @Test
    void badSettingsAreRejected() {
        RandomSource r = new SeededRandom(1);
        assertThrows(IllegalArgumentException.class, () -> new GemSpawner(r, new StandardInhabitantFactory(), -0.1, 3));
        assertThrows(IllegalArgumentException.class, () -> new GemSpawner(r, new StandardInhabitantFactory(), 1.1, 3));
        assertThrows(IllegalArgumentException.class, () -> new GemSpawner(r, new StandardInhabitantFactory(), 0.5, -1));
        assertThrows(NullPointerException.class, () -> new GemSpawner(null, new StandardInhabitantFactory(), 0.5, 3));
    }
}
