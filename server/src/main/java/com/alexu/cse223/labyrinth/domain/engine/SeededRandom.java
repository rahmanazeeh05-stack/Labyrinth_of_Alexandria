package com.alexu.cse223.labyrinth.domain.engine;

import java.util.Random;

/** A RandomSource that starts from a seed. The same seed always gives the same numbers. */
public final class SeededRandom implements RandomSource {

    private final Random random;

    /**
     * Creates the generator.
     *
     * @param seed the starting number, any value is allowed (also negative or 0)
     */
    public SeededRandom(long seed) {
        this.random = new Random(seed);
    }

    @Override
    public int nextInt(int bound) {
        return random.nextInt(bound);
    }

    @Override
    public double nextDouble() {
        return random.nextDouble();
    }
}
