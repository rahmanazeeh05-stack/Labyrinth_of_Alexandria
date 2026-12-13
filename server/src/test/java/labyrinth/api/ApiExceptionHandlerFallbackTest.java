package labyrinth.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import labyrinth.api.dto.ErrorResponse;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;

class ApiExceptionHandlerFallbackTest {

    private final ApiExceptionHandler handler = new ApiExceptionHandler();

    @Test
    void problemDetailDetailWinsWhenPresent() {
        ProblemDetail detail = ProblemDetail.forStatus(400);
        detail.setDetail("custom detail");
        ResponseEntity<Object> response = handler.handleExceptionInternal(
                new RuntimeException("boom"), detail, new HttpHeaders(), HttpStatus.BAD_REQUEST, null);
        ErrorResponse body = (ErrorResponse) response.getBody();
        assertEquals(400, body.status());
        assertEquals("BAD_REQUEST", body.error());
        assertEquals("custom detail", body.message());
    }

    @Test
    void fallsBackToTheReasonPhraseWithoutDetail() {
        ProblemDetail detail = ProblemDetail.forStatus(404);
        ResponseEntity<Object> response = handler.handleExceptionInternal(
                new RuntimeException("boom"), detail, new HttpHeaders(), HttpStatus.NOT_FOUND, null);
        ErrorResponse body = (ErrorResponse) response.getBody();
        assertEquals(404, body.status());
        assertEquals("NOT_FOUND", body.error());
        assertEquals("Not Found", body.message());
    }

    @Test
    void fallsBackToTheReasonPhraseForNonProblemBodies() {
        ResponseEntity<Object> response = handler.handleExceptionInternal(
                new RuntimeException("boom"), "raw", new HttpHeaders(), HttpStatus.METHOD_NOT_ALLOWED, null);
        ErrorResponse body = (ErrorResponse) response.getBody();
        assertEquals(405, body.status());
        assertEquals("METHOD_NOT_ALLOWED", body.error());
        assertEquals("Method Not Allowed", body.message());
    }
}
