package labyrinth.facade;

import java.util.List;
import java.util.function.UnaryOperator;
import labyrinth.api.dto.GameStateDto;
import labyrinth.api.dto.HudDto;
import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.engine.TurnResult;
import labyrinth.domain.events.EventLogListener;
import labyrinth.domain.events.GameEvent;
import labyrinth.domain.events.SimpleEventPublisher;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Maze;
import labyrinth.domain.strategy.LevelStrategyFactory;

/**
 * A live game backed by the real engine. It adapts the domain session to the
 * {@link PlayableGame} the facade works with: it collects the events of each
 * turn through an observer, turns rejected moves into facade exceptions and
 * rebuilds the session on restart with the same maze, level and seed.
 */
final class EngineGame implements PlayableGame {

    private final String id;
    private final String player;
    private final Maze maze;
    private final String level;
    private final long seed;
    private final LevelStrategyFactory levels;
    private final UnaryOperator<GameSessionBuilder> tuning;

    private GameSession session;
    private EventLogListener log;
    private HudProjector hud;
    private List<GameEvent> lastEvents = List.of();

    /**
     * Creates a game with the default session settings.
     *
     * @param id the game id
     * @param player the player name
     * @param maze the maze to play on
     * @param level a level registered in the factory
     * @param seed seed for reproducible randomness, or null to pick one
     * @param levels the registered levels
     */
    EngineGame(String id, String player, Maze maze, String level, Long seed, LevelStrategyFactory levels) {
        this(id, player, maze, level, seed, levels, UnaryOperator.identity());
    }

    /**
     * Creates a game and lets the caller adjust the session builder, for
     * example to switch gems off in a test.
     *
     * @param id the game id
     * @param player the player name
     * @param maze the maze to play on
     * @param level a level registered in the factory
     * @param seed seed for reproducible randomness, or null to pick one
     * @param levels the registered levels
     * @param tuning applied to the builder after the level is configured
     */
    EngineGame(String id, String player, Maze maze, String level, Long seed,
               LevelStrategyFactory levels, UnaryOperator<GameSessionBuilder> tuning) {
        this.id = id;
        this.player = player;
        this.maze = maze;
        this.level = level;
        this.seed = seed != null ? seed : System.nanoTime();
        this.levels = levels;
        this.tuning = tuning;
        newSession();
    }

    @Override
    public String id() {
        return id;
    }

    /**
     * Name of the player who started this game.
     *
     * @return the player name
     */
    String player() {
        return player;
    }

    @Override
    public synchronized void move(Direction d) {
        TurnResult result = session.move(d);
        switch (result.outcome()) {
            case MOVED -> lastEvents = log.drain();
            case BLOCKED_BY_WALL -> throw new IllegalMoveException("Cannot move " + d + ": there is a wall");
            case OFF_GRID -> throw new IllegalMoveException("Cannot move " + d + ": that leaves the maze");
            case GAME_FINISHED -> throw new GameFinishedException(id);
        }
    }

    @Override
    public synchronized void reset() {
        newSession();
    }

    @Override
    public synchronized GameStateDto toDto() {
        return GameStateAssembler.toDto(id, session, lastEvents, hud.hud());
    }

    @Override
    public synchronized HudDto toHud() {
        return hud.hud();
    }

    private void newSession() {
        EventLogListener listener = new EventLogListener();
        SimpleEventPublisher publisher = new SimpleEventPublisher();
        publisher.subscribe(listener);
        GameSessionBuilder builder = levels.configure(new GameSessionBuilder().maze(maze).seed(seed), level)
                .eventPublisher(publisher);
        session = tuning.apply(builder).build();
        hud = new HudProjector(maze, session.getLevel(),
                session.getState().getHero().getPosition(), session.getState().getHero().getLives());
        publisher.subscribe(hud);
        log = listener;
        lastEvents = List.of();
    }
}
