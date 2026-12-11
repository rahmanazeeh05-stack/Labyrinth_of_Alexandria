package labyrinth.domain.creation;

import labyrinth.domain.engine.EnemyMover;
import labyrinth.domain.engine.GameEngine;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.engine.GemSpawner;
import labyrinth.domain.engine.RandomSource;
import labyrinth.domain.engine.SeededRandom;
import labyrinth.domain.events.GameEventPublisher;
import labyrinth.domain.events.ObservableGameEngine;
import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.InhabitantFactory;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.MazeValidator;
import labyrinth.domain.model.Position;

import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * Builder pattern: puts a GameSession together from many settings, most of them optional.
 * Only the maze is required. Calling build() again with the same settings and the same seed
 * gives a new game that is identical to the first one, which is how a restart works.
 */
public final class GameSessionBuilder {

    /** Chance of a gem per turn when nothing else is set. */
    public static final double DEFAULT_GEM_PROBABILITY = 0.15;
    /** Most gems on the board at once when nothing else is set. */
    public static final int DEFAULT_MAX_GEMS = 3;
    /** Number of enemies when nothing else is set. */
    public static final int DEFAULT_ENEMY_COUNT = 2;
    /** Enemies never start closer than this many steps to the entrance. */
    public static final int MIN_ENEMY_DISTANCE = 3;

    private Maze maze;
    private Long seed;
    private double gemProbability = DEFAULT_GEM_PROBABILITY;
    private int maxGems = DEFAULT_MAX_GEMS;
    private int enemyCount = DEFAULT_ENEMY_COUNT;
    private String level = "EASY";
    private Clock clock = Clock.systemUTC();
    private EnemyMover enemyMover = EnemyMover.STAND_STILL;
    private GameEventPublisher eventPublisher;
    private InhabitantFactory inhabitants = new StandardInhabitantFactory();

    /** Creates a builder with all the default settings. Only the maze is still missing. */
    public GameSessionBuilder() {
    }

    /**
     * Sets the maze to play in. It is checked by MazeValidator when build() runs.
     *
     * @param maze the maze
     * @return this builder, so calls can be chained
     * @throws NullPointerException if maze is null
     */
    public GameSessionBuilder maze(Maze maze) {
        this.maze = Objects.requireNonNull(maze);
        return this;
    }

    /**
     * Sets the seed. Same seed and same settings means the same game. If you never call it,
     * a seed is taken from the system clock, and the session keeps it in getSeed().
     *
     * @param seed any number
     * @return this builder
     */
    public GameSessionBuilder seed(long seed) {
        this.seed = seed;
        return this;
    }

    /**
     * Sets the chance of a gem appearing each turn.
     *
     * @param probability from 0 (never) to 1 (every turn)
     * @return this builder
     * @throws IllegalArgumentException if it is outside 0 to 1
     */
    public GameSessionBuilder gemProbability(double probability) {
        if (probability < 0 || probability > 1) {
            throw new IllegalArgumentException("gem probability must be between 0 and 1");
        }
        this.gemProbability = probability;
        return this;
    }

    /**
     * Sets the most gems that can lie on the board at the same time.
     *
     * @param maxGems 0 or more, 0 means no gems at all
     * @return this builder
     * @throws IllegalArgumentException if it is negative
     */
    public GameSessionBuilder maxGems(int maxGems) {
        if (maxGems < 0) {
            throw new IllegalArgumentException("max gems must not be negative");
        }
        this.maxGems = maxGems;
        return this;
    }

    /**
     * Sets how many enemies start in the maze. The spec asks for at least two in a real game,
     * but tests may use 0.
     *
     * @param enemyCount 0 or more
     * @return this builder
     * @throws IllegalArgumentException if it is negative
     */
    public GameSessionBuilder enemyCount(int enemyCount) {
        if (enemyCount < 0) {
            throw new IllegalArgumentException("enemy count must not be negative");
        }
        this.enemyCount = enemyCount;
        return this;
    }

