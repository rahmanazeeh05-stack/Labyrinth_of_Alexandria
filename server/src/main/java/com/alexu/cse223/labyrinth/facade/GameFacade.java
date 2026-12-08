package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.api.dto.GameStateDto;
import com.alexu.cse223.labyrinth.api.dto.HudDto;
import com.alexu.cse223.labyrinth.api.dto.MazeSummaryDto;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * The single entry point from the REST layer into the game. Controllers call
 * only this class. It keeps games in the registry and delegates play to the
 * {@link PlayableGame} it finds there. The public methods are the frozen
 * contract and stay unchanged when the real engine replaces the stub.
 */
@Service
public class GameFacade {

    private final GameRegistry registry;

    /**
     * Creates the facade.
     *
     * @param registry the store of live games and the maze catalogue
     */
    public GameFacade(GameRegistry registry) {
        this.registry = registry;
    }

    /**
     * Lists the mazes a game can be started on.
     *
     * @return the maze catalogue, never empty
     */
    public List<MazeSummaryDto> listMazes() {
        return registry.mazes();
    }

    /**
     * Creates a game with the hero on the entrance, full starting lives and turn 0.
     *
     * @param player name of the player
     * @param mazeId id of a maze from {@link #listMazes()}
     * @param level EASY, MEDIUM or HARD
     * @param seed optional seed for reproducible randomness, may be null
     * @return the initial state of the new game, including its id
     * @throws MazeNotFoundException if mazeId is not in the catalogue
     */
    public GameStateDto startGame(String player, String mazeId, String level, Long seed) {
        if (!registry.hasMaze(mazeId)) {
            throw new MazeNotFoundException(mazeId);
        }
        PlayableGame game = createGame(registry.nextGameId(), player, mazeId, level, seed);
        registry.put(game);
        return game.toDto();
    }

    /**
     * Plays one turn.
     *
     * @param gameId id of the game
     * @param d direction the hero tries to move
     * @return the state after the turn, with the events the turn produced
     * @throws GameNotFoundException if gameId is unknown
     * @throws GameFinishedException if the game is already WON or LOST
     * @throws IllegalMoveException if the move hits a wall or leaves the grid; the turn is not consumed
     */
    public GameStateDto move(String gameId, Direction d) {
        PlayableGame game = find(gameId);
        game.move(d);
        return game.toDto();
    }

    /**
     * Reads the HUD values of a game.
     *
     * @param gameId id of the game
     * @return lives, position, turn, gems, level and compass bearing
     * @throws GameNotFoundException if gameId is unknown
     */
    public HudDto getHud(String gameId) {
        return find(gameId).toHud();
    }

    /**
     * Resets a game to its initial state while keeping its id, maze and level.
     *
     * @param gameId id of the game
     * @return the fresh initial state
     * @throws GameNotFoundException if gameId is unknown
     */
    public GameStateDto restart(String gameId) {
        PlayableGame game = find(gameId);
        game.reset();
        return game.toDto();
    }

    /**
     * Reads the current state of a game without changing it.
     *
     * @param gameId id of the game
     * @return the current state
     * @throws GameNotFoundException if gameId is unknown
     */
    public GameStateDto getGame(String gameId) {
        return find(gameId).toDto();
    }

    /**
     * Removes a game.
     *
     * @param gameId id of the game
     * @throws GameNotFoundException if gameId is unknown
     */
    public void delete(String gameId) {
        if (!registry.remove(gameId)) {
            throw new GameNotFoundException(gameId);
        }
    }

    /**
     * The one place that decides which implementation backs a new game. When
     * the engine is ready, this is the only line that changes: return an
     * adapter around the engine instead of the stub.
     */
    private PlayableGame createGame(String id, String player, String mazeId, String level, Long seed) {
        return new CannedGame(id, level);
    }

    private PlayableGame find(String gameId) {
        return registry.find(gameId).orElseThrow(() -> new GameNotFoundException(gameId));
    }
}
