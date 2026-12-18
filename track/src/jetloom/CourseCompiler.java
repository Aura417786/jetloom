package jetloom;

import jetloom.Flight.Gate;
import jetloom.Flight.State;
import jetloom.Flight.Result;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.stream.Collectors;

import static jetloom.Flight.CADENCE;
import static jetloom.Flight.CEILING;
import static jetloom.Flight.FLOOR;
import static jetloom.Flight.MAX;
import static jetloom.Flight.TICKS;

/**
 * Construct actual key-down and key-up events. Use no scripted positions, splines or teleports.
 */
public final class CourseCompiler {
    private static final int VELOCITIES = 2 * MAX + 1;
    private static final int SIZE = (FLOOR - CEILING + 1) * VELOCITIES * 2;
    private static final int BARS = TICKS / CADENCE;
    private static final int NONE = Integer.MIN_VALUE;
    private final int[][] step = new int[2][SIZE];
    private final List<Gate> course;
    private final Gate[] beat = new Gate[BARS + 1];

    public CourseCompiler(List<Gate> course) {
        this.course = List.copyOf(course);
        int previous = 0;
        for (Gate g : course) {
            if (g.at() <= previous) throw new IllegalArgumentException("Gates must be in time order");
            previous = g.at();
            beat[g.at() / CADENCE] = g;
        }
        // The parent index is compact. An additional button state would invalidate the short bound.
        if (SIZE > Short.MAX_VALUE) throw new IllegalStateException("Too many states");
        for (int j = 0; j < SIZE; j += 2)
            for (int bit = 0; bit < 2; bit++) {
                State s = decode(j);
                for (int f = 0; f < CADENCE; f++) s = s.advance(bit == 1);
                step[bit][j] = step[bit][j + 1] = encode(s, bit);
            }
    }

    static int encode(State s, int control) {
        return ((s.y() - CEILING) * VELOCITIES + s.speed() + MAX) * 2 + control;
    }

    static State decode(int key) {
        return new State(height(key), (key / 2) % VELOCITIES - MAX);
    }

    private static int height(int key) {
        return CEILING + key / (VELOCITIES * 2);
    }

    private static int bestIndex(int[] a) {
        int best = 0;
        for (int i = 1; i < a.length; i++) if (a[i] > a[best]) best = i;
        return best;
    }

    public record Witness(List<Integer> presses, List<Integer> heights, int points, int chips, int centers,
                          long visited) {
        public String json() {
            return "{\"presses\":" + presses + ",\"heights\":" + heights + ",\"points\":" + points +
                    ",\"chips\":" + chips + ",\"centers\":" + centers + ",\"transitions\":" + visited + "}";
        }
    }

    public Witness solve(boolean gold) {
        short[][] parent = new short[BARS + 1][SIZE];
        int[] value = new int[SIZE];
        int[] next = new int[SIZE];
        Arrays.fill(value, NONE);
        value[encode(new State(0, 0), 0)] = 0;
        long visited = 0;
        for (int b = 1; b <= BARS; b++) {
            Arrays.fill(next, NONE);
            Gate g = beat[b];
            int goal = g == null ? 0 : g.center(gold);
            int width = g == null ? 0 : g.radius(gold);
            for (int index = 0; index < SIZE; index++) {
                if (value[index] == NONE) continue;
                for (int bit = 0; bit < 2; bit++) {
                    visited++;
                    int n = step[bit][index];
                    int add = (index & 1) == bit ? 0 : -28;
                    if (g != null) {
                        int distance = Math.abs(height(n) - goal);
                        // Missing the requested opening is forbidden. Reward precision, then smoothness.
                        if (distance > width) continue;
                        add += (distance * 3 <= width ? 100000 : 0) - distance * 2;
                    }
                    add -= Math.max(0, Math.abs(height(n)) - 379);
                    int candidate = value[index] + add;
                    if (candidate > next[n]) {
                        next[n] = candidate;
                        parent[b][n] = (short) index;
                    }
                }
            }
            if (g != null && next[bestIndex(next)] == NONE)
                throw new IllegalArgumentException(
                        "Unreachable " + (gold ? "gold" : "blue") + " gate at tick " + g.at());
            int[] buffer = value;
            value = next;
            next = buffer;
        }
        boolean[] holds = new boolean[BARS];
        int last = bestIndex(value);
        for (int b = BARS; b >= 1; b--) {
            holds[b - 1] = (last & 1) == 1;
            last = parent[b][last];
        }
        List<Integer> transitions = new ArrayList<>();
        boolean held = false;
        for (int i = 0; i < holds.length; i++) {
            if (held != holds[i]) transitions.add(i * CADENCE);
            held = holds[i];
        }
        return replay(transitions, visited);
    }

    public Witness replay(List<Integer> presses, long visited) {
        boolean held = false;
        State plane = new State(0, 0);
        Result score = new Result();
        List<Integer> altitudes = new ArrayList<>();
        int cursor = 0, gate = 0;
        for (int tick = 0; tick < TICKS; tick++) {
            if (cursor < presses.size() && tick == presses.get(cursor)) {
                held = !held;
                cursor++;
            }
            plane = plane.advance(held);
            if (gate < course.size() && course.get(gate).at() == tick + 1) {
                score.cross(course.get(gate++), plane.y());
                altitudes.add(plane.y());
            }
        }
        if (cursor != presses.size())
            throw new IllegalArgumentException("Input must increase within the race");
        return new Witness(List.copyOf(presses), List.copyOf(altitudes), score.points, score.chips,
                score.centers, visited);
    }

    public String build() {
        Witness blue = solve(false);
        Witness gold = solve(true);
        String gates = course.stream().map(Gate::asJson).collect(Collectors.joining(",\n    "));
        return "{\n  \"version\":1,\n  \"hz\":" + Flight.HZ + ",\n  \"ticks\":" + TICKS +
                ",\n  \"gates\":[\n    " + gates + "\n  ],\n  \"blue\":" + blue.json() + ",\n  \"gold\":" +
                gold.json() + "\n}\n";
    }

    public static void main(String[] args) throws IOException {
        CourseCompiler compiler = new CourseCompiler(Course.write());
        String json = compiler.build();
        if (args.length == 0) {
            System.out.print(json);
            return;
        }
        Path out = Path.of(args[0]);
        Files.createDirectories(out.toAbsolutePath().getParent());
        Files.writeString(out, json);
        System.out.println("Wrote " + out + " with blue and gold input witnesses.");
    }
}
