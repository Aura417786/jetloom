package jetloom;

import java.util.ArrayList;
import java.util.List;

import jetloom.Flight.Gate;

/**
 * The three instruments play the same nine-beat motif at different tempos.
 */
public final class Course {
    private Course() {
    }

    public static List<Gate> write() {
        List<Gate> list = new ArrayList<>();
        addPhrase(list, 108, 90, 158, 82, new int[]{-85, -211, -54, 86, 198, 48, -176, -68, 112},
                new Integer[]{null, null, 254, null, null, -224, null, null, -187});
        addPhrase(list, 906, 78, 136, 74, new int[]{218, 54, -172, -230, -40, 182, 149, -120, 38},
                new Integer[]{null, -232, null, 66, null, null, -156, null, null});
        addPhrase(list, 1590, 60, 110, 63, new int[]{161, 237, 20, -141, -58, 175, 11, -170, -68},
                new Integer[]{null, null, null, null, 173, null, -222, null, 200});
        return List.copyOf(list);
    }

    private static void addPhrase(List<Gate> list, int beat, int period, int radius, int small,
                                  int[] mainstream, Integer[] diamonds) {
        if (mainstream.length != 9 || diamonds.length != 9)
            throw new IllegalArgumentException("Every phrase needs nine notes");
        if (java.util.Arrays.stream(diamonds).filter(java.util.Objects::nonNull).count() != 3)
            throw new IllegalArgumentException("Three kite options per leg");
        for (int j = 0; j < 9; j++)
            list.add(new Gate(beat + j * period, mainstream[j], radius, diamonds[j], small));
    }
}
