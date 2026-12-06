package com.alexu.cse223.labyrinth.domain.model;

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

    /**
     * Gives the list of broken rules, so the caller can show all of them and not only the first.
     *
     * @return one text per problem, never empty
     */
    public List<String> getProblems() {
        return problems;
    }
}
