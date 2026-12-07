package labyrinth.domain.adapter;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class MiniJsonTest {

    @Test
    void readsNestedValues() {
        Object value = MiniJson.parse(" { \"a\" : [1, 2.5, true, false, null, \"x\"], \"b\": {} } ");
        Map<?, ?> object = (Map<?, ?>) value;
        List<?> list = (List<?>) object.get("a");
        assertEquals(1.0, list.get(0));
        assertEquals(2.5, list.get(1));
        assertEquals(Boolean.TRUE, list.get(2));
        assertEquals(Boolean.FALSE, list.get(3));
        assertNull(list.get(4));
        assertEquals("x", list.get(5));
        assertEquals(Map.of(), object.get("b"));
    }

    @Test
    void readsEscapesInStrings() {
        assertEquals("a\"b\\c/d\n\tA", MiniJson.parse("\"a\\\"b\\\\c\\/d\\n\\t\\u0041\""));
    }

    @Test
    void rejectsBrokenInput() {
        for (String bad : new String[] {"", "{", "[1,", "{\"a\" 1}", "{1:2}", "\"open", "tru", "[1 2]", "\"\\q\"", "\"\\u12\"", "1 2", "@"}) {
            assertThrows(IllegalArgumentException.class, () -> MiniJson.parse(bad), "should reject: " + bad);
        }
    }
}
