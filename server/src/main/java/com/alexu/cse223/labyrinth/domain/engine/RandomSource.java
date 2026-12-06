package com.alexu.cse223.labyrinth.domain.engine;

/**
 * The only place the game gets random numbers from. Nobody calls Math.random(): the game
 * asks a RandomSource instead, so a test can give it fixed numbers and a seeded game
 * replays exactly the same way every time.
 */
public interface RandomSource {

    /**
     * Gives a whole number from 0 up to, but not including, bound.
     *
     * @param bound the limit, must be above 0
     * @return a number from 0 to bound - 1
     * @throws IllegalArgumentException if bound is 0 or negative
     */
    int nextInt(int bound);

    /**
     * Gives a decimal number from 0 (included) up to 1 (not included). Compare it with a
     * probability: a chance of 0.15 happens when the number is below 0.15.
     *
     * @return a number from 0.0 up to, but not including, 1.0
     */
    double nextDouble();
}
