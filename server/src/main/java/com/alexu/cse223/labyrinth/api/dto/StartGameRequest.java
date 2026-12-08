package com.alexu.cse223.labyrinth.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * Body of POST /api/games.
 *
 * @param playerName name of the player, must not be blank
 * @param mazeId id of a maze returned by GET /api/mazes
 * @param level EASY, MEDIUM or HARD
 * @param seed optional seed; the same seed and moves replay identically
 */
public record StartGameRequest(
        @NotBlank(message = "playerName must not be blank") String playerName,
        @NotBlank(message = "mazeId must not be blank") String mazeId,
        @NotBlank(message = "level must not be blank")
        @Pattern(regexp = "EASY|MEDIUM|HARD", message = "level must be EASY, MEDIUM or HARD") String level,
        Long seed) {
}
