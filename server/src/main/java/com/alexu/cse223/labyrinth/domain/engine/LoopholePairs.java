package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Decides which loophole leads to which. Our team rule: take the loopholes in reading order
 * (row by row, left to right) and pair the 1st with the 2nd, the 3rd with the 4th, and so on.
 */
public final class LoopholePairs {

    private final Map<Position, Position> partners = new HashMap<>();

    /**
     * Pairs up the loopholes of a maze. If the number is odd, the last one gets no partner
     * (MazeValidator rejects such mazes, but this class does not crash on them).
     *
     * @param maze the maze to read the loopholes from
     * @throws NullPointerException if maze is null
     */
    public LoopholePairs(Maze maze) {
        List<Position> loopholes = maze.positionsOf(CellType.LOOPHOLE);
        for (int i = 0; i + 1 < loopholes.size(); i += 2) {
            Position first = loopholes.get(i);
            Position second = loopholes.get(i + 1);
            partners.put(first, second);
            partners.put(second, first);
        }
    }

    /**
     * Finds where a loophole leads.
     *
     * @param loophole the position of a loophole cell
     * @return its partner, or empty if the position has none (not a loophole, or the odd one out)
     */
    public Optional<Position> partnerOf(Position loophole) {
        return Optional.ofNullable(partners.get(loophole));
    }
}
