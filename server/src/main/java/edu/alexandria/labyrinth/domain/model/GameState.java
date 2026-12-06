package edu.alexandria.labyrinth.domain.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/** Everything about one game: maze, hero, enemies, gems, turn number and status. It only holds data. */
public final class GameState {

    private final Maze maze;
    private final Hero hero;
    private final List<Enemy> enemies;
    private final List<Gem> gems;
    private int turn = 0;
    private GameStatus status = GameStatus.IN_PROGRESS;

    /**
     * Creates a new game state at turn 0.
     *
     * @param maze the maze
     * @param hero the hero
     * @param enemies the starting enemies
     * @param gems the starting gems
     */
    public GameState(Maze maze, Hero hero, List<Enemy> enemies, List<Gem> gems) {
        this.maze = Objects.requireNonNull(maze);
        this.hero = Objects.requireNonNull(hero);
        this.enemies = new ArrayList<>(enemies);
        this.gems = new ArrayList<>(gems);
    }

    /** @return the maze */
    public Maze getMaze() {
        return maze;
    }

    /** @return the hero */
    public Hero getHero() {
        return hero;
    }

    /** @return the enemies (the list is read-only, but each enemy can still move) */
    public List<Enemy> getEnemies() {
        return Collections.unmodifiableList(enemies);
    }

    /** @return the gems on the board (read-only list) */
    public List<Gem> getGems() {
        return Collections.unmodifiableList(gems);
    }

    /**
     * Puts a gem on the board.
     *
     * @param gem the gem to add
     */
    public void addGem(Gem gem) {
        gems.add(Objects.requireNonNull(gem));
    }

    /**
     * Takes a gem off the board.
     *
     * @param gem the gem to remove
     * @return true if the gem was there
     */
    public boolean removeGem(Gem gem) {
        return gems.remove(gem);
    }

    /** @return how many turns were played */
    public int getTurn() {
        return turn;
    }

    /** Adds one to the turn counter. */
    public void nextTurn() {
        turn++;
    }

    /** @return the current status */
    public GameStatus getStatus() {
        return status;
    }

    /**
     * Changes the status. Only the engine should call this.
     *
     * @param status the new status
     */
    public void setStatus(GameStatus status) {
        this.status = Objects.requireNonNull(status);
    }
}
