package labyrinth.facade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import labyrinth.api.dto.GameStateDto;
import labyrinth.api.dto.PositionDto;
import labyrinth.domain.creation.GameSessionBuilder;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.model.Direction;
import labyrinth.domain.model.Position;
import labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

class GameStateAssemblerGemsTest {

    @Test
    void toDtoCarriesEveryGemPosition() {
        var maze = TestMazes.open(8, 8);
        GameSession session = new GameSessionBuilder()
                .maze(maze)
                .seed(42L)
                .gemProbability(1.0)
                .build();
        // Gems spawn per turn, not at build: walk until the spawner places one.
        for (int i = 0; i < 10 && session.getState().getGems().isEmpty(); i++) {
            session.move(i % 2 == 0 ? Direction.RIGHT : Direction.DOWN);
        }
        GameStateDto dto = GameStateAssembler.toDto("g1", session, List.of(), null);
        assertFalse(dto.gems().isEmpty(), "p=1.0 on an open maze must spawn gems");
        assertEquals(session.getState().getGems().size(), dto.gems().size());
        Set<Position> expected = session.getState().getGems().stream()
                .map(gem -> gem.position())
                .collect(Collectors.toSet());
        for (PositionDto gemDto : dto.gems()) {
            org.junit.jupiter.api.Assertions.assertTrue(
                    expected.contains(new Position(gemDto.x(), gemDto.y())));
        }
    }
}
