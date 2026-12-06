package com.alexu.cse223.labyrinth.domain.engine;

import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.domain.model.TestMazes;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class LoopholePairsTest {

    @Test
    void firstPairsWithSecondInReadingOrder() {
        LoopholePairs pairs = new LoopholePairs(TestMazes.of(
                "L.S.L",
                "#####"));
        assertEquals(new Position(4, 0), pairs.partnerOf(new Position(0, 0)).get());
        assertEquals(new Position(0, 0), pairs.partnerOf(new Position(4, 0)).get());
    }

    @Test
    void thirdPairsWithFourthNotWithFirst() {
        // reading order: (0,0) (2,0) then (0,1) (2,1)
        LoopholePairs pairs = new LoopholePairs(TestMazes.of(
                "L.L",
                "L.L"));
        assertEquals(new Position(2, 0), pairs.partnerOf(new Position(0, 0)).get());
        assertEquals(new Position(2, 1), pairs.partnerOf(new Position(0, 1)).get());
    }

    @Test
    void oddOneOutHasNoPartner() {
        LoopholePairs pairs = new LoopholePairs(TestMazes.of("L.L.L"));
        assertTrue(pairs.partnerOf(new Position(4, 0)).isEmpty());
    }

    @Test
    void aCellThatIsNotALoopholeHasNoPartner() {
        LoopholePairs pairs = new LoopholePairs(TestMazes.of("L.L"));
        assertTrue(pairs.partnerOf(new Position(1, 0)).isEmpty());
    }
}
