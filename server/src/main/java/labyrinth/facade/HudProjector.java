package labyrinth.facade;

import labyrinth.api.dto.HudDto;
import labyrinth.domain.events.GameEvent;
import labyrinth.domain.events.GameEventListener;
import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

import java.util.List;
import java.util.Objects;

/**
 * Observer that builds the HUD. It never looks at the game: lives, position, turn and gems
 * come only from the events it receives. The maze is read once, in the constructor, to know
 * where the exits are for the compass.
 */
public final class HudProjector implements GameEventListener {

    private final String level;
    private final List<Position> exits;
    private int lives;
    private int x;
    private int y;
    private int turn;
    private int gems;

    /**
     * Creates the projector with the values of a game that has just started.
     *
     * @param maze the maze, only used to find the exits
     * @param level the level id shown in the HUD
     * @param start the cell the hero starts on
     * @param lives the lives the hero starts with
     * @throws NullPointerException if maze, level or start is null
     */
    public HudProjector(Maze maze, String level, Position start, int lives) {
        this.level = Objects.requireNonNull(level);
        this.exits = maze.positionsOf(CellType.EXIT);
        this.x = start.x();
        this.y = start.y();
        this.lives = lives;
    }

    /**
     * Updates the HUD values from one event. The turn is taken from every event.
     *
     * @param event the event of the engine
     * @throws NullPointerException if event is null
     */
    @Override
    public void onEvent(GameEvent event) {
        turn = event.turn();
        if (event instanceof GameEvent.HeroMoved moved) {
            x = moved.position().x();
            y = moved.position().y();
        } else if (event instanceof GameEvent.LifeLost lost) {
            lives = lost.livesLeft();
        } else if (event instanceof GameEvent.GemCollected gem) {
            gems = gem.gemsCollected();
            lives = gem.livesLeft();
        } else if (event instanceof GameEvent.TeleportedThroughLoophole tele) {
            x = tele.destination().x();
            y = tele.destination().y();
        }
    }

    /**
     * Gives the HUD as it is after the last event.
     *
     * @return lives, position, turn, gems, level and the bearing to the nearest exit
     */
    public HudDto hud() {
        return new HudDto(lives, x, y, turn, gems, level, bearingToNearestExit());
    }

    // straight line to the closest exit, walls are ignored
    private double bearingToNearestExit() {
        Position nearest = null;
        long best = Long.MAX_VALUE;
        for (Position exit : exits) {
            long dx = exit.x() - x;
            long dy = exit.y() - y;
            long squared = dx * dx + dy * dy;
            if (squared < best) {
                best = squared;
                nearest = exit;
            }
        }
        return nearest == null ? 0.0 : Bearing.degrees(x, y, nearest.x(), nearest.y());
    }
}