    /**
     * Sets the level id. The builder only stores it for the HUD: the level decides how enemies
     * move, and that is chosen outside this class, so a new level needs no change here.
     *
     * @param level the level id, for example EASY, MEDIUM or HARD
     * @return this builder
     * @throws NullPointerException if level is null
     */
    public GameSessionBuilder level(String level) {
        this.level = Objects.requireNonNull(level);
        return this;
    }

    /**
     * Sets the clock used for the elapsed time. Tests give a fixed clock.
     *
     * @param clock the clock
     * @return this builder
     * @throws NullPointerException if clock is null
     */
    public GameSessionBuilder clock(Clock clock) {
        this.clock = Objects.requireNonNull(clock);
        return this;
    }

    /**
     * Sets how the enemies move. If you never call it they stand still.
     *
     * @param enemyMover the movement logic, for example the strategy of the chosen level
     * @return this builder
     * @throws NullPointerException if enemyMover is null
     */
    public GameSessionBuilder enemyMover(EnemyMover enemyMover) {
        this.enemyMover = Objects.requireNonNull(enemyMover);
        return this;
    }

    /**
     * Sets where the events of each turn are sent (Observer pattern). Without it the game
     * still works and nobody is told. The same publisher can be used again after a restart,
     * so the listeners stay subscribed.
     *
     * @param eventPublisher the publisher, listeners subscribe to it
     * @return this builder, so calls can be chained
     * @throws NullPointerException if eventPublisher is null
     */
    public GameSessionBuilder eventPublisher(GameEventPublisher eventPublisher) {
        this.eventPublisher = Objects.requireNonNull(eventPublisher);
        return this;
    }

    /**
     * Sets the factory that makes the hero, the enemies and the gems (Abstract Factory). If you
     * never call it, StandardInhabitantFactory is used.
     *
     * @param factory the factory
     * @return this builder
     * @throws NullPointerException if factory is null
     */
    public GameSessionBuilder inhabitants(InhabitantFactory factory) {
        this.inhabitants = Objects.requireNonNull(factory);
        return this;
    }

    /**
     * Builds a new game: checks the maze, puts the hero on the entrance, places the enemies
     * on random floor cells and creates the engine. Each call gives a fresh game.
     *
     * @return the new session, status IN_PROGRESS, turn 0
     * @throws IllegalStateException if the maze was never set
     * @throws labyrinth.domain.model.InvalidMazeException if the maze breaks a rule (size, entrance, exits, loopholes)
     * @throws IllegalArgumentException if there are not enough floor cells for the enemies
     */
    public GameSession build() {
        if (maze == null) {
            throw new IllegalStateException("a maze is needed: call maze(...) first");
        }
        new MazeValidator().validate(maze);

        long usedSeed = seed != null ? seed : System.nanoTime();
        RandomSource random = new SeededRandom(usedSeed);

        Hero hero = inhabitants.createHero(maze.entrance().get());
        GameState state = new GameState(maze, hero, placeEnemies(random), List.of());
        GemSpawner spawner = new GemSpawner(random, inhabitants, gemProbability, maxGems);
        GameEngine engine = eventPublisher == null
                ? new GameEngine(state, spawner, enemyMover, random)
                : new ObservableGameEngine(state, spawner, enemyMover, random, eventPublisher);
        return new GameSession(state, engine, clock, usedSeed, level);
    }

    private List<Enemy> placeEnemies(RandomSource random) {
        Position entrance = maze.entrance().get();
        List<Position> candidates = new ArrayList<>();
        for (Position p : maze.positionsOf(CellType.FLOOR)) {
            if (p.manhattanDistanceTo(entrance) >= MIN_ENEMY_DISTANCE) {
                candidates.add(p);
            }
        }
        if (enemyCount > candidates.size()) {
            throw new IllegalArgumentException("not enough floor cells for " + enemyCount + " enemies");
        }
        List<Enemy> enemies = new ArrayList<>();
        for (int i = 0; i < enemyCount; i++) {
            Position chosen = candidates.remove(random.nextInt(candidates.size()));
            enemies.add(inhabitants.createEnemy(chosen));
        }
        return enemies;
    }
}