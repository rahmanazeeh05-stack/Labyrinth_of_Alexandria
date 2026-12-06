package com.alexu.cse223.labyrinth.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CellTypeTest {

    @ParameterizedTest
    @CsvSource({
            "FLOOR,true,true", "WALL,false,false", "ENTRANCE,true,true",
            "EXIT,true,true", "WELL,true,false", "LOOPHOLE,true,false"})
    void passabilityRules(CellType type, boolean hero, boolean enemy) {
        assertEquals(hero, type.isHeroPassable());
        assertEquals(enemy, type.isEnemyPassable());
    }
}
