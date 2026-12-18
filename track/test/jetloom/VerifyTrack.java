package jetloom;

import java.util.List;

import jetloom.Flight.Gate;
import jetloom.Flight.State;
import jetloom.CourseCompiler.Witness;

public final class VerifyTrack {
    private VerifyTrack() {
    }

    private static void rejected(Runnable action) {
        try {
            action.run();
        } catch (IllegalArgumentException expected) {
            return;
        }
        throw new AssertionError("Accepted an invalid sequence");
    }

    public static void main(String[] args) {
        if (!VerifyTrack.class.desiredAssertionStatus()) throw new IllegalStateException("Use -ea");
        for (int y = -400; y <= 400; y++)
            for (int v = -9; v <= 9; v++) {
                State s = new State(y, v);
                assert CourseCompiler.decode(CourseCompiler.encode(s, 0)).equals(s);
                assert CourseCompiler.decode(CourseCompiler.encode(s, 1)).equals(s);
                State mirror = new State(-y, -v).advance(false);
                State up = s.advance(true);
                assert up.y() == -mirror.y() && up.speed() == -mirror.speed();
            }
        List<Gate> gates = Course.write();
        assert gates.size() == 27 && gates.stream().filter(g -> g.kite() != null).count() == 9;
        CourseCompiler compiler = new CourseCompiler(gates);
        for (boolean high : new boolean[]{false, true}) {
            Witness w = compiler.solve(high);
            assert w.chips() == (high ? 9 : 0);
            assert w.heights().size() == gates.size();
            for (int i = 0; i < gates.size(); i++) {
                Gate g = gates.get(i);
                assert Math.abs(w.heights().get(i) - g.center(high)) <= g.radius(high);
            }
            assert w.equals(compiler.replay(w.presses(), w.visited()));
            System.out.println(
                    (high ? "Gold" : "Blue") + " centers " + w.centers() + "/27  transitions " + w.visited() +
                            "  presses " + w.presses().size());
        }
        assert compiler.replay(List.of(), 0).points() == 0;
        rejected(() -> compiler.replay(List.of(50, 20), 0));
        rejected(() -> new State(0, Integer.MIN_VALUE));
        rejected(() -> new Gate(60, Integer.MIN_VALUE, 5, null, 1));
        rejected(() -> new Gate(60, 15, Integer.MAX_VALUE, null, 1));
        rejected(() -> new Gate(60, 0, 10, Integer.MIN_VALUE, 10));
        rejected(() -> new Gate(60, 0, 10, 100, Integer.MAX_VALUE));
        rejected(() -> new Flight.Result().cross(gates.get(0), Integer.MIN_VALUE));
        rejected(() -> new Gate(57, 0, 100, null, 50));
        rejected(() -> new Gate(60, 0, 100, 102, 40));
        rejected(() -> new CourseCompiler(List.of(new Gate(6, 290, 30, null, 80))).solve(false));
        System.out.println(
                "Mirror and roundtrip checked for 15,219 altitude/velocity pairs. Ten invalid cases rejected.");
    }
}
