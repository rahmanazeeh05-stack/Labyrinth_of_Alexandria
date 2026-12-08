package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.api.dto.EventDto;
import com.alexu.cse223.labyrinth.api.dto.GameStateDto;
import com.alexu.cse223.labyrinth.api.dto.HeroDto;
import com.alexu.cse223.labyrinth.api.dto.HudDto;
import com.alexu.cse223.labyrinth.api.dto.PositionDto;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import java.util.ArrayList;
import java.util.List;

/**
 * Temporary stand-in for the real engine so the REST layer and the Angular
 * client can be built before the domain exists. It plays on one fixed 10x10
 * maze with a single well and a static enemy and gem. It is deleted once
 * GameFacade delegates to the real engine.
 */
class CannedGame implements PlayableGame {

    static final String[] LAYOUT = {
            "##########",
            "#S...#...#",
            "#.##.#.#.#",
            "#.#..#.#.#",
            "#.#.##.#.#",
            "#.#......#",
            "#.####W#.#",
            "#......#.#",
            "#.####..X#",
            "##########"
    };

    private static final int START_X = 1;
    private static final int START_Y = 1;
    private static final int EXIT_X = 8;
    private static final int EXIT_Y = 8;
    private static final int MAX_LIVES = 5;

    private final String id;
    private final String level;
    private int heroX;
    private int heroY;
    private int lives;
    private int turn;
    private String status;
    private List<EventDto> lastEvents = new ArrayList<>();

    CannedGame(String id, String level) {
        this.id = id;
        this.level = level;
        reset();
    }

    @Override
    public String id() {
        return id;
    }

    /** Puts the game back to its initial state, keeping id and level. */
    @Override
    public synchronized void reset() {
        heroX = START_X;
        heroY = START_Y;
        lives = 3;
        turn = 0;
        status = "IN_PROGRESS";
        lastEvents = new ArrayList<>();
    }

    /**
     * Applies one move with the few rules the stub knows: walls and the edge
     * reject the move, a well costs a life, the exit wins.
     */
    @Override
    public synchronized void move(Direction d) {
        if (!"IN_PROGRESS".equals(status)) {
            throw new GameFinishedException(id);
        }
        int nx = heroX + d.dx();
        int ny = heroY + d.dy();
        boolean inside = ny >= 0 && ny < LAYOUT.length && nx >= 0 && nx < LAYOUT[0].length();
        if (!inside || LAYOUT[ny].charAt(nx) == '#') {
            throw new IllegalMoveException("Cannot move " + d + " from (" + heroX + ", " + heroY + ")");
        }
        turn++;
        lastEvents = new ArrayList<>();
        heroX = nx;
        heroY = ny;
        lastEvents.add(new EventDto("HeroMoved", turn));
        char cell = LAYOUT[ny].charAt(nx);
        if (cell == 'W') {
            lives--;
            heroX = START_X;
            heroY = START_Y;
            lastEvents.add(new EventDto("LifeLost", turn));
            if (lives == 0) {
                status = "LOST";
                lastEvents.add(new EventDto("GameEnded", turn));
            }
        } else if (cell == 'X') {
            status = "WON";
            lastEvents.add(new EventDto("GameEnded", turn));
        }
    }

    /** Builds the snapshot the API returns for this game. */
    @Override
    public synchronized GameStateDto toDto() {
        int height = LAYOUT.length;
        int width = LAYOUT[0].length();
        List<List<String>> cells = new ArrayList<>();
        for (String row : LAYOUT) {
            List<String> line = new ArrayList<>();
            for (char c : row.toCharArray()) {
                line.add(cellName(c));
            }
            cells.add(line);
        }
        double bearing = Bearing.degrees(heroX, heroY, EXIT_X, EXIT_Y);
        HudDto hud = new HudDto(lives, heroX, heroY, turn, 0, level, bearing);
        return new GameStateDto(
                id, status, level, turn, width, height, cells,
                new HeroDto(heroX, heroY, Math.min(lives, MAX_LIVES)),
                List.of(new PositionDto(4, 5)),
                List.of(new PositionDto(4, 3)),
                List.copyOf(lastEvents),
                hud);
    }

    /** Builds the HUD values alone. */
    @Override
    public synchronized HudDto toHud() {
        return toDto().hud();
    }

    private static String cellName(char c) {
        return switch (c) {
            case '#' -> "WALL";
            case 'S' -> "ENTRANCE";
            case 'X' -> "EXIT";
            case 'W' -> "WELL";
            default -> "FLOOR";
        };
    }
}
