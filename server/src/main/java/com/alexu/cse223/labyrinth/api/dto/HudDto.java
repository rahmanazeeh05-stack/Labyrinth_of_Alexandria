package com.alexu.cse223.labyrinth.api.dto;

/**
 * Everything the HUD displays. The client renders these values as given and
 * never derives any of them.
 *
 * @param lives lives remaining
 * @param x hero column
 * @param y hero row
 * @param turn current turn number
 * @param gems gems collected so far
 * @param level difficulty name: EASY, MEDIUM or HARD
 * @param bearingDeg compass angle from the hero to the nearest exit, in degrees
 *                   clockwise from straight up, in the range [0, 360)
 */
public record HudDto(int lives, int x, int y, int turn, int gems, String level, double bearingDeg) {
}
