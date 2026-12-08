package com.alexu.cse223.labyrinth.api;

import com.alexu.cse223.labyrinth.api.dto.ErrorResponse;
import com.alexu.cse223.labyrinth.facade.GameFinishedException;
import com.alexu.cse223.labyrinth.facade.GameNotFoundException;
import com.alexu.cse223.labyrinth.facade.IllegalMoveException;
import com.alexu.cse223.labyrinth.facade.MazeNotFoundException;
import java.time.Instant;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Turns exceptions into structured JSON error bodies with the right HTTP
 * status. Nothing here ever exposes a stack trace to the client.
 */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(ApiExceptionHandler.class);

    /**
     * Unknown game id.
     *
     * @param ex the exception
     * @return 404 GAME_NOT_FOUND
     */
    @ExceptionHandler(GameNotFoundException.class)
    public ResponseEntity<ErrorResponse> gameNotFound(GameNotFoundException ex) {
        return build(HttpStatus.NOT_FOUND, "GAME_NOT_FOUND", ex.getMessage());
    }

    /**
     * Unknown maze id.
     *
     * @param ex the exception
     * @return 404 MAZE_NOT_FOUND
     */
    @ExceptionHandler(MazeNotFoundException.class)
    public ResponseEntity<ErrorResponse> mazeNotFound(MazeNotFoundException ex) {
        return build(HttpStatus.NOT_FOUND, "MAZE_NOT_FOUND", ex.getMessage());
    }

    /**
     * Move into a wall or off the grid.
     *
     * @param ex the exception
     * @return 400 ILLEGAL_MOVE
     */
    @ExceptionHandler(IllegalMoveException.class)
    public ResponseEntity<ErrorResponse> illegalMove(IllegalMoveException ex) {
        return build(HttpStatus.BAD_REQUEST, "ILLEGAL_MOVE", ex.getMessage());
    }

    /**
     * Move on a game that has already ended.
     *
     * @param ex the exception
     * @return 409 GAME_FINISHED
     */
    @ExceptionHandler(GameFinishedException.class)
    public ResponseEntity<ErrorResponse> gameFinished(GameFinishedException ex) {
        return build(HttpStatus.CONFLICT, "GAME_FINISHED", ex.getMessage());
    }

    /**
     * Request body failed bean validation.
     *
     * @param ex the exception
     * @return 400 INVALID_REQUEST listing each failed field
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> invalidBody(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .map(e -> e.getField() + ": " + e.getDefaultMessage())
                .sorted()
                .collect(Collectors.joining("; "));
        return build(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", message);
    }

    /**
     * Body missing, not JSON, or containing an unknown enum value such as a bad direction.
     *
     * @param ex the exception
     * @return 400 MALFORMED_REQUEST
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> unreadableBody(HttpMessageNotReadableException ex) {
        return build(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST",
                "Request body is missing or malformed");
    }

    /**
     * Any unexpected failure. The cause is logged on the server only.
     *
     * @param ex the exception
     * @return 500 INTERNAL_ERROR with a generic message
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> unexpected(Exception ex) {
        LOG.error("Unexpected error", ex);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Unexpected server error");
    }

    private ResponseEntity<ErrorResponse> build(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status)
                .body(new ErrorResponse(status.value(), code, message, Instant.now()));
    }
}
