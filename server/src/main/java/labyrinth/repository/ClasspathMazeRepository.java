package labyrinth.repository;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import labyrinth.domain.adapter.JsonMazeAdapter;
import labyrinth.domain.adapter.MazeSource;
import labyrinth.domain.adapter.TextMazeAdapter;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.MazeValidator;

/**
 * Loads the bundled mazes from the classpath once, through the Adapter that
 * matches each file format, and validates them so a bad resource fails at
 * start-up instead of in the middle of a game.
 */
public final class ClasspathMazeRepository implements MazeRepository {

    private final Map<String, MazeEntry> entries = new LinkedHashMap<>();

    /**
     * Loads and validates every bundled maze.
     *
     * @throws IllegalStateException if a resource is missing
     * @throws labyrinth.domain.model.InvalidMazeException if a maze breaks the maze rules
     */
    public ClasspathMazeRepository() {
        add("catacombs", "Catacombs of Kom El-Shoqafa", new TextMazeAdapter(read("mazes/catacombs.txt")));
        add("hall", "Hall of Mirrors", new JsonMazeAdapter(read("mazes/hall.json")));
        add("serapeum", "Serapeum of Alexandria", new TextMazeAdapter(read("mazes/serapeum.txt")));
        add("necropolis", "Necropolis of Anfushi", new TextMazeAdapter(read("mazes/necropolis.txt")));
    }

    @Override
    public List<MazeEntry> all() {
        return List.copyOf(new ArrayList<>(entries.values()));
    }

    @Override
    public Optional<MazeEntry> find(String id) {
        return Optional.ofNullable(entries.get(id));
    }

    private void add(String id, String name, MazeSource source) {
        Maze maze = source.load();
        new MazeValidator().validate(maze);
        entries.put(id, new MazeEntry(id, name, maze));
    }

    private static String read(String path) {
        try (InputStream in = ClasspathMazeRepository.class.getClassLoader().getResourceAsStream(path)) {
            if (in == null) {
                throw new IllegalStateException("missing maze resource: " + path);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
