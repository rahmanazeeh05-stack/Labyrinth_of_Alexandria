package edu.alexandria.labyrinth.domain.model;

import java.util.List;

/** Thrown when a maze breaks the rules of the game. It carries every problem that was found. */
public class InvalidMazeException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    private final transient List<String> problems;

    /**
     * Creates the exception.
     *
     * @param problems the list of things that are wrong with the maze
     */
    public InvalidMazeException(List<String> problems) {
        super("Invalid maze: " + String.join("; ", problems));
        this.problems = List.copyOf(problems);
    }

    /** @return every problem found, one text per problem */
    public List<String> getProblems() {
        return problems;
    }
}
