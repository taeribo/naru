package kr.naru.world;

import java.util.List;

/**
 * Two-floor layout of the single building that has an upper floor (the castle).
 * Rectangles are {minX, maxX, minZ, maxZ}. The floor changes only when a visitor on the stair
 * reaches the far landing: the upper landing from floor 0, the lower landing from floor 1.
 * Keep in sync with CASTLE_FLOORS in terrain.ts and docs/NARU_FLOORS.md.
 */
record Floors(double[] stair, double[] lowerLanding, double[] upperLanding, List<double[]> upperAreas) {
    static final int GROUND = 0;
    static final int UPPER = 1;

    /** No upper floor: every visitor stays on floor 0. */
    static final Floors NONE = new Floors(null, null, null, List.of());

    boolean enabled() {
        return stair != null;
    }

    boolean walkable(int floor, double x, double z) {
        if (enabled() && inside(stair, x, z)) return true;
        return floor == UPPER && upperAreas.stream().anyMatch(area -> inside(area, x, z));
    }

    /** The floor a visitor standing at (x, z) is on after stepping there from {@code floor}. */
    int floorAt(int floor, double x, double z) {
        if (!enabled() || !inside(stair, x, z)) return floor;
        if (floor == GROUND && inside(upperLanding, x, z)) return UPPER;
        if (floor == UPPER && inside(lowerLanding, x, z)) return GROUND;
        return floor;
    }

    static boolean inside(double[] area, double x, double z) {
        return x >= area[0] && x <= area[1] && z >= area[2] && z <= area[3];
    }
}
