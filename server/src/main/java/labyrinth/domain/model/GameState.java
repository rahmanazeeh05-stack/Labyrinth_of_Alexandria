package labyrinth.domain.model;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * Everything that describes one game right now: maze, hero, enemies, gems, turn number and
 * status. It only holds data. The rules that change it live in the engine.
 */
public final class GameState {

    private final Maze maze;
    private final Hero hero;
    private final List<Enemy> enemies;
    private final List<Gem> gems;
    private int turn = 0;
    private int gemsCollected = 0;
    private GameStatus status = GameStatus.IN_PROGRESS;

    /**
     * Creates the state of a new game: turn 0 and status IN_PROGRESS. The two lists are copied.
     *
     * @param maze the maze to play in
     * @param hero the hero, already placed on the entrance
     * @param enemies the enemies at the start
     * @param gems the gems at the start, usually none
     * @throws NullPointerException if any argument is null
     */
    public GameState(Maze maze, Hero hero, List<Enemy> enemies, List<Gem> gems) {
        this.maze = Objects.requireNonNull(maze);
        this.hero = Objects.requireNonNull(hero);
        this.enemies = new ArrayList<>(enemies);
        this.gems = new ArrayList<>(gems);
    }

    /**
     * Gives the maze of this game.
     *
     * @return the maze, which never changes
     */
    public Maze getMaze() {
        return maze;
    }

    /**
     * Gives the hero of this game.
     *
     * @return the hero, whose lives and position change as the game goes on
     */
    public Hero getHero() {
        return hero;
    }

    /**
     * Gives the enemies. The list cannot be changed (no adding or removing), but each enemy
     * can still be moved.
     *
     * @return a read-only list, in the same order for the whole game
     */
    public List<Enemy> getEnemies() {
        return Collections.unmodifiableList(enemies);
    }

    /**
     * Gives the gems that are lying on the board right now.
     *
     * @return a read-only list, use addGem and removeGem to change it
     */
    public List<Gem> getGems() {
        return Collections.unmodifiableList(gems);
    }

    /**
     * Puts a gem on the board. The spawner is responsible for the rules (free floor cell, at most
     * G gems), this method does not check them.
     *
     * @param gem the gem to add
     * @throws NullPointerException if gem is null
     */
    public void addGem(Gem gem) {
        gems.add(Objects.requireNonNull(gem));
    }

    /**
     * Takes a gem off the board, for example when the hero picks it up.
     *
     * @param gem the gem to remove
     * @return true if the gem was on the board, false if it was not
     */
    public boolean removeGem(Gem gem) {
        return gems.remove(gem);
    }

    /**
     * Takes the gem on a cell off the board, if there is one.
     *
     * @param position the cell to look at
     * @return true if a gem was there and is now removed, false if the cell had no gem
     */
    public boolean removeGemAt(Position position) {
        return gems.removeIf(g -> g.position().equals(position));
    }

    /**
     * Says how many gems the hero picked up so far, also those she picked up at 5 lives.
     *
     * @return the number of gems collected, 0 for a new game
     */
    public int getGemsCollected() {
        return gemsCollected;
    }

    /** Adds one to the gems collected. The engine calls it each time the hero picks up a gem. */
    public void recordGemCollected() {
        gemsCollected++;
    }

    /**
     * Says how many turns were played. Only moves that were accepted count, a move into a
     * wall does not.
     *
     * @return the turn number, 0 for a new game
     */
    public int getTurn() {
        return turn;
    }

    /** Adds one to the turn counter. The engine calls it once for each accepted move. */
    public void nextTurn() {
        turn++;
    }

    /**
     * Says if the game is running, won or lost.
     *
     * @return the current status
     */
    public GameStatus getStatus() {
        return status;
    }

    /**
     * Changes the status. Only the engine should call this. Nothing stops you from setting a
     * finished game back to IN_PROGRESS, so the engine must never do it.
     *
     * @param status the new status
     * @throws NullPointerException if status is null
     */
    public void setStatus(GameStatus status) {
        this.status = Objects.requireNonNull(status);
    }
}
