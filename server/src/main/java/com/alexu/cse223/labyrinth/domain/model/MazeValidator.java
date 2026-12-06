package com.alexu.cse223.labyrinth.domain.model;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Queue;
import java.util.Set;

/**
 * Checks that a maze can really be played.
 *
 * <p>Rules: size from 8 to 40 in both directions, exactly one entrance, at least one exit,
 * every exit reachable from the entrance, and an even number of loopholes (they come in pairs).
 * To check reachability we walk through every cell except walls (BFS).
 */
public final class MazeValidator {

    /** Creates a validator. It keeps no data, so one instance can check any number of mazes. */
    public MazeValidator() {
    }

    /** Smallest allowed width and height. */
    public static final int MIN_SIZE = 8;
    /** Biggest allowed width and height. */
    public static final int MAX_SIZE = 40;

    /**
     * Checks the maze and throws if it is not playable.
     *
     * @param maze the maze to check
     * @throws InvalidMazeException if at least one rule is broken
     */
    public void validate(Maze maze) {
        List<String> problems = findProblems(maze);
        if (!problems.isEmpty()) {
            throw new InvalidMazeException(problems);
        }
    }

    /**
     * Finds every broken rule without throwing.
     *
     * @param maze the maze to check
     * @return one text per problem, empty if the maze is fine
     */
    public List<String> findProblems(Maze maze) {
        List<String> problems = new ArrayList<>();

        checkSize(maze, problems);

        List<Position> entrances = maze.positionsOf(CellType.ENTRANCE);
        List<Position> exits = maze.positionsOf(CellType.EXIT);

        if (entrances.size() != 1) {
            problems.add("maze needs exactly one entrance but has " + entrances.size());
        }
        if (exits.isEmpty()) {
            problems.add("maze needs at least one exit");
        }
        if (entrances.size() == 1) {
            checkExitsReachable(maze, entrances.get(0), exits, problems);
        }
        if (maze.positionsOf(CellType.LOOPHOLE).size() % 2 != 0) {
            problems.add("loopholes come in pairs but the maze has an odd number");
        }
        return problems;
    }

    private void checkSize(Maze maze, List<String> problems) {
        if (maze.getWidth() < MIN_SIZE || maze.getWidth() > MAX_SIZE) {
            problems.add("width must be between " + MIN_SIZE + " and " + MAX_SIZE
                    + " but is " + maze.getWidth());
        }
        if (maze.getHeight() < MIN_SIZE || maze.getHeight() > MAX_SIZE) {
            problems.add("height must be between " + MIN_SIZE + " and " + MAX_SIZE
                    + " but is " + maze.getHeight());
        }
    }

    private void checkExitsReachable(Maze maze, Position entrance, List<Position> exits,
                                     List<String> problems) {
        Set<Position> reachable = reachableFrom(maze, entrance);
        for (Position exit : exits) {
            if (!reachable.contains(exit)) {
                problems.add("exit at (" + exit.x() + "," + exit.y() + ") cannot be reached");
            }
        }
    }

    /** Breadth-first search: visits every cell the hero could walk to from the start. */
    private Set<Position> reachableFrom(Maze maze, Position start) {
        Set<Position> visited = new HashSet<>();
        Queue<Position> toVisit = new ArrayDeque<>();
        visited.add(start);
        toVisit.add(start);
        while (!toVisit.isEmpty()) {
            Position current = toVisit.remove();
            for (Position next : maze.neighbours(current)) {
                boolean walkable = maze.typeAt(next).isHeroPassable();
                if (walkable && visited.add(next)) {
                    toVisit.add(next);
                }
            }
        }
        return visited;
    }
}
