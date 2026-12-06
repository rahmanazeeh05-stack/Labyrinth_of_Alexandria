package com.alexu.cse223.labyrinth.domain.engine;

import java.util.ArrayDeque;
import java.util.Deque;

/** A RandomSource for tests: it gives back the numbers it was told to, in order. */
public final class ScriptedRandom implements RandomSource {

    private final Deque<Double> doubles = new ArrayDeque<>();
    private final Deque<Integer> ints = new ArrayDeque<>();

    /** Adds the numbers that nextDouble() will return. */
    public ScriptedRandom doubles(double... values) {
        for (double v : values) {
            doubles.add(v);
        }
        return this;
    }

    /** Adds the numbers that nextInt() will return. */
    public ScriptedRandom ints(int... values) {
        for (int v : values) {
            ints.add(v);
        }
        return this;
    }

    @Override
    public int nextInt(int bound) {
        return ints.remove();
    }

    @Override
    public double nextDouble() {
        return doubles.remove();
    }
}
