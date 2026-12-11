package labyrinth.domain.events;

import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Position;

import java.util.List;
import java.util.Objects;

/**
 * Something that happened in a turn, told to the observers (Observer pattern). The set of
 * events is closed (sealed), so a switch over them is checked by the compiler. Each event
 * knows the turn it belongs to and its type name, which is what the JSON "events" list shows.
 */
public sealed interface GameEvent {

    /**
     * Gives the turn number this event belongs to.
     *
     * @return the turn, 1 for the first played move
     */
    int turn();

    /**
     * Gives the name used in the JSON contract, for example "LifeLost".
     *
     * @return the simple class name of the event
     */
    default String type() {
        return getClass().getSimpleName();
    }

    /** Why a life was lost. */
    enum LifeLossCause {
        /** The hero stepped into a well. */
        WELL,
        /** An enemy reached the hero. */
        ENEMY
    }

    /**
     * The hero ended the turn on a cell.
     *
     * @param turn the turn number
     * @param position where the hero stands at the end of the turn (the entrance if she lost a life)
     */
    record HeroMoved(int turn, Position position) implements GameEvent {
        /** Checks the position is given. */
        public HeroMoved {
            Objects.requireNonNull(position);
        }
    }

    /**
     * The hero lost a life and went back to the entrance.
     *
     * @param turn the turn number
     * @param cause a well or an enemy
     * @param livesLeft how many lives she has at the end of the turn
     * @param enemyIndex index (in enemy order) of the enemy that caught her,
     *                   or {@code null} when a well cost the life
     */
    record LifeLost(int turn, LifeLossCause cause, int livesLeft, Integer enemyIndex) implements GameEvent {
        /** Checks the cause is given and matches the enemy index. */
        public LifeLost {
            Objects.requireNonNull(cause);
            if (cause == LifeLossCause.ENEMY && enemyIndex == null) {
                throw new IllegalArgumentException("an enemy life loss needs the enemy index");
            }
            if (cause == LifeLossCause.WELL && enemyIndex != null) {
                throw new IllegalArgumentException("a well life loss has no enemy index");
            }
            if (enemyIndex != null && enemyIndex < 0) {
                throw new IllegalArgumentException("the enemy index cannot be negative");
            }
        }

        /**
         * Creates a life loss without an enemy index (for a well).
         *
         * @param turn the turn number
         * @param cause a well or an enemy (an enemy needs the canonical constructor)
         * @param livesLeft how many lives she has at the end of the turn
         */
        public LifeLost(int turn, LifeLossCause cause, int livesLeft) {
            this(turn, cause, livesLeft, null);
        }
    }

    /**
     * A new gem appeared.
     *
     * @param turn the turn number
     * @param position the cell of the new gem
     */
    record GemSpawned(int turn, Position position) implements GameEvent {
        /** Checks the position is given. */
        public GemSpawned {
            Objects.requireNonNull(position);
        }
    }

    /**
     * The hero picked up a gem.
     *
     * @param turn the turn number
     * @param gemsCollected how many gems she has collected so far, this one included
     * @param livesLeft how many lives she has at the end of the turn
     */
    record GemCollected(int turn, int gemsCollected, int livesLeft) implements GameEvent {
    }

    /**
     * The hero stepped on a loophole and was sent to its partner.
     *
     * @param turn the turn number
     * @param destination the partner loophole where she now stands
     */
    record TeleportedThroughLoophole(int turn, Position destination) implements GameEvent {
        /** Checks the destination is given. */
        public TeleportedThroughLoophole {
            Objects.requireNonNull(destination);
        }
    }

    /**
     * The enemies took their step of the turn.
     *
     * @param turn the turn number
     * @param positions where every enemy stands at the end of the turn, in enemy order. An enemy
     *                  that did not move (boxed in, or the game ended) is still listed.
     */
    record EnemyMoved(int turn, List<Position> positions) implements GameEvent {
        /** Copies the list, so the event cannot be changed afterwards. */
        public EnemyMoved {
            positions = List.copyOf(positions);
        }
    }

    /**
     * The game is over. It is always the last event of its turn.
     *
     * @param turn the turn number
     * @param status WON or LOST
     */
    record GameEnded(int turn, GameStatus status) implements GameEvent {
        /** Checks the status is given. */
        public GameEnded {
            Objects.requireNonNull(status);
        }
    }
}
