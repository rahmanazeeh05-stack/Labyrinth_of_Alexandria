package labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import labyrinth.api.dto.GameStateDto;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import labyrinth.domain.strategy.LevelStrategyFactory;
import org.junit.jupiter.api.Test;

/**
 * Regression: hearts must fall 5 -> 4 -> 3 -> 2 -> 1 -> 0 (one LifeLost per
 * loss) and the game must end LOST at 0, on every level.
 */
class HeartDecrementRegressionTest {

    private static EngineGame game(String level, Maze maze) {
        return new EngineGame("g-" + level, "tester", maze, level, 7L,
                LevelStrategyFactory.withDefaultLevels(),
                b -> b.gemProbability(0));
    }

    @Test
    void wellFallsDecrementHeartsToZeroOnEveryLevel() {
        Maze maze = TestMazes.of(
                "########",
                "#SW....#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#.....E#",
                "########");
        for (String level : List.of("EASY", "MEDIUM", "HARD")) {
            EngineGame game = game(level, maze);
            int expected = game.toHud().lives();
            for (int falls = 0; falls < 10 && !"LOST".equals(game.toDto().status()); falls++) {
                game.move(Direction.RIGHT); // entrance -> well, every time
                GameStateDto dto = game.toDto();
                long lifeLost = dto.events().stream().filter(e -> e.type().equals("LifeLost")).count();
                assertEquals(1, lifeLost, level + " one LifeLost per fall");
                expected--;
                assertEquals(expected, dto.hud().lives(), level + " hud lives after fall");
            }
            assertEquals(0, game.toHud().lives(), level + " ends at zero lives");
            assertEquals("LOST", game.toDto().status(), level + " status");
            assertThrows(GameFinishedException.class, () -> game.move(Direction.RIGHT));
        }
    }

    @Test
    void enemyContactsDecrementHeartsToZero() {
        Maze maze = TestMazes.of(
                "########",
                "#S.....#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#.....E#",
                "########");
        EngineGame game = game("HARD", maze);
        int losses = 0;
        int lastHudLives = game.toHud().lives();
        for (int turn = 0; turn < 500 && !"LOST".equals(game.toDto().status()); turn++) {
            GameStateDto before = game.toDto();
            Position hero = new Position(before.hero().x(), before.hero().y());
            Position enemy = new Position(before.enemies().get(0).x(), before.enemies().get(0).y());
            Direction step = toward(maze, hero, enemy);
            try {
                game.move(step);
            } catch (IllegalMoveException blocked) {
                continue; // wall bump: try another heading next turn
            }
            GameStateDto dto = game.toDto();
            long lifeLost = dto.events().stream().filter(e -> e.type().equals("LifeLost")).count();
            if (lifeLost > 0) {
                losses += (int) lifeLost;
                assertEquals(lastHudLives - 1, dto.hud().lives(), "hud lives after enemy loss #" + losses);
                lastHudLives = dto.hud().lives();
            }
        }
        assertTrue(losses > 0, "enemy must catch the hero at least once");
        assertEquals(0, game.toDto().hud().lives());
        assertEquals("LOST", game.toDto().status());
    }

    private static Direction toward(Maze maze, Position from, Position to) {
        Direction[] options = {Direction.RIGHT, Direction.DOWN, Direction.LEFT, Direction.UP};
        Direction best = Direction.RIGHT;
        int bestDist = Integer.MAX_VALUE;
        for (Direction d : options) {
            Position next = new Position(from.x() + d.dx(), from.y() + d.dy());
            if (next.x() < 0 || next.y() < 0 || next.x() >= maze.getWidth() || next.y() >= maze.getHeight()) {
                continue;
            }
            String type = maze.typeAt(next).name();
            if (type.equals("WALL")) {
                continue;
            }
            int dist = Math.abs(next.x() - to.x()) + Math.abs(next.y() - to.y());
            if (dist < bestDist) {
                bestDist = dist;
                best = d;
            }
        }
        return best;
    }
}
