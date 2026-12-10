package labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class MazeValidatorTest {

    private final MazeValidator validator = new MazeValidator();

    private boolean hasProblemContaining(Maze maze, String text) {
        return validator.findProblems(maze).stream().anyMatch(p -> p.contains(text));
    }

    @Test
    void acceptsAGoodMaze() {
        assertEquals(List.of(), validator.findProblems(TestMazes.open(8, 8)));
        assertDoesNotThrow(() -> validator.validate(TestMazes.open(10, 10)));
    }

    @Test
    void rejectsMazeWithNoEntrance() {
        Maze maze = TestMazes.of(
                "########",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#.....E#",
                "########");
        assertTrue(hasProblemContaining(maze, "exactly one entrance but has 0"));
    }

    @Test
    void rejectsMazeWithTwoEntrances() {
        Maze maze = TestMazes.of(
                "########",
                "#S.....#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#S....E#",
                "########");
        assertTrue(hasProblemContaining(maze, "exactly one entrance but has 2"));
    }

    @Test
    void rejectsMazeWithNoExit() {
        Maze maze = TestMazes.of(
                "########",
                "#S.....#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "########");
        assertTrue(hasProblemContaining(maze, "at least one exit"));
    }

    @Test
    void rejectsExitBehindAWall() {
        Maze maze = TestMazes.of(
                "########",
                "#S..#..#",
                "#...#..#",
                "#...#..#",
                "#...#..#",
                "#...#..#",
                "#...#.E#",
                "########");
        assertTrue(hasProblemContaining(maze, "exit at (6,6) cannot be reached"));
    }

    @Test
    void rejectsMazeWhereOnlyOneOfTwoExitsIsReachable() {
        Maze maze = TestMazes.of(
                "########",
                "#S..#..#",
                "#...#..#",
                "#...#..#",
                "#...#..#",
                "#.E.#..#",
                "#...#.E#",
                "########");
        List<String> problems = validator.findProblems(maze);
        assertEquals(1, problems.size());
        assertTrue(problems.get(0).contains("(6,6)"));
    }

    @Test
    void acceptsMazeWhereEveryOneOfSeveralExitsIsReachable() {
        // Spec 2.1: "Every EXIT must be reachable from the ENTRANCE".
        Maze maze = TestMazes.of(
                "########",
                "#S.....#",
                "#......#",
                "#......#",
                "#......#",
                "#.E....#",
                "#.....E#",
                "########");
        assertTrue(validator.findProblems(maze).isEmpty());
    }

    @Test
    void rejectsOddNumberOfLoopholes() {
        Maze maze = TestMazes.of(
                "########",
                "#S.....#",
                "#..L...#",
                "#......#",
                "#......#",
                "#......#",
                "#.....E#",
                "########");
        assertTrue(hasProblemContaining(maze, "odd number"));
    }

    @Test
    void acceptsEvenNumberOfLoopholes() {
        Maze maze = TestMazes.of(
                "########",
                "#S.....#",
                "#..L...#",
                "#......#",
                "#......#",
                "#...L..#",
                "#.....E#",
                "########");
        assertEquals(List.of(), validator.findProblems(maze));
    }

    @ParameterizedTest
    @CsvSource({"7,10", "10,7", "41,10", "10,41"})
    void rejectsSizesOutsideTheLimits(int width, int height) {
        assertTrue(hasProblemContaining(TestMazes.open(width, height), "must be between 8 and 40"));
    }

    @ParameterizedTest
    @CsvSource({"8,8", "40,40", "8,40", "40,8"})
    void acceptsSizesOnTheLimits(int width, int height) {
        assertEquals(List.of(), validator.findProblems(TestMazes.open(width, height)));
    }

    @Test
    void validateThrowsWithAllProblemsAtOnce() {
        Maze maze = TestMazes.of(
                "#####",
                "#...#",
                "#...#");
        InvalidMazeException e = assertThrows(InvalidMazeException.class, () -> validator.validate(maze));
        assertEquals(4, e.getProblems().size()); // width, height, no entrance, no exit
        assertTrue(e.getMessage().startsWith("Invalid maze:"));
    }

    @Test
    void exitBehindAWellIsStillReachable() {
        Maze maze = TestMazes.of(
                "########",
                "#S.W..E#",
                "########",
                "########",
                "########",
                "########",
                "########",
                "########");
        assertEquals(List.of(), validator.findProblems(maze));
    }

    @Test
    void exitBehindLoopholesIsStillReachable() {
        Maze maze = TestMazes.of(
                "########",
                "#SL.L.E#",
                "########",
                "########",
                "########",
                "########",
                "########",
                "########");
        assertEquals(List.of(), validator.findProblems(maze));
    }

    @Test
    void exitTouchingThePathOnlyDiagonallyIsNotReachable() {
        Maze maze = TestMazes.of(
                "########",
                "#S.#####",
                "#.#E####",
                "########",
                "########",
                "########",
                "########",
                "########");
        assertTrue(hasProblemContaining(maze, "cannot be reached"));
    }

    @Test
    void theProblemListInTheExceptionCannotBeChanged() {
        Maze maze = TestMazes.of("#####", "#...#", "#...#");
        InvalidMazeException e = assertThrows(InvalidMazeException.class, () -> validator.validate(maze));
        assertThrows(UnsupportedOperationException.class, () -> e.getProblems().add("extra"));
    }
}
