package kr.naru.world;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class WorldRoomsTest {
    private final WorldRooms world = new WorldRooms(2);

    @Test
    void opensNextRoomAndCapsBothRoomsAndReleasesQueueInOrder() {
        IntStream.rangeClosed(1, 62).forEach(index -> world.join("c" + index, null));
        var initial = world.tick(System.currentTimeMillis());

        assertThat(joined(initial, "c26").room()).isEqualTo(1);
        assertThat(joined(initial, "c27").room()).isEqualTo(2);
        assertThat(initial.stream().map(WorldRooms.Delivery::event)
                .filter(WorldRooms.Snapshot.class::isInstance).map(WorldRooms.Snapshot.class::cast)
                .map(snapshot -> snapshot.players().size()).toList()).containsExactly(30, 30);
        assertThat(waiting(initial, "c61").position()).isEqualTo(1);
        assertThat(waiting(initial, "c62").position()).isEqualTo(2);

        world.leave("c1");
        var stillReserved = world.tick(System.currentTimeMillis());
        assertThat(stillReserved.stream().noneMatch(delivery -> delivery.connections().contains("c61"))).isTrue();

        var released = world.tick(System.currentTimeMillis() + 16_000);
        assertThat(joined(released, "c61").room()).isEqualTo(1);
        assertThat(waiting(released, "c62").position()).isEqualTo(1);
    }

    @Test
    void reconnectsToOriginalRoomAndKeepsMovementRoomScoped() {
        IntStream.rangeClosed(1, 27).forEach(index -> world.join("c" + index, null));
        var initial = world.tick(System.currentTimeMillis());
        var visitor = joined(initial, "c27");
        assertThat(visitor.room()).isEqualTo(2);
        var before = player(initial, "c27", visitor.id());

        world.move("c27", before.x() + 2, before.z());
        var moved = world.tick(System.currentTimeMillis());
        assertThat(player(moved, "c27", visitor.id()).x()).isGreaterThan(before.x());
        assertThat(moved.stream().noneMatch(delivery -> delivery.connections().contains("c1"))).isTrue();

        world.leave("c27");
        world.join("returning", visitor.token());
        var returned = world.tick(System.currentTimeMillis());
        assertThat(joined(returned, "returning")).isEqualTo(visitor);
        assertThat(world.roomFor(visitor.token())).isEqualTo(2);
    }

    @Test
    void freshPageStartsOutsideWhileNetworkReconnectKeepsPosition() {
        long now = System.currentTimeMillis();
        world.join("initial", null);
        var initial = world.tick(now);
        var visitor = joined(initial, "initial");
        var spawn = player(initial, "initial", visitor.id());
        assertThat(spawn.z()).isBetween(43.5, 46.0);
        assertThat(Math.abs(spawn.x())).isLessThan(3);

        world.move("initial", spawn.x(), 17);
        var moved = player(world.tick(now + 100), "initial", visitor.id());
        assertThat(moved.z()).isLessThan(spawn.z());

        world.leave("initial");
        world.join("retry", visitor.token(), false);
        var reconnected = world.tick(now + 200);
        assertThat(player(reconnected, "retry", visitor.id())).isEqualTo(moved);

        world.join("reload", visitor.token(), true);
        var refreshed = world.tick(now + 300);
        assertThat(joined(refreshed, "reload")).isEqualTo(visitor);
        assertThat(player(refreshed, "reload", visitor.id())).isEqualTo(spawn);
    }

    @Test
    void restoresQueuePositionAfterBriefDisconnect() {
        IntStream.rangeClosed(1, 62).forEach(index -> world.join("c" + index, null));
        var first = waiting(world.tick(System.currentTimeMillis()), "c61");

        world.leave("c61");
        assertThat(waiting(world.tick(System.currentTimeMillis()), "c62").position()).isEqualTo(1);

        world.join("returning", first.token());
        var returned = world.tick(System.currentTimeMillis());
        assertThat(waiting(returned, "returning")).isEqualTo(first);
        assertThat(waiting(returned, "c62").position()).isEqualTo(2);
    }

    @Test
    void expiresDisconnectedQueueMembersWhenOpeningASeat() {
        IntStream.rangeClosed(1, 62).forEach(index -> world.join("c" + index, null));
        world.tick(System.currentTimeMillis());

        world.leave("c1");
        world.leave("c61");
        var released = world.tick(System.currentTimeMillis() + 15_000);
        assertThat(joined(released, "c62").room()).isEqualTo(1);
    }

    @Test
    void acceptsMovementInTheExpandedCourtyardButRejectsTargetsOutsideIt() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");

        world.move("visitor", 54, 46);
        List<WorldRooms.Delivery> movement = List.of();
        for (int tick = 1; tick <= 240; tick++) {
            var update = world.tick(now + tick * 100L);
            if (!update.isEmpty()) movement = update;
        }
        var atCorner = player(movement, "visitor", visitor.id());
        assertThat(atCorner.x()).isEqualTo(54);
        assertThat(atCorner.z()).isEqualTo(46);

        world.move("visitor", 54.1, 46);
        assertThat(world.tick(now + 24_100)).isEmpty();
        world.move("visitor", 54, 46.1);
        assertThat(world.tick(now + 24_200)).isEmpty();
    }

    @Test
    void blocksTheRelocatedCherryBedAndLeavesTheCentralWalkwayOpen() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");

        world.move("visitor", -7.8, 2.5);
        assertThat(world.tick(now + 100)).isEmpty();
        // The red fence stands at the bed edge, so a step just inside it is refused too.
        world.move("visitor", -1.8, 2.5);
        assertThat(world.tick(now + 200)).isEmpty();

        world.move("visitor", 0, 0);
        WorldRooms.Player last = null;
        for (int tick = 2; tick <= 120; tick++) {
            var update = world.tick(now + tick * 100L);
            if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
        }
        assertThat(last).isEqualTo(new WorldRooms.Player(visitor.id(), 0, 0, 0));
    }

    @Test
    void walksTheAvenueStairsToTheForecourtAndRejectsTheForestAround() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");

        WorldRooms.Player last = null;
        long tick = 1;
        // The avenue leaves the plaza at its north-west corner and climbs to the apron and the forecourt.
        for (double[] stop : new double[][] {{-48, -24}, {-48, -31}, {-48, -36.5}, {-48, -39}, {-48, -46}}) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 600; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last).isEqualTo(new WorldRooms.Player(visitor.id(), stop[0], stop[1], 0));
        }

        world.move("visitor", -72, -60);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        // The apron in front of the base is only 18m wide; beside it the base slope is not walkable.
        world.move("visitor", -58.5, -39);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        world.move("visitor", -55, -29);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        // Beyond the rear garden is the forest again.
        world.move("visitor", -48, -112);
        assertThat(world.tick(now + tick * 100L)).isEmpty();
    }

    @Test
    void walksThroughTheGroundFloorPastTheStageIntoTheRearGarden() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");
        long tick = 1;
        WorldRooms.Player last = null;

        double[][] route = {
                {-48, -24}, {-48, -52}, {-48, -61},
                {-43, -65}, {-43, -74}, {-43, -77}, {-43, -85},
        };
        for (double[] stop : route) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 600; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last).isEqualTo(new WorldRooms.Player(visitor.id(), stop[0], stop[1], 0));
        }
    }

    @Test
    void entersTheCastleAndClimbsItsStairToTheUpperHallAndBalcony() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");
        long tick = 1;
        WorldRooms.Player last = null;

        double[][] route = {
            {-48, -24}, {-48, -39}, {-48, -46}, {-48, -52}, {-48, -56.5},
            {-37, -56.5}, {-37, -58.5},
        };
        for (double[] stop : route) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 600; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last).isEqualTo(new WorldRooms.Player(visitor.id(), stop[0], stop[1], 0));
        }

        // The stairwell wall closes the stair off from the hall except at its foot just right of the entrance.
        world.move("visitor", -39.0, -66);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();

        world.move("visitor", -37, -71.4);
        for (int step = 0; step < 600 && last.floor() == 0; step++, tick++) {
            var update = world.tick(now + tick * 100L);
            if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
        }
        assertThat(last.floor()).isEqualTo(1);

        for (double[] stop : new double[][] {
                {-34, last.z()}, {-34, -66}, {-34, -56}, {-50, -56}, {-50, -66},
        }) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 600; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last).isEqualTo(new WorldRooms.Player(visitor.id(), stop[0], stop[1], 1));
        }

        // The balcony ends at its rail.
        world.move("visitor", -50, -53);
        assertThat(world.tick(now + tick * 100L)).isEmpty();
    }

    @Test
    void leavesTheHallByTheNorthDoorIntoTheRearGardenButNotIntoItsPondOrStage() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");
        long tick = 1;
        WorldRooms.Player last = null;

        double[][] route = {
            {-48, -24}, {-48, -39}, {-48, -46}, {-48, -52}, {-48, -56.5},
            {-43, -60}, {-43, -70}, {-43, -80}, {-43, -95},
        };
        for (double[] stop : route) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 600; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last).isEqualTo(new WorldRooms.Player(visitor.id(), stop[0], stop[1], 0));
        }

        // The tea house is entered through its south door; its walls and the tea table are not walkable.
        for (double[] stop : new double[][] {{-34.6, -94.5}, {-34.6, -97.5}, {-37.5, -98.8}}) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 600; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last).isEqualTo(new WorldRooms.Player(visitor.id(), stop[0], stop[1], 0));
        }
        world.move("visitor", -29.2, -98);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        world.move("visitor", -34.6, -100.4);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();

        // The pond and the Noh stage are not walkable.
        world.move("visitor", -58, -92);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        world.move("visitor", -50, -72);
        assertThat(world.tick(now + tick * 100L)).isEmpty();
    }

    @Test
    void entersTheOnsenTerraceOnlyByItsStairsFromThePlaza() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");
        long tick = 1;
        WorldRooms.Player last = null;

        for (double[] stop : new double[][] {{50, -14}, {57, -14}, {67, -14}, {67, -5}}) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 500; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last.id()).isEqualTo(visitor.id());
            assertThat(last.floor()).isZero();
            assertThat(Math.hypot(last.x() - stop[0], last.z() - stop[1])).isLessThan(0.001);
        }

        // Beside the stairs the terrace is closed off by its rail, and the house strip is not walkable.
        world.move("visitor", 57, -20);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        world.move("visitor", 83, -21);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        // The south end of the yard stops short of the terrace rail (z 22).
        world.move("visitor", 67, 23);
        assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        world.move("visitor", 93, -14);
        assertThat(world.tick(now + tick * 100L)).isEmpty();
    }

    @Test
    void walksToTheBasinApproachAndReturnsWithoutEnteringTheRetainingWall() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");
        long tick = 1;
        WorldRooms.Player last = null;

        for (double[] stop : new double[][] {{50, 18}, {57, 18}, {50, 18}}) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 500; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(Math.hypot(last.x() - stop[0], last.z() - stop[1])).isLessThan(0.001);
        }

        world.move("visitor", 59.5, 18);
        assertThat(world.tick(now + tick * 100L)).isEmpty();
    }

    @Test
    void crossesTheWaterGardenBridgeToThePavilionIslandAndReturnsOverTheSteppingStones() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");
        long tick = 1;
        WorldRooms.Player last = null;

        double[][] route = {{0, -30}, {0, -45}, {0, -56}, {4.5, -60},
                // The whole round island floor is walkable, not just the strip behind the bridge.
                {-20, -68}, {24, -68}, {-8, -58}, {5, -52}, {13.5, -52}, {9.2, -56}, {9.2, -46}, {9.2, -39}, {9.2, -36}, {-10, -36}, {-10, -39.2}, {-19, -39.2}, {0.5, -39.2}, {18, -39.2},
                // The small stone shrine stands on the shore at x 26.4~30.8, so go round in front of it.
                {25, -40.4}, {25.4, -37.2}, {31.5, -37.2}, {34, -39.2}, {38, -38.5}, {42, -38.4}};
        for (double[] stop : route) {
            world.move("visitor", stop[0], stop[1]);
            for (int step = 0; step < 700; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            assertThat(last.id()).isEqualTo(visitor.id());
            assertThat(Math.hypot(last.x() - stop[0], last.z() - stop[1])).isLessThan(0.001);
        }

        // The water beside the bridge, the strait and the open lake are not walkable.
        for (double[] water : new double[][] {{-6, -46}, {5, -46}, {20, -50}, {12.5, -42}, {18, -42}, {30, -43.1}, {38, -42}, {-22, -50}, {4.5, -90}}) {
            world.move("visitor", water[0], water[1]);
            assertThat(world.tick(now + tick++ * 100L)).isEmpty();
        }
    }

    @Test
    void refusesToWalkIntoTheStreamsideShrineAndWalksAroundIt() {
        world.join("visitor", null);
        long now = System.currentTimeMillis();
        var visitor = joined(world.tick(now), "visitor");
        long tick = 1;
        WorldRooms.Player last = null;
        // The prayer spot in front of the shrine, a target inside the shrine (refused: stays put),
        // then round its west side onto the shore.
        double[][] route = {{0, -30}, {28.6, -37}, {28.6, -39.5}, {25.4, -37.2}, {25.4, -40.1}};
        double[] expected = {0, 0};
        for (int leg = 0; leg < route.length; leg++) {
            double[] target = route[leg];
            world.move("visitor", target[0], target[1]);
            for (int step = 0; step < 300; step++, tick++) {
                var update = world.tick(now + tick * 100L);
                if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
            }
            if (leg != 2) expected = target;
            assertThat(Math.hypot(last.x() - expected[0], last.z() - expected[1])).isLessThan(0.001);
        }
    }

    @Test
    void walksOneStepPerTickByDefaultAndMoreWhenConfigured() {
        double normal = distanceWalkedInOneTick(new WorldRooms(2));
        double fast = distanceWalkedInOneTick(new WorldRooms(2, 5));

        assertThat(fast).isCloseTo(normal * 5, org.assertj.core.data.Offset.offset(1e-6));
    }

    private static double distanceWalkedInOneTick(WorldRooms rooms) {
        rooms.join("visitor", null);
        long now = System.currentTimeMillis();
        var joinedTick = rooms.tick(now);
        var visitor = joined(joinedTick, "visitor");
        var before = player(joinedTick, "visitor", visitor.id());
        rooms.move("visitor", 0, 0);
        var after = player(rooms.tick(now + 200), "visitor", visitor.id());
        return Math.hypot(after.x() - before.x(), after.z() - before.z());
    }

    @Test
    void publishesSledRidingToTheRoomAndClearsItWhenTheVisitorLeaves() {
        world.join("rider", null);
        world.join("peer", null);
        long now = System.currentTimeMillis();
        var initial = world.tick(now);
        var rider = joined(initial, "rider");
        assertThat(player(initial, "peer", rider.id()).sled()).isFalse();

        world.sled("rider", true);
        assertThat(player(world.tick(now + 200), "peer", rider.id()).sled()).isTrue();
        // Repeating the same state does not resend a snapshot.
        world.sled("rider", true);
        assertThat(world.tick(now + 300)).isEmpty();

        world.sled("rider", false);
        assertThat(player(world.tick(now + 400), "peer", rider.id()).sled()).isFalse();

        world.sled("rider", true);
        world.tick(now + 500);
        world.leave("rider");
        world.join("rider-again", rider.token());
        assertThat(player(world.tick(now + 600), "peer", rider.id()).sled()).isFalse();
    }

    @Test
    void ignoresSledFromUnknownConnections() {
        world.sled("nobody", true);
        assertThat(world.tick(System.currentTimeMillis())).isEmpty();
    }

    private static WorldRooms.Joined joined(List<WorldRooms.Delivery> messages, String connection) {
        return (WorldRooms.Joined) messages.stream()
                .filter(message -> message.connections().contains(connection) && message.event() instanceof WorldRooms.Joined)
                .findFirst().orElseThrow().event();
    }

    private static WorldRooms.Waiting waiting(List<WorldRooms.Delivery> messages, String connection) {
        return (WorldRooms.Waiting) messages.stream()
                .filter(message -> message.connections().contains(connection) && message.event() instanceof WorldRooms.Waiting)
                .findFirst().orElseThrow().event();
    }

    private static WorldRooms.Player player(List<WorldRooms.Delivery> messages, String connection, String id) {
        return messages.stream()
                .filter(message -> message.connections().contains(connection) && message.event() instanceof WorldRooms.Snapshot)
                .map(message -> (WorldRooms.Snapshot) message.event()).flatMap(snapshot -> snapshot.players().stream())
                .filter(player -> player.id().equals(id)).findFirst().orElseThrow();
    }
}
