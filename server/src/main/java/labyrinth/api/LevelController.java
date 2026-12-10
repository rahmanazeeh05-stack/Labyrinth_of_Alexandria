package labyrinth.api;

import labyrinth.facade.GameFacade;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoint for the available levels. Talks only to the facade. */
@RestController
@RequestMapping("/api/levels")
public class LevelController {

    private final GameFacade facade;

    /**
     * Creates the controller.
     *
     * @param facade the game entry point
     */
    public LevelController(GameFacade facade) {
        this.facade = facade;
    }

    /**
     * Handles GET /api/levels.
     *
     * @return the level ids in the order they were registered
     */
    @GetMapping
    public List<String> list() {
        return facade.listLevels();
    }
}
