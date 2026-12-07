package labyrinth.domain.adapter;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A tiny JSON reader, just enough for maze files. It returns Map (object), List (array),
 * String, Double, Boolean or null. Not meant for general use.
 */
final class MiniJson {

    private final String s;
    private int i = 0;

    private MiniJson(String s) {
        this.s = s;
    }

    /**
     * Reads one JSON value that fills the whole text.
     *
     * @param text the JSON text
     * @return the value as described in the class description
     * @throws IllegalArgumentException if the text is not valid JSON, the message says where
     */
    static Object parse(String text) {
        MiniJson reader = new MiniJson(text);
        Object value = reader.value();
        reader.skipSpaces();
        if (reader.i != text.length()) {
            throw reader.error("extra text after the value");
        }
        return value;
    }

    private Object value() {
        skipSpaces();
        if (i >= s.length()) {
            throw error("unexpected end");
        }
        char c = s.charAt(i);
        return switch (c) {
            case '{' -> object();
            case '[' -> array();
            case '"' -> string();
            case 't' -> literal("true", Boolean.TRUE);
            case 'f' -> literal("false", Boolean.FALSE);
            case 'n' -> literal("null", null);
            default -> number();
        };
    }

    private Map<String, Object> object() {
        Map<String, Object> map = new LinkedHashMap<>();
        i++; // {
        skipSpaces();
        if (peek('}')) {
            i++;
            return map;
        }
        while (true) {
            skipSpaces();
            if (!peek('"')) {
                throw error("expected a string key");
            }
            String key = string();
            skipSpaces();
            expect(':');
            map.put(key, value());
            skipSpaces();
            if (peek(',')) {
                i++;
            } else {
                expect('}');
                return map;
            }
        }
    }

    private List<Object> array() {
        List<Object> list = new ArrayList<>();
        i++; // [
        skipSpaces();
        if (peek(']')) {
            i++;
            return list;
        }
        while (true) {
            list.add(value());
            skipSpaces();
            if (peek(',')) {
                i++;
            } else {
                expect(']');
                return list;
            }
        }
    }

    private String string() {
        StringBuilder out = new StringBuilder();
        i++; // opening quote
        while (i < s.length()) {
            char c = s.charAt(i++);
            if (c == '"') {
                return out.toString();
            }
            if (c != '\\') {
                out.append(c);
                continue;
            }
            if (i >= s.length()) {
                break;
            }
            char escaped = s.charAt(i++);
            switch (escaped) {
                case '"', '\\', '/' -> out.append(escaped);
                case 'b' -> out.append('\b');
                case 'f' -> out.append('\f');
                case 'n' -> out.append('\n');
                case 'r' -> out.append('\r');
                case 't' -> out.append('\t');
                case 'u' -> {
                    if (i + 4 > s.length()) {
                        throw error("bad \\u escape");
                    }
                    try {
                        out.append((char) Integer.parseInt(s.substring(i, i + 4), 16));
                    } catch (NumberFormatException e) {
                        throw error("bad \\u escape");
                    }
                    i += 4;
                }
                default -> throw error("unknown escape \\" + escaped);
            }
        }
        throw error("string is not closed");
    }

    private Object number() {
        int start = i;
        while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) {
            i++;
        }
        try {
            return Double.valueOf(s.substring(start, i));
        } catch (NumberFormatException e) {
            i = start;
            throw error("unexpected character '" + s.charAt(i) + "'");
        }
    }

    private Object literal(String word, Object result) {
        if (!s.startsWith(word, i)) {
            throw error("unexpected character '" + s.charAt(i) + "'");
        }
        i += word.length();
        return result;
    }

    private void skipSpaces() {
        while (i < s.length() && Character.isWhitespace(s.charAt(i))) {
            i++;
        }
    }

    private boolean peek(char c) {
        return i < s.length() && s.charAt(i) == c;
    }

    private void expect(char c) {
        if (!peek(c)) {
            throw error("expected '" + c + "'");
        }
        i++;
    }

    private IllegalArgumentException error(String message) {
        return new IllegalArgumentException(message + " at position " + i);
    }
}
