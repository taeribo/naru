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

    /**
     * The castle: a straight stair climbing south along the east side of the ground-floor hall (its
     * foot is in the north-east corner), and the upper hall with its south and east balcony.
     * Mirrors castleLayout.ts and terrain.ts.
     */
    static final Floors CASTLE = new Floors(
            new double[] {-40.8, -37.4, -89.8, -74.5},
            new double[] {-40.8, -37.4, -89.8, -89.2},
            new double[] {-40.8, -37.4, -75.1, -74.5},
            List.of(
                    new double[] {-58.7, -41.4, -87.96, -71.84},
                    new double[] {-41.4, -37.3, -74.5, -71.84},
                    new double[] {-61, -35, -71.84, -68.84},
                    new double[] {-37.3, -35, -87.96, -71.84}));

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
