package labyrinth.domain.adapter;

import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class MiniJsonEscapeRejectionsTest {

    @Test
    void rejectsUnknownEscapes() {
        assertThrows(IllegalArgumentException.class, () -> MiniJson.parse("\"a\\xb\""));
    }

    @Test
    void rejectsShortUnicodeEscapes() {
        assertThrows(IllegalArgumentException.class, () -> MiniJson.parse("\"a\\u12\""));
    }

    @Test
    void rejectsNonHexUnicodeEscapes() {
        assertThrows(IllegalArgumentException.class, () -> MiniJson.parse("\"a\\uZZZZ\""));
    }

    @Test
    void rejectsUnclosedStrings() {
        assertThrows(IllegalArgumentException.class, () -> MiniJson.parse("\"abc"));
        assertThrows(IllegalArgumentException.class, () -> MiniJson.parse("\"ab\\"));
    }
}
