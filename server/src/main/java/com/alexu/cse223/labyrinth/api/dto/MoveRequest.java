package com.alexu.cse223.labyrinth.api.dto;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import jakarta.validation.constraints.NotNull;

/**
 * Body of POST /api/games/{id}/moves.
 *
 * @param direction UP, DOWN, LEFT or RIGHT
 */
public record MoveRequest(@NotNull(message = "direction is required") Direction direction) {
}
