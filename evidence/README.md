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

Some diagnostic messages were missing for an IDE inspection tool, and the web report still includes warnings such as unresolved references, inferred template attributes, selectors and spelling. Some are heuristic, e.g. our local `$` DOM helper triggers jQuery suggestions. The separate Java inspection in a headless IDE had inconsistent SDK indexing. A disposable negative-control copy did not complete, and an attempt to isolate the troublesome database plugin hit a JBR crash. No Java inspection pass is claimed. The formatter, strict compiler, executable tests and independent decoder run separately. Only sanitized command metadata and summarized findings are distributed. Paths, workspace state, private caches, raw logs and the disposable negative control are excluded.
