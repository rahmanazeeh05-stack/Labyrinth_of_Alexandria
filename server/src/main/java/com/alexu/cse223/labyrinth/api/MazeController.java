package com.alexu.cse223.labyrinth.api;

import com.alexu.cse223.labyrinth.api.dto.MazeSummaryDto;
import com.alexu.cse223.labyrinth.facade.GameFacade;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** REST endpoint for the maze catalogue. Talks only to the facade. */
@RestController
@RequestMapping("/api/mazes")
public class MazeController {

    private final GameFacade facade;

    /**
     * Creates the controller.
     *
     * @param facade the game entry point
     */
    public MazeController(GameFacade facade) {
        this.facade = facade;
    }

    /**
     * Handles GET /api/mazes.
     *
     * @return the available mazes
     */
    @GetMapping
    public List<MazeSummaryDto> list() {
        return facade.listMazes();
    }
}
