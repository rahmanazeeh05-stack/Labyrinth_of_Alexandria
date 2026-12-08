package com.alexu.cse223.labyrinth.api;

import com.alexu.cse223.labyrinth.api.dto.GameStateDto;
import com.alexu.cse223.labyrinth.api.dto.HudDto;
import com.alexu.cse223.labyrinth.api.dto.MoveRequest;
import com.alexu.cse223.labyrinth.api.dto.StartGameRequest;
import com.alexu.cse223.labyrinth.facade.GameFacade;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoints for games. It only maps HTTP to facade calls and back; no
 * game knowledge lives here.
 */
@RestController
@RequestMapping("/api/games")
public class GameController {

    private final GameFacade facade;

    /**
     * Creates the controller.
     *
     * @param facade the game entry point
     */
    public GameController(GameFacade facade) {
        this.facade = facade;
    }

    /**
     * Handles POST /api/games.
     *
     * @param request validated start parameters
     * @return 201 with the new game and a Location header
     */
    @PostMapping
    public ResponseEntity<GameStateDto> start(@Valid @RequestBody StartGameRequest request) {
        GameStateDto state = facade.startGame(
                request.playerName(), request.mazeId(), request.level(), request.seed());
        return ResponseEntity.created(URI.create("/api/games/" + state.gameId())).body(state);
    }

    /**
     * Handles GET /api/games/{id}.
     *
     * @param id game id
     * @return the current state
     */
    @GetMapping("/{id}")
    public GameStateDto get(@PathVariable String id) {
        return facade.getGame(id);
    }

    /**
     * Handles POST /api/games/{id}/moves.
     *
     * @param id game id
     * @param request the direction to move
     * @return the state after the turn with its events
     */
    @PostMapping("/{id}/moves")
    public GameStateDto move(@PathVariable String id, @Valid @RequestBody MoveRequest request) {
        return facade.move(id, request.direction());
    }

    /**
     * Handles GET /api/games/{id}/hud.
     *
     * @param id game id
     * @return the HUD values
     */
    @GetMapping("/{id}/hud")
    public HudDto hud(@PathVariable String id) {
        return facade.getHud(id);
    }

    /**
     * Handles POST /api/games/{id}/restart.
     *
     * @param id game id
     * @return the fresh initial state
     */
    @PostMapping("/{id}/restart")
    public GameStateDto restart(@PathVariable String id) {
        return facade.restart(id);
    }

    /**
     * Handles DELETE /api/games/{id}.
     *
     * @param id game id
     * @return 204 with no body
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable String id) {
        facade.delete(id);
        return ResponseEntity.noContent().build();
    }
}
