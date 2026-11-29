package kr.naru.world;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class WorldFloorsTest {
    // A stair on the north edge of the plaza (z -46..-38) leading to an upper floor beyond it.
    private static final Floors FLOORS = new Floors(
            new double[] {10, 14, -46, -38},
            new double[] {10, 14, -39, -38},
            new double[] {10, 14, -46, -45},
            List.of(new double[] {8, 16, -56, -46}));

    private final WorldRooms world = new WorldRooms(2, FLOORS);
    private WorldRooms.Joined visitor;
    private WorldRooms.Player last;
    private long now = System.currentTimeMillis();

    @BeforeEach
    void joinVisitor() {
        world.join("visitor", null);
        visitor = joined(world.tick(now), "visitor");
    }

    @Test
    void startsOnTheGroundFloorAndRejectsUpperFloorTargetsWithoutTheStair() {
        walk(12, -37);
        assertThat(last.floor()).isEqualTo(0);

        world.move("visitor", 12, -50);
        assertThat(world.tick(now += 100)).isEmpty();
        assertThat(last).extracting(WorldRooms.Player::z).isEqualTo(-37.0);
    }

    @Test
    void changesFloorOnlyWhenTheStairReachesItsFarLanding() {
        walk(12, -37);
        walk(12, -44);
        assertThat(last.floor()).isEqualTo(0);

        walk(12, -45.5);
        assertThat(last.floor()).isEqualTo(1);

        walk(12, -52);
        assertThat(last).extracting(WorldRooms.Player::z, WorldRooms.Player::floor).containsExactly(-52.0, 1);

        walk(12, -42);
        assertThat(last.floor()).isEqualTo(1);
        walk(12, -38.5);
        assertThat(last.floor()).isEqualTo(0);
    }

    @Test
    void keepsTheUpperFloorInsideItsOwnAreasAndTheStair() {
        walk(12, -37);
        walk(12, -45.5);
        walk(12, -52);

        world.move("visitor", 30, -30);
        assertThat(world.tick(now += 100)).isEmpty();
        world.move("visitor", 20, -52);
        assertThat(world.tick(now += 100)).isEmpty();
        assertThat(last.x()).isEqualTo(12.0);
    }

    @Test
    void keepsTheFloorAcrossReconnectAndResetsItOnAFreshPage() {
        walk(12, -37);
        walk(12, -45.5);
        walk(12, -52);

        world.leave("visitor");
        world.join("returning", visitor.token());
        assertThat(player(world.tick(now += 100), "returning", visitor.id()).floor()).isEqualTo(1);

        world.leave("returning");
        world.join("fresh", visitor.token(), true);
        assertThat(player(world.tick(now += 100), "fresh", visitor.id()).floor()).isEqualTo(0);
    }

    private void walk(double x, double z) {
        world.move("visitor", x, z);
        for (int step = 0; step < 600; step++) {
            var update = world.tick(now += 100);
            if (!update.isEmpty()) last = player(update, "visitor", visitor.id());
        }
    }

    private static WorldRooms.Joined joined(List<WorldRooms.Delivery> messages, String connection) {
        return (WorldRooms.Joined) messages.stream()
                .filter(message -> message.connections().contains(connection) && message.event() instanceof WorldRooms.Joined)
                .findFirst().orElseThrow().event();
    }

    private static WorldRooms.Player player(List<WorldRooms.Delivery> messages, String connection, String id) {
        return messages.stream()
                .filter(message -> message.connections().contains(connection) && message.event() instanceof WorldRooms.Snapshot)
                .map(message -> (WorldRooms.Snapshot) message.event()).flatMap(snapshot -> snapshot.players().stream())
                .filter(player -> player.id().equals(id)).findFirst().orElseThrow();
    }
}
