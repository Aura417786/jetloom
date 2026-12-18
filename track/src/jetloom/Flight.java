package jetloom;

/**
 * Integer altitude grows down the screen. One control sample equals one 60 Hz tick.
 */
public final class Flight {
    public static final int CEILING = -400, FLOOR = 400, MAX = 9, TICKS = 2160, HZ = 60;
    public static final int CADENCE = 6;

    private Flight() {
    }

    public record State(int y, int speed) {
        public State {
            if (y < CEILING || y > FLOOR || Math.abs((long) speed) > MAX)
                throw new IllegalArgumentException("Flight envelope");
        }

        public State advance(boolean rise) {
            int velocity = Math.max(-MAX, Math.min(MAX, speed + (rise ? -1 : 1)));
            int position = y + velocity;
            if (position < CEILING) return new State(CEILING, 0);
            if (position > FLOOR) return new State(FLOOR, 0);
            return new State(position, velocity);
        }
    }

    public record Gate(int at, int y, int r, Integer kite, int small) {
        public Gate {
            if (at <= 0 || at >= TICKS || at % CADENCE != 0 || r < 1 || Math.abs((long) y) + r > 400)
                throw new IllegalArgumentException("Round gate does not fit at tick " + at);
            if (kite != null &&
                    (small < 1 || Math.abs(kite.longValue()) + small > 400 || Math.abs(kite - y) <= r + small + 25))
                throw new IllegalArgumentException("Kite does not fit at tick " + at);
        }

        int center(boolean gold) {
            return gold && kite != null ? kite : y;
        }

        int radius(boolean gold) {
            return gold && kite != null ? small : r;
        }

        String asJson() {
            return "{\"at\":" + at + ",\"y\":" + y + ",\"r\":" + r + ",\"c\":" + kite + ",\"n\":" + small +
                    "}";
        }
    }

    public static final class Result {
        public int hits, points, chips, chain, centers;

        public void cross(Gate gate, int y) {
            if (y < CEILING || y > FLOOR) throw new IllegalArgumentException("Crossing altitude");
            boolean bonus = gate.kite() != null && Math.abs(gate.kite() - y) <= gate.small();
            int distance = Math.abs(gate.center(bonus) - y);
            int radius = gate.radius(bonus);
            if (distance > radius) {
                chain = 0;
                return;
            }
            boolean center = distance * 3 <= radius;
            hits++;
            if (center) centers++;
            if (bonus) chips++;
            chain++;
            points += (bonus ? 180 : 100) + (center ? 50 : 0) + Math.min(9, chain - 1) * 5;
        }
    }
}
