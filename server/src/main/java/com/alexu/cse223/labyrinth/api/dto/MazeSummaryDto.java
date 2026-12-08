package com.alexu.cse223.labyrinth.api.dto;

/**
 * One entry of the maze catalogue shown on the start screen.
 *
 * @param id identifier to pass as mazeId when starting a game
 * @param name human-readable name
 * @param width grid width in cells
 * @param height grid height in cells
 */
public record MazeSummaryDto(String id, String name, int width, int height) {
}
