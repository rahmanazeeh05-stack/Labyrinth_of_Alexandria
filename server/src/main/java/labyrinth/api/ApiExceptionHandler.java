package labyrinth.api;

import java.time.Instant;
import java.util.stream.Collectors;
import labyrinth.api.dto.ErrorResponse;
import labyrinth.facade.GameFinishedException;
import labyrinth.facade.GameNotFoundException;
import labyrinth.facade.IllegalMoveException;
import labyrinth.facade.MazeNotFoundException;
import labyrinth.facade.UnknownLevelException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Turns exceptions into structured JSON error bodies with the right HTTP
 * status. It extends Spring's base handler so framework errors such as a wrong
 * HTTP method (405) or an unsupported media type (415) get the same body and
 * their own status instead of a generic 500. Nothing here ever exposes a
 * stack trace to the client.
 */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger LOG = LoggerFactory.getLogger(ApiExceptionHandler.class);

    /** Creates the handler. */
    public ApiExceptionHandler() {
    }

    /**
     * Unknown game id.
     *
     * @param ex the exception
     * @return 404 GAME_NOT_FOUND
     */
    @ExceptionHandler(GameNotFoundException.class)
    public ResponseEntity<Object> gameNotFound(GameNotFoundException ex) {
        return build(HttpStatus.NOT_FOUND, "GAME_NOT_FOUND", ex.getMessage());
    }

    /**
     * Unknown maze id.
     *
     * @param ex the exception
     * @return 404 MAZE_NOT_FOUND
     */
    @ExceptionHandler(MazeNotFoundException.class)
    public ResponseEntity<Object> mazeNotFound(MazeNotFoundException ex) {
        return build(HttpStatus.NOT_FOUND, "MAZE_NOT_FOUND", ex.getMessage());
    }

    /**
     * Level that is not registered.
     *
     * @param ex the exception
     * @return 400 UNKNOWN_LEVEL
     */
    @ExceptionHandler(UnknownLevelException.class)
    public ResponseEntity<Object> unknownLevel(UnknownLevelException ex) {
        return build(HttpStatus.BAD_REQUEST, "UNKNOWN_LEVEL", ex.getMessage());
    }

    /**
     * Move into a wall or off the grid.
     *
     * @param ex the exception
     * @return 400 ILLEGAL_MOVE
     */
    @ExceptionHandler(IllegalMoveException.class)
    public ResponseEntity<Object> illegalMove(IllegalMoveException ex) {
        return build(HttpStatus.BAD_REQUEST, "ILLEGAL_MOVE", ex.getMessage());
    }

    /**
     * Move on a game that has already ended.
     *
     * @param ex the exception
     * @return 409 GAME_FINISHED
     */
    @ExceptionHandler(GameFinishedException.class)
    public ResponseEntity<Object> gameFinished(GameFinishedException ex) {
        return build(HttpStatus.CONFLICT, "GAME_FINISHED", ex.getMessage());
    }

    /**
     * Any unexpected failure. The cause is logged on the server only.
     *
     * @param ex the exception
     * @return 500 INTERNAL_ERROR with a generic message
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Object> unexpected(Exception ex) {
        LOG.error("Unexpected error", ex);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Unexpected server error");
    }

    /**
     * Request body failed bean validation.
     *
     * @param ex the exception
     * @param headers response headers
     * @param status the status Spring chose
     * @param request the current request
     * @return 400 INVALID_REQUEST listing each failed field
     */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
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
     * @param headers response headers
     * @param status the status Spring chose
     * @param request the current request
     * @return 400 MALFORMED_REQUEST
     */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return build(HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST", "Request body is missing or malformed");
    }

    /**
     * Every other framework error (405, 415, unknown route and so on) keeps
     * its own status and gets the structured body.
     *
     * @param ex the exception
     * @param body the body Spring prepared, if any
     * @param headers response headers
     * @param statusCode the status Spring chose
     * @param request the current request
     * @return the structured error with that status
     */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
        HttpStatus resolved = HttpStatus.valueOf(statusCode.value());
        String message = body instanceof ProblemDetail detail && detail.getDetail() != null
                ? detail.getDetail()
                : resolved.getReasonPhrase();
        return ResponseEntity.status(statusCode).headers(headers)
                .body(new ErrorResponse(resolved.value(), resolved.name(), message, Instant.now()));
    }

    private ResponseEntity<Object> build(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status)
                .body(new ErrorResponse(status.value(), code, message, Instant.now()));
    }
}
