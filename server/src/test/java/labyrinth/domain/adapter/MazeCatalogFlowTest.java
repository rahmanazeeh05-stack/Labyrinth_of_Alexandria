package labyrinth.domain.adapter;

import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.MazeValidator;
import labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The two shipped mazes: one JSON, one legacy text. Each must load and pass the validator. */
class MazeCatalogFlowTest {

    private final MazeValidator validator = new MazeValidator();

    @Test
    void theJsonMazeLoadsAndIsPlayable() {
        Maze maze = new JsonMazeAdapter(MazeFiles.read("hall.json")).load();
        assertEquals(List.of(), validator.findProblems(maze));
        assertTrue(new GameSessionBuilder().maze(maze).seed(1).build().getState().getEnemies().size() > 0);
    }

    @Test
    void theTextMazeLoadsAndIsPlayable() {
        Maze maze = new TextMazeAdapter(MazeFiles.read("catacombs.txt")).load();
        assertEquals(List.of(), validator.findProblems(maze));
        GameSession session = new GameSessionBuilder().maze(maze).seed(1).build();
        assertEquals(maze.entrance().get(), session.getState().getHero().getPosition());
    }

    @Test
    void theSameMazeInBothFormatsGivesTheSameGrid() {
        String drawing = MazeFiles.read("catacombs.txt");
        Maze fromText = new TextMazeAdapter(drawing).load();
        Maze fromJson = new JsonMazeAdapter(toJson(drawing)).load();
        assertSameGrid(fromText, fromJson);
    }

    @Test
    void theTwoShippedMazesAreDifferent() {
        Maze json = new JsonMazeAdapter(MazeFiles.read("hall.json")).load();
        Maze text = new TextMazeAdapter(MazeFiles.read("catacombs.txt")).load();
        assertTrue(json.getWidth() != text.getWidth() || json.getHeight() != text.getHeight());
    }

    // Writes a text drawing as the JSON document of the API: one list of cell names per row.
    private static String toJson(String drawing) {
        StringBuilder json = new StringBuilder("{\"cells\":[");
        String[] rows = drawing.strip().split("\\R");
        for (int y = 0; y < rows.length; y++) {
            json.append(y == 0 ? "[" : ",[");
            for (int x = 0; x < rows[y].length(); x++) {
                String name = new TextMazeAdapter(String.valueOf(rows[y].charAt(x))).load()
                        .typeAt(new Position(0, 0)).name();
                json.append(x == 0 ? "" : ",").append('"').append(name).append('"');
            }
            json.append("]");
        }
        return json.append("]}").toString();
    }

    private static void assertSameGrid(Maze a, Maze b) {
        assertEquals(a.getWidth(), b.getWidth());
        assertEquals(a.getHeight(), b.getHeight());
        for (int y = 0; y < a.getHeight(); y++) {
            for (int x = 0; x < a.getWidth(); x++) {
                Position p = new Position(x, y);
                assertEquals(a.typeAt(p), b.typeAt(p));
            }
        }
    }
}
