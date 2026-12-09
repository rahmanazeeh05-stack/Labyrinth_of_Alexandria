package labyrinth.api.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Body of POST /api/games.
 *
 * @param playerName name of the player, must not be blank
 * @param mazeId id of a maze returned by GET /api/mazes
 * @param level a registered level such as EASY, MEDIUM or HARD (case-insensitive)
 * @param seed optional seed; the same seed and moves replay identically
 */
public record StartGameRequest(
        @NotBlank(message = "playerName must not be blank") String playerName,
        @NotBlank(message = "mazeId must not be blank") String mazeId,
        @NotBlank(message = "level must not be blank") String level,
        Long seed) {
}
