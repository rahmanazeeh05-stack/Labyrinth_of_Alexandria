package labyrinth.facade;

import java.util.ArrayList;
import java.util.List;
import labyrinth.api.dto.EventDto;
import labyrinth.api.dto.GameStateDto;
import labyrinth.api.dto.HeroDto;
import labyrinth.api.dto.HudDto;
import labyrinth.api.dto.PositionDto;
import labyrinth.api.dto.ScoreDto;
import labyrinth.domain.engine.GameSession;
import labyrinth.domain.engine.Score;
import labyrinth.domain.events.GameEvent;
import labyrinth.domain.model.CellType;
import labyrinth.domain.model.Enemy;
import labyrinth.domain.model.GameState;
import labyrinth.domain.model.GameStatus;
import labyrinth.domain.model.Gem;
import labyrinth.domain.model.Maze;
import labyrinth.domain.model.Position;

/**
 * Converts the domain objects of a session into the DTOs of the API, so the
 * JSON shape can change without touching the domain.
 */
final class GameStateAssembler {

    private GameStateAssembler() {
    }

    /**
     * Builds the full snapshot of a session.
     *
     * @param id the game id to report
     * @param session the session to read
     * @param events the events of the most recent turn
     * @return the snapshot sent to the client
     */
    static GameStateDto toDto(String id, GameSession session, List<GameEvent> events) {
        GameState state = session.getState();
        Maze maze = state.getMaze();
        List<PositionDto> enemies = new ArrayList<>();
        for (Enemy enemy : state.getEnemies()) {
            enemies.add(position(enemy.getPosition()));
        }
        List<PositionDto> gems = new ArrayList<>();
        for (Gem gem : state.getGems()) {
            gems.add(position(gem.position()));
        }
        List<EventDto> eventDtos = new ArrayList<>();
        for (GameEvent event : events) {
            eventDtos.add(new EventDto(event.type(), event.turn()));
        }
        Position hero = state.getHero().getPosition();
        return new GameStateDto(
                id,
                state.getStatus().name(),
                session.getLevel(),
                state.getTurn(),
                maze.getWidth(),
                maze.getHeight(),
                cells(maze),
                new HeroDto(hero.x(), hero.y(), state.getHero().getLives()),
                enemies,
                gems,
                eventDtos,
                toHud(session),
                toScore(session));
    }

    /**
     * Builds the final score of a session. The score is only meaningful at the
     * end of a game, so it is reported only once the game is WON or LOST.
     *
     * @param session the session to read
     * @return the score, or {@code null} while the game is still IN_PROGRESS
     */
    static ScoreDto toScore(GameSession session) {
        if (!session.getState().getStatus().isFinished()) {
            return null;
        }
        Score score = session.score();
        return new ScoreDto(score.gemsCollected(), score.turns(),
                score.livesRemaining(), score.elapsedSeconds());
    }

    /**
     * Builds the HUD values of a session. The bearing points at the nearest
     * exit in a straight line and ignores walls.
     *
     * @param session the session to read
     * @return lives, position, turn, gems, level and bearing
     */
    static HudDto toHud(GameSession session) {
        GameState state = session.getState();
        Position hero = state.getHero().getPosition();
        return new HudDto(
                state.getHero().getLives(),
                hero.x(),
                hero.y(),
                state.getTurn(),
                state.getGemsCollected(),
                session.getLevel(),
                bearingToNearestExit(state.getMaze(), hero));
    }

    private static List<List<String>> cells(Maze maze) {
        List<List<String>> rows = new ArrayList<>();
        for (int y = 0; y < maze.getHeight(); y++) {
            List<String> row = new ArrayList<>();
            for (int x = 0; x < maze.getWidth(); x++) {
                row.add(maze.typeAt(new Position(x, y)).name());
            }
            rows.add(row);
        }
        return rows;
    }

    private static double bearingToNearestExit(Maze maze, Position from) {
        Position nearest = null;
        long best = Long.MAX_VALUE;
        for (Position exit : maze.positionsOf(CellType.EXIT)) {
            long dx = exit.x() - from.x();
            long dy = exit.y() - from.y();
            long squared = dx * dx + dy * dy;
            if (squared < best) {
                best = squared;
                nearest = exit;
            }
        }
        return nearest == null ? 0.0 : Bearing.degrees(from.x(), from.y(), nearest.x(), nearest.y());
    }

    private static PositionDto position(Position p) {
        return new PositionDto(p.x(), p.y());
    }
}
