package labyrinth.domain.engine;

import labyrinth.domain.model.Direction;

import java.util.List;

/** The game is over (won or lost): every move is refused and nothing changes. */
final class FinishedState implements SessionState {

    @Override
    public TurnResult move(GameSession session, Direction direction) {
        return new TurnResult(MoveOutcome.GAME_FINISHED, List.of());
    }
}
