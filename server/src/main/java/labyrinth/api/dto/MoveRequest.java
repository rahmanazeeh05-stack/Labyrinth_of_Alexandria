package labyrinth.api.dto;

import labyrinth.domain.model.Direction;
import jakarta.validation.constraints.NotNull;

/**
 * Body of POST /api/games/{id}/moves.
 *
 * @param direction UP, DOWN, LEFT or RIGHT
 */
public record MoveRequest(@NotNull(message = "direction is required") Direction direction) {
}
