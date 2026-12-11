package labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import static org.junit.jupiter.api.Assertions.assertSame;
import java.util.ArrayList;
import org.junit.jupiter.api.Test;

class GameStateTest {

    private GameState newState() {
        Maze m = TestMazes.corridor();
        return new GameState(m, new Hero(m.entrance().orElseThrow()),
                List.of(new Enemy(new Position(3, 1))), List.of());
    }

    @Test
    void startsInProgressAtTurnZero() {
        GameState s = newState();
        assertEquals(GameStatus.IN_PROGRESS, s.getStatus());
        assertEquals(0, s.getTurn());
        assertEquals(1, s.getEnemies().size());
    }

    @Test
    void nextTurnIncrements() {
        GameState s = newState();
        s.nextTurn();
        s.nextTurn();
        assertEquals(2, s.getTurn());
    }

    @Test
    void gemsCanBeAddedAndRemoved() {
        GameState s = newState();
        Gem g = new Gem(new Position(2, 1));
        s.addGem(g);
        assertEquals(List.of(g), s.getGems());
        assertTrue(s.removeGem(g));
        assertFalse(s.removeGem(g));
    }

    @Test
    void gemCanBeRemovedByPosition() {
        GameState s = newState();
        s.addGem(new Gem(new Position(2, 1)));
        assertFalse(s.removeGemAt(new Position(1, 1)));
        assertTrue(s.removeGemAt(new Position(2, 1)));
        assertTrue(s.getGems().isEmpty());
    }

    @Test
    void exposedListsAreReadOnly() {
        GameState s = newState();
        assertThrows(UnsupportedOperationException.class, () -> s.getGems().add(new Gem(new Position(1, 1))));
        assertThrows(UnsupportedOperationException.class, () -> s.getEnemies().clear());
    }

    @Test
    void statusFinishedFlag() {
        assertFalse(GameStatus.IN_PROGRESS.isFinished());
        assertTrue(GameStatus.WON.isFinished());
        assertTrue(GameStatus.LOST.isFinished());
        GameState s = newState();
        s.setStatus(GameStatus.WON);
        assertEquals(GameStatus.WON, s.getStatus());
    }

    @Test
    void givesBackTheMazeAndHeroItWasBuiltWith() {
        Maze maze = TestMazes.corridor();
        Hero hero = new Hero(new Position(0, 1));
        GameState s = new GameState(maze, hero, List.of(), List.of());
        assertSame(maze, s.getMaze());
        assertSame(hero, s.getHero());
    }

    @Test
    void changingTheOriginalListsLaterDoesNotChangeTheGame() {
        List<Enemy> enemies = new ArrayList<>(List.of(new Enemy(new Position(3, 1))));
        List<Gem> gems = new ArrayList<>();
        GameState s = new GameState(TestMazes.corridor(), new Hero(new Position(0, 1)), enemies, gems);
        enemies.clear();
        gems.add(new Gem(new Position(2, 1)));
        assertEquals(1, s.getEnemies().size());
        assertEquals(0, s.getGems().size());
    }

    @Test
    void rejectsANullStatus() {
        assertThrows(NullPointerException.class, () -> newState().setStatus(null));
    }
}
