package com.alexu.cse223.labyrinth.api.dto;

/**
 * The hero as sent to the client.
 *
 * @param x column of the hero
 * @param y row of the hero
 * @param lives lives remaining, between 0 and 5
 */
public record HeroDto(int x, int y, int lives) {
}
