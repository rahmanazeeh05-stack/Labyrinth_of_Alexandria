package labyrinth.domain.engine;

import labyrinth.domain.model.Direction;

/** The game is running: a move is played by the engine. */
final class InProgressState implements SessionState {

    @Override
    public TurnResult move(GameSession session, Direction direction) {
        return session.engine().move(direction);
    }
}
