package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.GameState;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/**
 * One game being played: its state, its engine, its clock and the settings it was made with.
 * It is the object the facade will hold for each game id. Build it with GameSessionBuilder.
 */
public final class GameSession {

    private final GameState state;
    private final GameEngine engine;
    private final Clock clock;
    private final long seed;
    private final String level;
    private final Instant startedAt;
    private Instant finishedAt;
    private SessionState current;

    /**
     * Creates a session. Normally GameSessionBuilder does this.
     *
     * @param state the game data
     * @param engine the engine that plays on that state
     * @param clock where the time comes from (a fixed clock in tests)
     * @param seed the seed this game was made with, kept so the game can be replayed
     * @param level the id of the level, for example EASY
     * @throws NullPointerException if any argument is null
     */
    public GameSession(GameState state, GameEngine engine, Clock clock, long seed, String level) {
        this.state = Objects.requireNonNull(state);
        this.engine = Objects.requireNonNull(engine);
        this.clock = Objects.requireNonNull(clock);
        this.seed = seed;
        this.level = Objects.requireNonNull(level);
        this.startedAt = clock.instant();
        this.current = SessionState.of(state.getStatus());
    }

    /**
     * Plays one move. A move after the game ended is refused with GAME_FINISHED.
     *
     * @param direction which way the hero tries to go
     * @return what happened
     * @throws NullPointerException if direction is null
     */
    public TurnResult move(Direction direction) {
        Objects.requireNonNull(direction);
        TurnResult result = current.move(this, direction);
        current = SessionState.of(state.getStatus());
        if (state.getStatus().isFinished() && finishedAt == null) {
            finishedAt = clock.instant();
        }
        return result;
    }

    /**
     * Gives the game data to read (hero, enemies, gems, turn, status).
     *
     * @return the live state of this game
     */
    public GameState getState() {
        return state;
    }

    /**
     * Gives the score now. The time stops counting when the game ends.
     *
     * @return gems collected, turns, lives remaining and elapsed seconds
     */
    public Score score() {
        Instant end = finishedAt != null ? finishedAt : clock.instant();
        long seconds = Duration.between(startedAt, end).getSeconds();
        return new Score(state.getGemsCollected(), state.getTurn(), state.getHero().getLives(), seconds);
    }

    /**
     * Gives the seed of this game. Building a new session with the same seed and settings
     * and playing the same moves gives exactly the same game.
     *
     * @return the seed
     */
    public long getSeed() {
        return seed;
    }

    /**
     * Gives the level id the game was started with.
     *
     * @return the level, for example EASY
     */
    public String getLevel() {
        return level;
    }

    GameEngine engine() {
        return engine;
    }
}
