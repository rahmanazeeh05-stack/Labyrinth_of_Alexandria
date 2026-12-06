package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.Enemy;
import com.alexu.cse223.labyrinth.domain.model.GameState;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Hero;
import com.alexu.cse223.labyrinth.domain.model.Maze;
import com.alexu.cse223.labyrinth.domain.model.Position;

import java.util.List;

/**
 * The game rules for each step of the turn. TurnProcessor decides the order of the steps,
 * this class decides what the hero's move, the cells and the collisions do. GameState only
 * holds data. It knows nothing about the web or the screen.
 *
 * Not written yet (later branches): enemies moving by their strategy, gems, events. They
 * plug into the empty hooks of TurnProcessor.
 */
public class TurnEngine extends TurnProcessor {

    private final Position entrance;
    private final LoopholePairs loopholes;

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
     * Step 2 of the turn: the cell acts on the hero, then an enemy on her cell costs a life.
     *
     * @param effects the list of this turn
     */
    @Override
    protected void applyCell(List<TurnEffect> effects) {
        Position cell = state().getHero().getPosition();
        applyCellType(cell, effects);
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

    private void checkEnemyContact(List<TurnEffect> effects) {
        if (state().getStatus().isFinished() || lostLifeThisTurn(effects)) {
            return; // the game is over, or she already paid a life this turn
        }
        Position heroPosition = state().getHero().getPosition();
        for (Enemy enemy : state().getEnemies()) {
            if (enemy.getPosition().equals(heroPosition)) {
                loseLife(TurnEffect.LIFE_LOST_TO_ENEMY, effects);
                return;
            }
        }
    }

    private boolean lostLifeThisTurn(List<TurnEffect> effects) {
        return effects.contains(TurnEffect.LIFE_LOST_TO_WELL)
                || effects.contains(TurnEffect.LIFE_LOST_TO_ENEMY);
    }

    // Takes a life and sends the hero back to the entrance. At 0 lives the game is lost.
    private void loseLife(TurnEffect reason, List<TurnEffect> effects) {
        Hero hero = state().getHero();
        hero.loseLife();
        hero.moveTo(entrance);
        effects.add(reason);
        if (!hero.isAlive()) {
            state().setStatus(GameStatus.LOST);
            effects.add(TurnEffect.GAME_LOST);
        }
    }
}
