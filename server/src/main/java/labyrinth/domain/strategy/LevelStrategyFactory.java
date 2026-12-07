package labyrinth.domain.strategy;

import labyrinth.domain.creation.GameSessionBuilder;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Knows the difficulty levels: for each level id, how many enemies there are and which
 * strategy moves them (Factory + Strategy). It configures Student 1's GameSessionBuilder, so
 * the builder and the engine never learn the names of the levels.
 * <p>
 * Adding a fourth level = one new EnemyMovementStrategy class and one register(...) call.
 */
public final class LevelStrategyFactory {

    /**
     * One difficulty level.
     *
     * @param id the level name in upper case, for example EASY
     * @param enemyCount how many enemies the level has
     * @param strategy how its enemies move
     */
    public record Level(String id, int enemyCount, EnemyMovementStrategy strategy) {
    }

    private final Map<String, Level> levels = new LinkedHashMap<>();

    /**
     * Creates a factory with no levels. Most callers want withDefaultLevels().
     */
    public LevelStrategyFactory() {
    }

    /**
     * Creates a factory with the three levels of the project: EASY (2 enemies, random walk),
     * MEDIUM (3 enemies, greedy chase) and HARD (4 enemies, shortest path chase).
     *
     * @return a new factory with those levels registered
     */
    public static LevelStrategyFactory withDefaultLevels() {
        return new LevelStrategyFactory()
                .register("EASY", 2, new RandomWalkStrategy())
                .register("MEDIUM", 3, new GreedyChaseStrategy())
                .register("HARD", 4, new ShortestPathChaseStrategy());
    }

    /**
     * Adds a level.
     *
     * @param id the level name, not blank, stored in upper case
     * @param enemyCount how many enemies, zero or more
     * @param strategy how the enemies move
     * @return this factory, so calls can be chained
     * @throws IllegalArgumentException if id is blank, enemyCount is negative or the level exists
     * @throws NullPointerException if id or strategy is null
     */
    public LevelStrategyFactory register(String id, int enemyCount, EnemyMovementStrategy strategy) {
        Objects.requireNonNull(id);
        Objects.requireNonNull(strategy);
        if (id.isBlank()) {
            throw new IllegalArgumentException("level id must not be blank");
        }
        if (enemyCount < 0) {
            throw new IllegalArgumentException("enemy count must not be negative");
        }
        String key = normalise(id);
        if (levels.containsKey(key)) {
            throw new IllegalArgumentException("level already registered: " + key);
        }
        levels.put(key, new Level(key, enemyCount, strategy));
        return this;
    }

    /**
     * Looks a level up.
     *
     * @param id the level name, upper or lower case
     * @return the level
     * @throws IllegalArgumentException if no level has that id (the message lists the known ones)
     * @throws NullPointerException if id is null
     */
    public Level level(String id) {
        Level level = levels.get(normalise(Objects.requireNonNull(id)));
        if (level == null) {
            throw new IllegalArgumentException("unknown level '" + id + "', known levels: " + levels.keySet());
        }
        return level;
    }

    /**
     * Lists the ids of the registered levels, in the order they were registered.
     *
     * @return the level ids, never null
     */
    public Set<String> levelIds() {
        return Collections.unmodifiableSet(levels.keySet());
    }

    /**
     * Sets the level, the enemy count and the enemy movement on a builder.
     *
     * @param builder the builder to configure
     * @param id the level name
     * @return the same builder, so the call can be chained
     * @throws IllegalArgumentException if the level is unknown
     * @throws NullPointerException if builder or id is null
     */
    public GameSessionBuilder configure(GameSessionBuilder builder, String id) {
        Objects.requireNonNull(builder);
        Level level = level(id);
        return builder.level(level.id())
                .enemyCount(level.enemyCount())
                .enemyMover(new StrategyEnemyMover(level.strategy()));
    }

    private static String normalise(String id) {
        return id.trim().toUpperCase(Locale.ROOT);
    }
}
