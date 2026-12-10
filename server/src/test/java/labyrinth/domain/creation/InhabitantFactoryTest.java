package labyrinth.domain.creation;

import labyrinth.domain.engine.GameSession;
import labyrinth.domain.engine.GemSpawner;
import labyrinth.domain.engine.SeededRandom;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.InhabitantFactory;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class InhabitantFactoryTest {

    // remembers every call so the test can see who asked for what
    private static class Recorder implements InhabitantFactory {
        final List<String> calls = new ArrayList<>();
        private final InhabitantFactory real = new StandardInhabitantFactory();

        public Hero createHero(Position p) {
            calls.add("hero");
            return real.createHero(p);
        }

        public Enemy createEnemy(Position p) {
            calls.add("enemy");
            return real.createEnemy(p);
        }

        public Gem createGem(Position p) {
            calls.add("gem");
            return real.createGem(p);
        }
    }

    @Test
    void standardFactoryMakesInhabitantsOnTheGivenCell() {
        InhabitantFactory f = new StandardInhabitantFactory();
        Position p = new Position(2, 1);
        assertEquals(p, f.createHero(p).getPosition());
        assertEquals(p, f.createEnemy(p).getPosition());
        assertEquals(p, f.createGem(p).position());
    }

    @Test
    void builderUsesTheFactoryForHeroAndEnemies() {
        Recorder rec = new Recorder();
        new GameSessionBuilder().maze(TestMazes.open(12, 12)).enemyCount(1).inhabitants(rec).seed(1).build();
        assertEquals(1, rec.calls.stream().filter(c -> c.equals("hero")).count());
        assertEquals(1, rec.calls.stream().filter(c -> c.equals("enemy")).count());
    }

    @Test
    void spawnerUsesTheFactoryForGems() {
        Recorder rec = new Recorder();
        GameState state = new GameState(TestMazes.corridor(), new Hero(new Position(0, 1)), List.of(), List.of());
        GemSpawner spawner = new GemSpawner(new SeededRandom(3), rec, 1.0, 5);
        assertTrue(spawner.maybeSpawn(state).isPresent());
        assertEquals(List.of("gem"), rec.calls);
    }

    @Test
    void gemsSpawnedDuringAGameComeFromTheBuilderFactory() {
        Recorder rec = new Recorder();
        GameSession session = new GameSessionBuilder().maze(TestMazes.open(12, 12)).enemyCount(0)
                .gemProbability(1.0).maxGems(1).inhabitants(rec).seed(5).build();
        session.move(Direction.RIGHT);
        assertEquals(1, session.getState().getGems().size());
        assertTrue(rec.calls.contains("gem"));
    }

    @Test
    void nullFactoryIsRejected() {
        assertThrows(NullPointerException.class, () -> new GameSessionBuilder().inhabitants(null));
    }
}
