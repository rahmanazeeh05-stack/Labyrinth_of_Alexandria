package edu.alexandria.labyrinth.domain.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * Everything that describes one running game: the maze, the hero, enemies, gems,
 * the turn counter and the status. It holds data only; the rules that change it
 * live in the engine.
 */
public final class GameState {

    private final Maze maze;
    private final Hero hero;
    private final List<Enemy> enemies;
    private final List<Gem> gems;
    private int turn;
    private GameStatus status = GameStatus.IN_PROGRESS;

    /**
     * Creates a state at turn 0 with status {@link GameStatus#IN_PROGRESS}.
     * The enemy and gem lists are copied.
     *
     * @param maze    the maze, never {@code null}
     * @param hero    the hero, never {@code null}
     * @param enemies the initial enemies, never {@code null}
     * @param gems    the initial gems, never {@code null}
     * @throws NullPointerException if any argument is {@code null}
     */
    public GameState(Maze maze, Hero hero, List<Enemy> enemies, List<Gem> gems) {
        this.maze = Objects.requireNonNull(maze, "maze");
        this.hero = Objects.requireNonNull(hero, "hero");
        this.enemies = new ArrayList<>(Objects.requireNonNull(enemies, "enemies"));
        this.gems = new ArrayList<>(Objects.requireNonNull(gems, "gems"));
    }

    /**
     * Returns the maze.
     *
     * @return the maze, never {@code null}
     */
    public Maze getMaze() {
        return maze;
    }

    /**
     * Returns the hero.
     *
     * @return the hero, never {@code null}
     */
    public Hero getHero() {
        return hero;
    }

    /**
     * Returns a read-only view of the enemy list. The list cannot be changed through it,
     * but each {@link Enemy} can still be moved with {@link Enemy#moveTo(Position)}.
     *
     * @return an unmodifiable list
     */
    public List<Enemy> getEnemies() {
        return Collections.unmodifiableList(enemies);
    }

    /**
     * Returns a read-only view of the gems currently on the board.
     *
     * @return an unmodifiable list
     */
    public List<Gem> getGems() {
        return Collections.unmodifiableList(gems);
    }

    /**
     * Puts a gem on the board.
     *
     * @param gem the gem to add, never {@code null}
     * @throws NullPointerException if {@code gem} is {@code null}
     */
    public void addGem(Gem gem) {
        gems.add(Objects.requireNonNull(gem, "gem"));
    }

    /**
     * Removes a gem from the board.
     *
     * @param gem the gem to remove, never {@code null}
     * @return {@code true} if the gem was on the board
     * @throws NullPointerException if {@code gem} is {@code null}
     */
    public boolean removeGem(Gem gem) {
        return gems.remove(Objects.requireNonNull(gem, "gem"));
    }

    /**
     * Returns how many turns have been played. Rejected moves do not count.
     *
     * @return the turn counter, starting at 0
     */
    public int getTurn() {
        return turn;
    }

    /**
     * Advances the turn counter by one.
     */
    public void nextTurn() {
        turn++;
    }

    /**
     * Returns the game status.
     *
     * @return the status, never {@code null}
     */
    public GameStatus getStatus() {
        return status;
    }

    /**
     * Sets the game status. Only the engine should call this.
     *
     * @param status the new status, never {@code null}
     * @throws NullPointerException if {@code status} is {@code null}
     */
    public void setStatus(GameStatus status) {
        this.status = Objects.requireNonNull(status, "status");
    }
}
