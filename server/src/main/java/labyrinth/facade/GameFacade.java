package labyrinth.facade;

import java.util.List;
import labyrinth.api.dto.GameStateDto;
import labyrinth.api.dto.HudDto;
import labyrinth.api.dto.MazeSummaryDto;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Maze;
import labyrinth.domain.strategy.LevelStrategyFactory;
import org.springframework.stereotype.Service;

/**
 * The single entry point from the REST layer into the game. Controllers call
 * only this class. It keeps games in the registry, creates them on the real
 * engine and delegates play to the {@link PlayableGame} it finds there.
 */
@Service
public class GameFacade {

    private final GameRegistry registry;
    private final LevelStrategyFactory levels;

    /**
     * Creates the facade.
     *
     * @param registry the store of live games and the maze catalogue
     * @param levels the registered difficulty levels
     */
    public GameFacade(GameRegistry registry, LevelStrategyFactory levels) {
        this.registry = registry;
        this.levels = levels;
    }

    /**
     * Lists the ids of the levels a game can be started with, in the order they were
     * registered. A level added in the configuration shows up here without any change.
     *
     * @return the level ids, for example EASY, MEDIUM, HARD
     */
    public List<String> listLevels() {
        return List.copyOf(levels.levelIds());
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
     * @param level a registered level, case-insensitive
     * @param seed optional seed; the same seed and moves replay identically, may be null
     * @return the initial state of the new game, including its id
     * @throws MazeNotFoundException if mazeId is not in the catalogue
     * @throws UnknownLevelException if level is not registered
     */
    public GameStateDto startGame(String player, String mazeId, String level, Long seed) {
        Maze maze = registry.findMaze(mazeId).orElseThrow(() -> new MazeNotFoundException(mazeId));
        requireKnownLevel(level);
        PlayableGame game = new EngineGame(registry.nextGameId(), player, maze, level, seed, levels);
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
     * Resets a game to its initial state while keeping its id, maze, level and seed.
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

    private void requireKnownLevel(String level) {
        try {
            levels.level(level);
        } catch (IllegalArgumentException e) {
            throw new UnknownLevelException(level, levels.levelIds());
        }
    }

    private PlayableGame find(String gameId) {
        return registry.find(gameId).orElseThrow(() -> new GameNotFoundException(gameId));
    }
}
