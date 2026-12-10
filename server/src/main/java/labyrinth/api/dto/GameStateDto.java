package labyrinth.api.dto;

import java.util.List;

/**
 * Full snapshot of a game returned by every game endpoint.
 *
 * @param gameId identifier used in all later requests
 * @param status IN_PROGRESS, WON or LOST
 * @param level difficulty name: EASY, MEDIUM or HARD
 * @param turn number of turns taken so far
 * @param width grid width in cells
 * @param height grid height in cells
 * @param cells row-major cell type names (WALL, FLOOR, ENTRANCE, EXIT, WELL, LOOPHOLE)
 * @param hero the hero
 * @param enemies enemy positions
 * @param gems gem positions currently on the board
 * @param events events produced by the most recent turn, in order
 * @param hud the values the HUD displays
 * @param score the final score; {@code null} while the game is IN_PROGRESS and
 *              filled in once the status is WON or LOST
 */
public record GameStateDto(
        String gameId,
        String status,
        String level,
        int turn,
        int width,
        int height,
        List<List<String>> cells,
        HeroDto hero,
        List<PositionDto> enemies,
        List<PositionDto> gems,
        List<EventDto> events,
        HudDto hud,
        ScoreDto score) {
}
