package com.alexu.cse223.labyrinth.api.dto;

import java.time.Instant;

/**
 * Structured error body returned for every 4xx and 5xx response. It never
 * contains a stack trace.
 *
 * @param status HTTP status code
 * @param error stable machine-readable code such as GAME_FINISHED
 * @param message human-readable explanation
 * @param timestamp when the error was produced
 */
public record ErrorResponse(int status, String error, String message, Instant timestamp) {
}
