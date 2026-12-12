package labyrinth.facade;

import labyrinth.api.dto.EventDto;
import labyrinth.domain.events.GameEvent;
import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Position;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** The DTO mapping keeps type and turn, and adds cause/enemyIndex/status where carried. */
class GameStateAssemblerTest {

    @Test
    void anEnemyLifeLostDtoCarriesCauseAndEnemyIndex() {
        EventDto dto = GameStateAssembler.toEventDto(
                new GameEvent.LifeLost(4, GameEvent.LifeLossCause.ENEMY, 2, 1));
        assertEquals(new EventDto("LifeLost", 4, "ENEMY", 1, null), dto);
    }

    @Test
    void aWellLifeLostDtoHasTheCauseAndNoEnemyIndex() {
        EventDto dto = GameStateAssembler.toEventDto(
                new GameEvent.LifeLost(4, GameEvent.LifeLossCause.WELL, 2, null));
        assertEquals(new EventDto("LifeLost", 4, "WELL", null, null), dto);
        assertNull(dto.enemyIndex());
    }

    @Test
    void aGameEndedDtoCarriesItsStatus() {
        EventDto dto = GameStateAssembler.toEventDto(new GameEvent.GameEnded(9, GameStatus.LOST));
        assertEquals(new EventDto("GameEnded", 9, null, null, "LOST"), dto);
    }

    @Test
    void anOrdinaryEventDtoKeepsOnlyTypeAndTurn() {
        EventDto dto = GameStateAssembler.toEventDto(new GameEvent.HeroMoved(2, new Position(3, 1)));
        assertEquals(new EventDto("HeroMoved", 2), dto);
        assertNull(dto.cause());
        assertNull(dto.enemyIndex());
        assertNull(dto.status());
    }
}
