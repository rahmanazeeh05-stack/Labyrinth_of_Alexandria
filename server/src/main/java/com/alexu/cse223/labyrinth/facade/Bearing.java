package com.alexu.cse223.labyrinth.facade;

/** Computes the compass bearing shown on the HUD. */
public final class Bearing {

    private Bearing() {
    }

    /**
     * Straight-line bearing from one cell to another, ignoring walls.
     *
     * @param fromX column of the start cell
     * @param fromY row of the start cell
     * @param toX column of the target cell
     * @param toY row of the target cell
     * @return degrees clockwise from straight up, in [0, 360); 0 when both cells coincide
     */
    public static double degrees(int fromX, int fromY, int toX, int toY) {
        int dx = toX - fromX;
        int dy = toY - fromY;
        if (dx == 0 && dy == 0) {
            return 0.0;
        }
        double deg = Math.toDegrees(Math.atan2(dx, -dy));
        return deg < 0 ? deg + 360.0 : deg;
    }
}
