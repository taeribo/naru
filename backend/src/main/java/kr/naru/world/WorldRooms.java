package kr.naru.world;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class WorldRooms {
    private static final int CAPACITY = 30;
    private static final int OPEN_THRESHOLD = 26;
    private static final long RECONNECT_GRACE = 15_000;

    private final int maxRooms;
    // Match the front movement limit and entrance spawn in terrain.ts.
    private static final double FRONT_LIMIT_Z = 46;
    private static final double ENTRY_SPAWN_Z = FRONT_LIMIT_Z - 2.5;
    private static final double[] CASTLE_OUTER_STAIRS = {-52, -44, -36, -24.1};
    private static final double[][] CASTLE_GROUND_AREAS = {
            CASTLE_OUTER_STAIRS,
            // Castle: apron in front of the stone base, forecourt on the base, the entrance, and the ground-floor hall around the stair.
            {-57, -39, -42.2, -36},
            {-67.29, -28.71, -55.34, -42.2},
            {-50, -46, -55.74, -55.24},
            // Hall without the Noh stage block (castleLayout.ts: NOH_BLOCKS carved out of the hall).
            {-64.556, -39.2, -68.5, -55.68},
            {-64.556, -54, -72.9, -68.5},
            {-46.2, -39.2, -72.9, -68.5},
            {-46.2, -39.2, -76.12, -72.9},
            // North exit door passage, then the raised rear garden (castleLayout.ts: EXIT_PASSAGE, GARDEN_AREAS).
            {-45.6, -39.8, -76.51, -75.92},
            {-67.29, -28.71, -106, -105.6},
            {-67.29, -40.2, -105.2, -101.5},
            {-39.8, -29.4, -105.2, -101.5},
            {-29, -28.71, -105.2, -101.5},
            {-67.29, -40.2, -105.6, -105.2},
            {-29, -28.71, -105.6, -105.2},
            {-67.29, -66.3, -88.8, -76.46},
            {-56.8, -28.71, -88.8, -76.46},
            {-67.29, -62.5, -101.5, -88.8},
            {-45.5, -28.71, -96, -88.8},
            {-45.5, -40.2, -101.5, -96},
            {-39.8, -29.4, -101.5, -101},
            {-39.8, -29.4, -99.8, -96.4},
            {-39.8, -36.1, -101, -99.8},
            {-33.1, -29.4, -101, -99.8},
            {-35.9, -33.3, -96.4, -96},
            {-29, -28.71, -101.5, -96},
            {-55.7, -51.3, -96.2, -91.8},
            {-54.5, -52.5, -91.8, -88.8},
            {-39.2, -35.2, -59.6, -55.68},
            {-35.2, -31.444, -58.2, -55.68},
    };
    // Walkable areas {minX, maxX, minZ, maxZ}; keep in sync with WALKABLE_AREAS in terrain.ts.
    private static final double[][] AREAS = {
            {-54, 54, -38, FRONT_LIMIT_Z},
            {54, 60, -17, -11},
            {54, 58.8, 15, 21},
            {60, 80.5, -27, 20.5},
            {60, 80.5, -38.8, -27},
            // Water garden by the castle (waterGardenLayout.ts): bridge, shore path, stepping stones, island.
            {-1.7, 1.7, -53.9, -38},
            {8.4, 10, -57.2, -38},
            {4.2, 14.2, -54.5, -50.2},
            {-16.7, 19.7, -77.6, -57},
            {-3, 5, -57.2, -53.8},
    };

    // Samples of the rendered south bank, synchronized with waterGardenLayout.ts.
    private static final double[][] SOUTH_SHORE = {
            {-21.5, -40.8}, {-18.056, -41.206}, {-14, -41.9}, {-10.469, -41.438},
            {-7, -41}, {-3.5, -41.656}, {0, -42.3}, {3.563, -41.831},
            {7, -41.3}, {9.938, -41.744}, {13, -42.1}, {16.813, -41.113},
            {21, -40.4}, {25.438, -42.006}, {30, -43.4}, {34.563, -41.969},
            {39, -40}, {43.563, -39.138}, {47, -38.7},
    };

    // {x, z, scale}; matches the rendered pine and maple trunks in waterGardenLayout.ts.
    private static final double[][] WATER_GARDEN_TRUNKS = {
            {-12, -80, 1.1}, {-7, -82, 1.25}, {-2, -81, 1.05},
            {4, -82, 1.2}, {9, -81, 1}, {14, -79.5, 0.9},
            {-9, -79.5, 0.85}, {-15, -78, 0.95}, {-19.8, -39.8, 0.85},
            {-5, -80, 1.1}, {1, -80.5, 0.95}, {12, -80.5, 1.05},
            {-18.8, -40.2, 1.1},
    };

    private final Map<Integer, Room> rooms = new LinkedHashMap<>();
    private final Map<String, Member> members = new LinkedHashMap<>();
    private final Map<String, Member> connections = new LinkedHashMap<>();
    private final ArrayDeque<Member> queue = new ArrayDeque<>();

    private final Floors floors;

    // Walking steps taken per 100 ms tick. 1 is the real speed; raise it only in test environments.
    private final int stepsPerTick;

    @Autowired
    public WorldRooms(
            @Value("${naru.world.max-rooms:2}") int maxRooms,
            @Value("${naru.world.move-steps-per-tick:1}") int stepsPerTick) {
        this(maxRooms, Floors.CASTLE, stepsPerTick);
    }

    public WorldRooms(int maxRooms) {
        this(maxRooms, Floors.CASTLE, 1);
    }

    WorldRooms(int maxRooms, Floors floors) {
        this(maxRooms, floors, 1);
    }

    private WorldRooms(int maxRooms, Floors floors, int stepsPerTick) {
        if (stepsPerTick < 1 || stepsPerTick > 20) {
            throw new IllegalArgumentException("naru.world.move-steps-per-tick must be between 1 and 20");
        }
        this.stepsPerTick = stepsPerTick;
        this.floors = floors;
        if (maxRooms < 1 || maxRooms > 10) {
            throw new IllegalArgumentException("naru.world.max-rooms must be between 1 and 10");
        }
        this.maxRooms = maxRooms;
    }

    public synchronized String join(String connection, String token) {
        return join(connection, token, false);
    }

    public synchronized String join(String connection, String token, boolean startAtEntrance) {
        if (connections.containsKey(connection)) return null;
        expire(System.currentTimeMillis());
        Member member = token == null ? null : members.get(token);
        String replaced = null;
        if (member == null) {
            member = new Member();
            members.put(member.token, member);
            queue.addLast(member);
        } else {
            replaced = member.connection;
            if (replaced != null) connections.remove(replaced);
            if (member.room != null) {
                if (startAtEntrance) placeAtEntrance(member, member.room.members.indexOf(member));
                member.room.dirty = true;
            }
        }
        member.connection = connection;
        member.needsWelcome = true;
        member.leftAt = 0;
        connections.put(connection, member);
        fillQueue();
        return replaced;
    }

    public synchronized void leave(String connection) {
        Member member = connections.remove(connection);
        if (member == null) return;
        member.connection = null;
        member.leftAt = System.currentTimeMillis();
        member.sledding = false;
        if (member.room != null) {
            member.targetX = member.x;
            member.targetZ = member.z;
            member.room.dirty = true;
        }
    }

    /**
     * Snow sled riding is chosen in the browser; the server only relays the flag so other visitors draw the sled.
     * Movement is still checked as ordinary walking. The flag clears when the visitor leaves.
     */
    public synchronized void sled(String connection, boolean riding) {
        Member member = connections.get(connection);
        if (member == null || member.room == null || member.sledding == riding) return;
        member.sledding = riding;
        member.room.dirty = true;
    }

    public synchronized void move(String connection, double x, double z) {
        Member member = connections.get(connection);
        if (member == null || member.room == null || !Double.isFinite(x) || !Double.isFinite(z)) return;
        if (!walkable(member.floor, x, z) || insideCherryBed(x, z)) return;
        member.targetX = x;
        member.targetZ = z;
    }

    synchronized List<Delivery> tick(long now) {
        expire(now);
        fillQueue();
        List<Delivery> deliveries = new ArrayList<>();
        int position = 0;
        for (Member member : queue) {
            if (member.connection == null) continue;
            position++;
            if (member.needsWelcome || member.queuePosition != position) {
                deliveries.add(new Delivery(List.of(member.connection),
                        new Waiting("waiting", member.token, position)));
                member.needsWelcome = false;
                member.queuePosition = position;
            }
        }
        for (Room room : rooms.values()) {
            List<String> recipients = new ArrayList<>();
            List<Player> players = new ArrayList<>();
            for (Member member : room.members) {
                if (member.connection == null) continue;
                recipients.add(member.connection);
                if (member.needsWelcome) {
                    deliveries.add(new Delivery(List.of(member.connection),
                            new Joined("joined", member.token, member.id, room.number)));
                    member.needsWelcome = false;
                    room.dirty = true;
                }
                // Take the extra steps one at a time so walls are still checked at every step.
                for (int step = 0; step < stepsPerTick; step++) {
                    if (advance(member)) room.dirty = true;
                }
                players.add(new Player(member.id, member.x, member.z, member.floor, member.sledding));
            }
            if (room.dirty && !recipients.isEmpty()) {
                deliveries.add(new Delivery(recipients, new Snapshot("snapshot", players)));
            }
            room.dirty = false;
        }
        return deliveries;
    }

    public synchronized Integer roomFor(String token) {
        Member member = token == null ? null : members.get(token);
        return member == null || member.connection == null || member.room == null ? null : member.room.number;
    }

    private void expire(long now) {
        var iterator = members.values().iterator();
        while (iterator.hasNext()) {
            Member member = iterator.next();
            if (member.leftAt == 0 || now - member.leftAt < RECONNECT_GRACE) continue;
            if (member.room == null) {
                queue.remove(member);
            } else {
                member.room.members.remove(member);
                member.room.dirty = true;
            }
            iterator.remove();
        }
    }

    private static void placeAtEntrance(Member member, int slot) {
        // 계단과 좌우 건물 앞의 중앙 진입로에 배치한다.
        member.floor = Floors.GROUND;
        member.x = member.targetX = (slot % 8 - 3.5) * 0.64;
        member.z = member.targetZ = ENTRY_SPAWN_Z + slot / 8 * 0.75;
    }

    private void fillQueue() {
        var waiting = queue.iterator();
        while (waiting.hasNext()) {
            Member member = waiting.next();
            if (member.connection == null) continue;
            Room room = availableRoom();
            if (room == null) return;
            waiting.remove();
            member.room = room;
            member.needsWelcome = true;
            placeAtEntrance(member, room.members.size());
            room.members.add(member);
            room.dirty = true;
            if (room.members.size() == OPEN_THRESHOLD && rooms.size() < maxRooms
                    && rooms.values().stream().allMatch(active -> active.members.size() >= OPEN_THRESHOLD)) {
                openRoom();
            }
        }
    }

    private Room availableRoom() {
        for (Room room : rooms.values()) {
            if (room.members.size() < OPEN_THRESHOLD) return room;
        }
        if (rooms.size() < maxRooms) return openRoom();
        return rooms.values().stream().filter(room -> room.members.size() < CAPACITY).findFirst().orElse(null);
    }

    private Room openRoom() {
        int number = rooms.size() + 1;
        Room room = new Room(number);
        rooms.put(number, room);
        return room;
    }

    // Match CHERRY_POSITION and the red fence ring around the cherry tree in the 3D scene.
    private static boolean insideCherryBed(double x, double z) {
        return Math.hypot(x + 7.8, z - 2.5) < 6.5;
    }

    // Floor 0 walks AREAS; the upper floor walks only the upper areas. The stair belongs to both.
    private boolean walkable(int floor, double x, double z) {
        if (floors.walkable(floor, x, z)) return true;
        if (floor != Floors.GROUND) return false;
        if (x >= -57 && x <= -39 && z >= -38 && z <= -24.1) {
            return z <= -36 || (x >= -52 && x <= -44);
        }
        if (onCastleGround(x, z)) return true;
        if (insideWaterGardenTrunk(x, z) || insideNorthShrine(x, z)) return false;
        for (double[] area : AREAS) {
            if (Floors.inside(area, x, z)) return true;
        }
        return onSouthShore(x, z) || onIsland(x, z);
    }

    // The small stone shrine on the north shore (NorthShrine.tsx): steps, stone base and the low fence around it.
    // Its front step reaches z -37.75; visitors pray from just in front of it.
    private static final double[] NORTH_SHRINE = {26.4, 30.8, -42.2, -37.7};

    private static boolean insideNorthShrine(double x, double z) {
        return Floors.inside(NORTH_SHRINE, x, z);
    }

    private static boolean insideWaterGardenTrunk(double x, double z) {
        if (z > -38.7 || z < -90 || x < -21 || x > 34) return false;
        for (double[] trunk : WATER_GARDEN_TRUNKS) {
            if (Math.hypot(x - trunk[0], z - trunk[1]) < 0.27 * trunk[2] + 0.28) return true;
        }
        return false;
    }

    // The whole flat island floor (waterGardenLayout.ts: onIslandFloor). Its outline wobbles like the rendered shore.
    private static boolean onIsland(double x, double z) {
        double dx = (x - 1.5) / 27;
        double dz = (z + 68.5) / 19;
        double angle = Math.atan2(dz, dx);
        double wobble = 1 + 0.09 * Math.sin(2 * angle + 1.3)
                + 0.06 * Math.sin(3 * angle + 0.4)
                + 0.035 * Math.sin(5 * angle + 2);
        return Math.hypot(dx, dz) / wobble < 0.93;
    }

    private static boolean onSouthShore(double x, double z) {
        if (z > -38 || x < SOUTH_SHORE[0][0]) return false;
        for (int i = 1; i < SOUTH_SHORE.length; i++) {
            double[] right = SOUTH_SHORE[i];
            if (x > right[0]) continue;
            double[] left = SOUTH_SHORE[i - 1];
            double t = (x - left[0]) / (right[0] - left[0]);
            return z >= left[1] + (right[1] - left[1]) * t + 0.85;
        }
        return false;
    }

    private boolean onCastleGround(double x, double z) {
        if (floors.enabled() && Floors.inside(floors.stair(), x, z)) return true;
        for (double[] area : CASTLE_GROUND_AREAS) {
            if (Floors.inside(area, x, z)) return true;
        }
        return false;
    }

    private boolean crossesCastleSide(Member member, double x, double z) {
        if (floors != Floors.CASTLE || member.floor != Floors.GROUND
                || onCastleGround(member.x, member.z) == onCastleGround(x, z)) {
            return false;
        }
        return Math.min(member.z, z) < CASTLE_OUTER_STAIRS[3] - 0.45
                || Math.min(member.x, x) < CASTLE_OUTER_STAIRS[0]
                || Math.max(member.x, x) > CASTLE_OUTER_STAIRS[1];
    }

    private boolean canStep(Member member, double x, double z) {
        return walkable(member.floor, x, z)
                && !crossesCastleSide(member, x, z)
                && !floors.crossesStairRail(member.floor, member.x, member.z, x, z);
    }

    private boolean advance(Member member) {
        double dx = member.targetX - member.x;
        double dz = member.targetZ - member.z;
        double distance = Math.hypot(dx, dz);
        if (distance < 0.001) return false;
        double step = Math.min(1, 0.45 / distance);
        double x = member.x + dx * step;
        double z = member.z + dz * step;
        if (!canStep(member, x, z)) {
            // Slide along one axis before giving up so corners of the avenue are passable.
            if (canStep(member, x, member.z)) {
                z = member.z;
            } else if (canStep(member, member.x, z)) {
                x = member.x;
            } else {
                member.targetX = member.x;
                member.targetZ = member.z;
                return false;
            }
            if (Math.abs(x - member.x) < 1e-9 && Math.abs(z - member.z) < 1e-9) {
                // Sliding along the blocked axis does not move: stop instead of re-sending the same position.
                member.targetX = member.x;
                member.targetZ = member.z;
                return false;
            }
        }
        if (insideCherryBed(x, z)) {
            member.targetX = member.x;
            member.targetZ = member.z;
            return false;
        }
        member.x = x;
        member.z = z;
        member.floor = floors.floorAt(member.floor, x, z);
        return true;
    }

    private static final class Member {
        final String id = UUID.randomUUID().toString();
        final String token = UUID.randomUUID().toString();
        String connection;
        Room room;
        long leftAt;
        boolean needsWelcome;
        int queuePosition;
        double x;
        double z;
        int floor;
        double targetX;
        double targetZ;
        boolean sledding;
    }

    private static final class Room {
        final int number;
        final List<Member> members = new ArrayList<>();
        boolean dirty;

        Room(int number) { this.number = number; }
    }

    record Delivery(List<String> connections, Object event) {}
    record Waiting(String type, String token, int position) {}
    record Joined(String type, String token, String id, int room) {}
    record Player(String id, double x, double z, int floor, boolean sled) {
        Player(String id, double x, double z, int floor) {
            this(id, x, z, floor, false);
        }
    }
    record Snapshot(String type, List<Player> players) {}
}
