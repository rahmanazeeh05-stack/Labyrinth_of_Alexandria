package labyrinth.domain.engine;

import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.InhabitantFactory;
import labyrinth.domain.model.Position;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/** Decides if a new gem appears this turn, and where. */
public final class GemSpawner {

    private final RandomSource random;
    private final InhabitantFactory factory;
    private final double probability;
    private final int maxGems;

    /**
     * Creates a spawner.
     *
     * @param random where the random numbers come from
     * @param factory makes the gems
     * @param probability the chance of a new gem each turn, from 0 (never) to 1 (every turn)
     * @param maxGems the most gems allowed on the board at the same time, 0 means none ever
     * @throws IllegalArgumentException if probability is outside 0 to 1, or maxGems is negative
     * @throws NullPointerException if random or factory is null
     */
    public GemSpawner(RandomSource random, InhabitantFactory factory, double probability, int maxGems) {
        if (probability < 0 || probability > 1) {
            throw new IllegalArgumentException("probability must be between 0 and 1");
        }
        if (maxGems < 0) {
            throw new IllegalArgumentException("maxGems must not be negative");
        }
        this.random = Objects.requireNonNull(random);
        this.factory = Objects.requireNonNull(factory);
        this.probability = probability;
        this.maxGems = maxGems;
    }

    /**
     * Maybe puts one gem on the board. A gem only lands on a free FLOOR cell: not on the
     * entrance, exit, well or loophole, and not where the hero, an enemy or another gem is.
     * Nothing happens if the board already has the maximum, or no cell is free. Random numbers
     * are only used when a gem can really appear, and always in the same order.
     *
     * @param state the game to add the gem to
     * @return the new gem, or empty if none appeared
     * @throws NullPointerException if state is null
     */
    public Optional<Gem> maybeSpawn(GameState state) {
        if (state.getGems().size() >= maxGems) {
            return Optional.empty();
        }
        if (random.nextDouble() >= probability) {
            return Optional.empty();
        }
        List<Position> free = freeFloorCells(state);
        if (free.isEmpty()) {
            return Optional.empty();
        }
        Gem gem = factory.createGem(free.get(random.nextInt(free.size())));
        state.addGem(gem);
        return Optional.of(gem);
    }

    private List<Position> freeFloorCells(GameState state) {
        Set<Position> taken = new HashSet<>();
        taken.add(state.getHero().getPosition());
        for (Enemy enemy : state.getEnemies()) {
            taken.add(enemy.getPosition());
        }
        for (Gem gem : state.getGems()) {
            taken.add(gem.position());
        }
        List<Position> free = new ArrayList<>();
        for (Position p : state.getMaze().positionsOf(CellType.FLOOR)) {
            if (!taken.contains(p)) {
                free.add(p);
            }
        }
        return free;
    }
}
