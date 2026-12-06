package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

/** Higher-level test: Maze, MazeValidator and GameState working together like a real game start. */
class MazeLoadingFlowTest {

    private Maze readMaze() {
        return TestMazes.of(
                "##########",
                "#S...#...#",
                "#.##.#.#.#",
                "#.#L...#.#",
                "#.#.####.#",
                "#...W....#",
                "#.######.#",
                "#.L....#.#",
                "#.####...#",
                "######E###");
    }

    @Test
    void validMazeStartsAGameAtTheEntrance() {
        Maze maze = readMaze();
        new MazeValidator().validate(maze);

        Position start = maze.entrance().orElseThrow();
        GameState game = new GameState(maze, new Hero(start),
                List.of(new Enemy(new Position(8, 1))), List.of());

        assertEquals(start, game.getHero().getPosition());
        assertEquals(3, game.getHero().getLives());
        assertEquals(GameStatus.IN_PROGRESS, game.getStatus());
        assertEquals(CellType.EXIT, maze.typeAt(new Position(6, 9)));
    }

    @Test
    void brokenMazeIsStoppedBeforeAnyGameIsCreated() {
        Maze noExit = TestMazes.of(
                "########",
                "#S.....#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "#......#",
                "########");

        InvalidMazeException e = assertThrows(InvalidMazeException.class,
                () -> new MazeValidator().validate(noExit));
        assertTrue(e.getProblems().get(0).contains("exit"));
    }
}
