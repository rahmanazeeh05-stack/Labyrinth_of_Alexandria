package com.alexu.cse223.labyrinth.api.dto;

/**
 * A grid coordinate as sent to the client.
 *
 * @param x column, 0 at the left edge
 * @param y row, 0 at the top edge
 */
public record PositionDto(int x, int y) {
}
