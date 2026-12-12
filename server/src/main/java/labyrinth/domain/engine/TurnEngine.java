package labyrinth.domain.engine;

import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Hero;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.List;

/**
 * The game rules for each step of the turn. TurnProcessor decides the order of the steps,
 * this class decides what the hero's move, the cells and the collisions do. GameState only
 * holds data. It knows nothing about the web or the screen.
 *
 * Gem pick-up is here. Enemy movement and gem spawning are in GameEngine, events come later.
 */
public class TurnEngine extends TurnProcessor {

    private final Position entrance;
    private final LoopholePairs loopholes;
    /** Index (in enemy order) of the enemy that cost a life this turn, or null. */
    private Integer enemyCollisionIndex;
    /** Whether a gem added a life earlier in this turn, before a later collision. */
    private boolean gemLifeGainedThisTurn;

    /**
     * Creates an engine for one game.
     *
     * @param state the game to play, its hero should stand on the entrance
     * @throws NullPointerException if state is null
     * @throws IllegalArgumentException if the maze has no entrance (the hero would have nowhere to return to)
     */
    public TurnEngine(GameState state) {
        super(state);
        Maze maze = state.getMaze();
        this.entrance = maze.entrance()
                .orElseThrow(() -> new IllegalArgumentException("the maze has no entrance"));
        this.loopholes = new LoopholePairs(maze);
    }

    /**
     * Step 1 of the turn. A refused move (wall, off the grid or finished game) changes nothing
     * and does not count as a turn. It never throws because of what is on the board, so a bad
     * move cannot crash the game.
     *
     * @param direction which way the hero tries to go
     * @return MOVED if she moved, otherwise the reason it was refused
     */
    @Override
    protected MoveOutcome moveHero(Direction direction) {
        if (state().getStatus().isFinished()) {
            return MoveOutcome.GAME_FINISHED;
        }
        Maze maze = state().getMaze();
        Position target = state().getHero().getPosition().step(direction);
        if (!maze.inBounds(target)) {
            return MoveOutcome.OFF_GRID;
        }
        if (!maze.typeAt(target).isHeroPassable()) {
            return MoveOutcome.BLOCKED_BY_WALL;
        }
        state().nextTurn();
        state().getHero().moveTo(target);
        return MoveOutcome.MOVED;
    }

    /**
     * Step 2 of the turn: the cell acts on the hero, she picks up a gem if one lies there,
     * then an enemy on her cell costs a life.
     *
     * @param effects the list of this turn
     */
    @Override
    protected void applyCell(List<TurnEffect> effects) {
        enemyCollisionIndex = null;
        gemLifeGainedThisTurn = false;
        Position cell = state().getHero().getPosition();
        applyCellType(cell, effects);
        pickUpGem(effects);
        checkEnemyContact(effects);
    }

    /**
     * Step 4 of the turn: checks the hero and the enemies again after the enemies moved.
     * She loses at most one life per turn.
     *
     * @param effects the list of this turn
     */
    @Override
    protected void recheckCollisions(List<TurnEffect> effects) {
        checkEnemyContact(effects);
    }

    private void applyCellType(Position cell, List<TurnEffect> effects) {
        switch (state().getMaze().typeAt(cell)) {
            case WELL -> loseLife(TurnEffect.LIFE_LOST_TO_WELL, effects);
            case LOOPHOLE -> loopholes.partnerOf(cell).ifPresent(partner -> {
                // She only lands on the partner. Its effect is not applied, so no ping-pong.
                state().getHero().moveTo(partner);
                effects.add(TurnEffect.TELEPORTED);
            });
            case EXIT -> {
                state().setStatus(GameStatus.WON);
                effects.add(TurnEffect.REACHED_EXIT);
            }
            default -> { } // floor and entrance do nothing
        }
    }

    // A gem on her cell is always taken. At 5 lives she gets no extra life, but the gem is gone.
    private void pickUpGem(List<TurnEffect> effects) {
        if (state().getStatus().isFinished()) {
            return;
        }
        if (state().removeGemAt(state().getHero().getPosition())) {
            gemLifeGainedThisTurn = state().getHero().gainLife();
            state().recordGemCollected();
            effects.add(TurnEffect.GEM_COLLECTED);
        }
    }

    private void checkEnemyContact(List<TurnEffect> effects) {
        if (state().getStatus().isFinished() || lostLifeThisTurn(effects)) {
            return; // the game is over, or she already paid a life this turn
        }
        Position heroPosition = state().getHero().getPosition();
        List<Enemy> enemies = state().getEnemies();
        for (int i = 0; i < enemies.size(); i++) {
            if (enemies.get(i).getPosition().equals(heroPosition)) {
                enemyCollisionIndex = i;
                loseLife(TurnEffect.LIFE_LOST_TO_ENEMY, effects);
                return;
            }
        }
    }

    /**
     * Gives the index (in enemy order) of the enemy that cost the hero a life
     * during the current turn, set where the collision was detected.
     *
     * @return the enemy index, or null if no enemy caught her this turn
     *         (a well, or no life lost)
     */
    protected Integer enemyCollisionIndex() {
        return enemyCollisionIndex;
    }

    private boolean lostLifeThisTurn(List<TurnEffect> effects) {
        return effects.contains(TurnEffect.LIFE_LOST_TO_WELL)
                || effects.contains(TurnEffect.LIFE_LOST_TO_ENEMY);
    }

    // Takes a life and sends the hero back to the entrance. At 0 lives the game is lost.
    // Guardian positions are unchanged here. GameEngine relocates them after this turn's
    // enemy step, using the seeded RandomSource, so they cannot camp the entrance.
    private void loseLife(TurnEffect reason, List<TurnEffect> effects) {
        Hero hero = state().getHero();
        if (gemLifeGainedThisTurn) {
            // A gem cannot cancel the cost of a death on the same turn.
            hero.loseLife();
            gemLifeGainedThisTurn = false;
        }
        hero.loseLife();
        hero.moveTo(entrance);
        effects.add(reason);
        if (!hero.isAlive()) {
            state().setStatus(GameStatus.LOST);
            effects.add(TurnEffect.GAME_LOST);
        }
    }
}
