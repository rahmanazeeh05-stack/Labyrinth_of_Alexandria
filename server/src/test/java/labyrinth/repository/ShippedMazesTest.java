package labyrinth.repository;

import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.MazeValidator;
import labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.List;
import java.util.Queue;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Design checks on every maze that ships with the game. They run over the whole catalogue, so a
 * maze added later is checked without writing a new test.
 */
class ShippedMazesTest {

    private final List<MazeEntry> catalogue = new ClasspathMazeRepository().all();

    @Test
    void theCatalogueShipsTheTwoOriginalAndTwoLargerMazes() {
        assertEquals(List.of("catacombs", "hall", "serapeum", "necropolis"),
                catalogue.stream().map(MazeEntry::id).toList());
    }

    @Test
    void everyMazeIsValidAndWithinTheSpecifiedSize() {
        MazeValidator validator = new MazeValidator();
        for (MazeEntry entry : catalogue) {
            Maze maze = entry.maze();
            assertEquals(List.of(), validator.findProblems(maze), entry.id());
            assertTrue(maze.getWidth() >= MazeValidator.MIN_SIZE && maze.getWidth() <= MazeValidator.MAX_SIZE, entry.id());
            assertTrue(maze.getHeight() >= MazeValidator.MIN_SIZE && maze.getHeight() <= MazeValidator.MAX_SIZE, entry.id());
        }
    }

    @Test
    void everyMazeHasExactlyOneEntranceAndAnEvenNumberOfLoopholes() {
        for (MazeEntry entry : catalogue) {
            assertEquals(1, entry.maze().positionsOf(CellType.ENTRANCE).size(), entry.id());
            assertEquals(0, entry.maze().positionsOf(CellType.LOOPHOLE).size() % 2, entry.id());
        }
    }

    @Test
    void theNewMazesAreLargerThanTheOriginalOnes() {
        Maze catacombs = find("catacombs");
        for (String id : List.of("serapeum", "necropolis")) {
            Maze larger = find(id);
            assertTrue(larger.getWidth() * larger.getHeight() > 2 * catacombs.getWidth() * catacombs.getHeight(), id);
        }
    }

    @Test
    void theNewMazesHaveEveryKindOfSpecialCell() {
        for (String id : List.of("serapeum", "necropolis")) {
            Maze maze = find(id);
            assertFalse(maze.positionsOf(CellType.WELL).isEmpty(), id);
            assertFalse(maze.positionsOf(CellType.LOOPHOLE).isEmpty(), id);
            assertFalse(maze.positionsOf(CellType.EXIT).isEmpty(), id);
        }
    }

    @Test
    void everyExitCanBeReachedWithoutSteppingOnAWellOrLoophole() {
        for (MazeEntry entry : catalogue) {
            Maze maze = entry.maze();
            Set<Position> safe = reachableOnSafeCells(maze, maze.entrance().orElseThrow());
            for (Position exit : maze.positionsOf(CellType.EXIT)) {
                assertTrue(safe.contains(exit), entry.id() + " exit " + exit);
            }
        }
    }

    @Test
    void theNewMazesOfferMoreThanOneRouteToTheExit() {
        for (String id : List.of("serapeum", "necropolis")) {
            Maze maze = find(id);
            Position entrance = maze.entrance().orElseThrow();
            Position exit = maze.positionsOf(CellType.EXIT).get(0);
            int chokepoints = 0;
            for (Position cell : onePathCells(maze, entrance, exit)) {
                if (!reachableWithout(maze, entrance, cell).contains(exit)) {
                    chokepoints++;
                }
            }
            assertEquals(0, chokepoints, id + " has a cell every safe route must pass");
        }
    }

    private Maze find(String id) {
        return catalogue.stream().filter(e -> e.id().equals(id)).findFirst().orElseThrow().maze();
    }

    private static boolean isSafe(Maze maze, Position p) {
        CellType type = maze.typeAt(p);
        return type == CellType.FLOOR || type == CellType.ENTRANCE || type == CellType.EXIT;
    }

    private static Set<Position> reachableOnSafeCells(Maze maze, Position start) {
        return reachableWithout(maze, start, null);
    }

    // Breadth-first search over FLOOR, ENTRANCE and EXIT cells, never entering the blocked cell.
    private static Set<Position> reachableWithout(Maze maze, Position start, Position blocked) {
        Set<Position> visited = new HashSet<>();
        Queue<Position> toVisit = new ArrayDeque<>();
        visited.add(start);
        toVisit.add(start);
        while (!toVisit.isEmpty()) {
            Position current = toVisit.remove();
            for (Position next : maze.neighbours(current)) {
                if (!next.equals(blocked) && isSafe(maze, next) && visited.add(next)) {
                    toVisit.add(next);
                }
            }
        }
        return visited;
    }

    // The cells of one shortest safe route, without its two ends.
    private static List<Position> onePathCells(Maze maze, Position start, Position goal) {
        java.util.Map<Position, Position> cameFrom = new java.util.HashMap<>();
        Queue<Position> toVisit = new ArrayDeque<>();
        cameFrom.put(start, start);
        toVisit.add(start);
        while (!toVisit.isEmpty()) {
            Position current = toVisit.remove();
            for (Position next : maze.neighbours(current)) {
                if (isSafe(maze, next) && !cameFrom.containsKey(next)) {
                    cameFrom.put(next, current);
                    toVisit.add(next);
                }
            }
        }
        java.util.List<Position> cells = new java.util.ArrayList<>();
        Position step = cameFrom.get(goal);
        while (step != null && !step.equals(start)) {
            cells.add(step);
            step = cameFrom.get(step);
        }
        return cells;
    }
}
