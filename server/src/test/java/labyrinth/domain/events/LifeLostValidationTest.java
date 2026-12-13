package labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import labyrinth.domain.events.GameEvent.LifeLost;
import labyrinth.domain.events.GameEvent.LifeLossCause;
import org.junit.jupiter.api.Test;

class LifeLostValidationTest {

    @Test
    void enemyLifeLossRequiresTheEnemyIndex() {
        assertThrows(IllegalArgumentException.class,
                () -> new LifeLost(3, LifeLossCause.ENEMY, 2, null));
    }

    @Test
    void wellLifeLossRejectsAnEnemyIndex() {
        assertThrows(IllegalArgumentException.class,
                () -> new LifeLost(3, LifeLossCause.WELL, 2, 0));
    }

    @Test
    void negativeEnemyIndexIsRejected() {
        assertThrows(IllegalArgumentException.class,
                () -> new LifeLost(3, LifeLossCause.ENEMY, 2, -1));
    }

    @Test
    void validEnvelopeCombinationsAreKept() {
        LifeLost byEnemy = new LifeLost(3, LifeLossCause.ENEMY, 2, 1);
        assertEquals(1, byEnemy.enemyIndex());
        LifeLost byWell = new LifeLost(3, LifeLossCause.WELL, 2);
        assertNull(byWell.enemyIndex());
    }
}
