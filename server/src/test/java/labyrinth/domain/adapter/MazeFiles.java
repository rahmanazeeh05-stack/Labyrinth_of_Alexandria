package labyrinth.domain.adapter;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Test helper: reads a maze file that ships in src/main/resources/mazes. */
public final class MazeFiles {

    private MazeFiles() {
    }

    public static String read(String name) {
        try (InputStream in = MazeFiles.class.getResourceAsStream("/mazes/" + name)) {
            if (in == null) {
                throw new IllegalStateException("missing resource /mazes/" + name);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
