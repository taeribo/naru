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
     * The castle: a straight stair climbing north from the right of the ground-floor entrance, and the upper hall with its south and east balcony.
     * Mirrors castleLayout.ts and terrain.ts.
     */
    static final Floors CASTLE = new Floors(
            new double[] {-38.6, -35.2, -71.7, -58.2},
            new double[] {-38.6, -35.2, -58.8, -58.2},
            new double[] {-38.6, -35.2, -71.7, -71.1},
            List.of(
                    new double[] {-60.9, -38.6, -73.96, -57.84},
                    new double[] {-38.6, -35.2, -73.96, -71.1},
                    new double[] {-38.6, -35.2, -58.2, -57.84},
                    new double[] {-63.2, -32.8, -57.84, -54.84},
                    new double[] {-35.2, -32.8, -73.96, -57.84}));

    boolean enabled() {
        return stair != null;
    }

    boolean walkable(int floor, double x, double z) {
        if (enabled() && inside(stair, x, z)) return true;
        return floor == UPPER && upperAreas.stream().anyMatch(area -> inside(area, x, z));
    }

    boolean crossesStairRail(int floor, double fromX, double fromZ, double toX, double toZ) {
        if (!enabled() || floor != UPPER) return false;
        boolean fromFlight = inside(stair, fromX, fromZ) && !inside(upperLanding, fromX, fromZ);
        boolean toFlight = inside(stair, toX, toZ) && !inside(upperLanding, toX, toZ);
        if (fromFlight == toFlight) return false;
        return toFlight
                ? !inside(upperLanding, fromX, fromZ)
                : !inside(upperLanding, toX, toZ);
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
