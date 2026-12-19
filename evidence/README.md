# Evidence guide

These are generated outcomes and test traces. The browser and JVM use the same course. There is no survey, live event or verified world record in this folder.

## Deterministic checks

- From the project root, `node lab/rehearse.mjs` regenerates the pilot choices and compares the flight codes, tips, gates and points with [duel.json](duel.json).
- `node lab/sensitivity.mjs` prints the simulated controller and jitter results in [sensitivity.json](sensitivity.json). These are sensitivity tests of the course, not estimates of human skill. The controller profiles differ in several ways at once.
- `node lab/rebuild.mjs` compiles a new course to `out/` and verifies its LF-normalized SHA-256. The original [build metadata](compiler.json) identifies the Java sources and bundled Kotlin compiler used. With the two toolchains available this also runs [the parity check](replay-parity.json). Java checks 15,219 combinations of initial position and velocity. The browser and Kotlin batch reader produce one digest per flight over 2,160 post-step frames. Each frame contributes a signed 16-bit altitude, signed 8-bit speed and unsigned 16-bit cumulative score, in big-endian order.
- The second duel pilot's flight has 4,410 points, 27 gates, four diamonds, eight centers and 97 input changes. Its SHA-256 is `225d0014ee68bdb6f52fcdff51965f2da3842ebd6375d845c64e0f6801c08a4d`. Open `lab.html#proof` on localhost or HTTPS for a direct check.
- Run only in a disposable copy if adding `--save` to any of the generators. This refreshes tracked evidence and, for the sensitivity run, example controls.

## Browser checks

Use the normal build first. The development dependencies include Playwright, jsQR and axe-core. With a supported Chromium installation, set `BROWSER_BIN` to its executable or install Playwright's own browser with `npx playwright install chromium`. Run each from the project root.

```sh
node lab/browser/full.mjs
node lab/browser/booth.mjs
node lab/browser/axe.mjs
node lab/browser/lab.mjs
node lab/browser/live.mjs
```

Each command opens an ephemeral local HTTP server and an isolated headless browser. Screenshots and JSON go to `out/browser/`. The first four tests use simulated controls or clocks. The fifth dispatches events via real timers during a full flight. [live-smoke.json](live-smoke.json) is one run. [release-smoke.json](release-smoke.json) repeats it after the booth fix. Scheduling changes the result. The check is whether replaying the inputs from storage reproduces the points on screen. A callback measures browser scheduling, not a displayed frame. No physical controller, phone or public booth has been tested.

[Game scan](axe.json) and [recorder scan](axe-lab.json) cover nine game states at each of two sizes plus the recorder at three widths. An empty findings array is limited to the rule set and DOM that axe could examine. Incomplete checks such as color contrast need manual review. The core flight is visual. The project has no equivalent nonvisual course mode.

## IDE activity

The [formatter receipt](idea/course-v1.json) has historical LF-normalized SHA-256 values, taken before later Java fixes. The web inspection receipts cover isolated copies, with file hashes recorded before and after. The findings files summarize per-tool XML output. Compare the [earlier web run](idea/flight-v6-inspectjs-findings.json) and [later web run](idea/flight-v9-inspectjs-findings.json). The later copy also included more dependency files, so broad differences in counts do not measure improvement. The three unused imports removed from the client are verifiable directly.

Some diagnostic messages were missing for an IDE inspection tool, and the web report still includes warnings such as unresolved references, inferred template attributes, selectors and spelling. Some are heuristic, e.g. our local `$` DOM helper triggers jQuery suggestions. The separate Java inspection in a headless IDE had inconsistent SDK indexing. A disposable negative-control copy did not complete, and an attempt to isolate the troublesome database plugin hit a JBR crash. That first attempt produced no usable Java inspection results. The follow-up below used a newly indexed project. The formatter, strict compiler, executable tests and independent decoder run separately. Only sanitized command metadata and summarized findings are distributed. Paths, workspace state, private caches, raw logs and the disposable negative control are excluded.

## How an unreachable check earned its place

A replay stores a reference to the previous state for each step in the course search. The reference fits in a signed Java `short`. On the shipped track there are 801 altitudes, 19 speeds and two button positions. All 30,438 keys round-trip. IntelliJ was right to flag [line 42](../track/src/jetloom/CourseCompiler.java#L42) as always false for those constants.

What happens if a designer makes the aircraft one unit faster? The [audit](../lab/parent-audit.mjs) copies three source files to an empty temporary directory for each build. It changes only the speed limit in the two neighboring cases, compiles with `--release 17 -Xlint:all -Werror` and tests every key through both the state codec and the actual signed narrowing conversion. It then constructs the compiler with an empty gate list, isolating the size guard. The game and its course stay unchanged.

| Speed cap | Keys | Keys changed by narrowing | Constructor |
|---:|---:|---:|---|
| 8 | 27,234 | 0 | Accepted |
| 9 (shipped) | 30,438 | 0 | Accepted |
| 10 | 33,642 | 874 | Rejected by the guard |

Run `node lab/parent-audit.mjs` from the root with a JDK on your path or set `JAVA_HOME`. The [recorded results](state-limit.json) agreed using JDK 17 and the bundled JetBrains Runtime 21 compiler. Counts measure the possible keys, including ones a legal flight might never visit. The original guard is deliberately conservative.

### What the IDE actually checked

On December 19, 2026 we ran the [IntelliJ command-line inspector](https://www.jetbrains.com/help/idea/command-line-code-inspector.html) on two copies of the same four Java files. The first run used a throwaway class containing a division by zero, an invalid array index, a repeated condition, an integer ratio and a null dereference. All five were identified among 15 reported items on the disposable class. The second copy contained just the released sources. Both runs reported the same two items on those sources. The other finding concerned the spelling of `roundtrip` in the test success message. Neither required a change to gameplay.

The earlier failure was consistent with [IDEA-365498](https://youtrack.jetbrains.com/issue/IDEA-365498). We used a dedicated IDE cache with Java support, SDK 17, and the IDE warmup command with builds disabled. After indexing, each inspection used the [GameLogic profile](../.idea/inspectionProfiles/GameLogic.xml) on `track`. Both commands exited successfully. Both sessions also logged an empty IDE task title. [Receipts](idea/java-verified.json) include the SHA-256 fingerprints, times, scope and counts. The playable archive retains the first build. The new audit, receipts and notes are additions to this repository.
