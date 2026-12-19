# Jetloom 9  /  Breakwater Cup

[Open the demo](https://jetloom-nine.huafeihua560.chatgpt.site/) · [Replay the finish](https://jetloom-nine.huafeihua560.chatgpt.site/lab.html#finish) · [Booth kit](media/Booth-kit.EN.pdf) · [Download original source](https://jetloom-nine.huafeihua560.chatgpt.site/source.zip)

[![Reverse a photo finish by changing one input](media/heat.png)](https://jetloom-nine.huafeihua560.chatgpt.site/)

**A 36-second air race for the next person in line.** Hold to climb. Let go to dive. At the finish, the other pilot gets a shot at your exact path. The last nine flights return as one formation while the booth is idle.

[How the course was built](AI_SHOWCASE.md) · [Selected duel](evidence/duel.json) · [Check the results](evidence/README.md) · [License](LICENSE)

## Run a heat

Use Node.js 24 (tested with 24.22.2). Installation needs the npm registry. There are no keys, user accounts, databases or live feeds. From the folder containing this file run

```sh
npm ci --ignore-scripts
npm test
npm run build
npm start
```

Open [the flight deck](http://127.0.0.1:4329/) or [the recorder](http://127.0.0.1:4329/lab.html) in a recent desktop browser. The small local server listens only on this computer. For an event, serve the contents of `dist/` as static files over HTTPS. Keep the spelling of the files. The QR points to the current origin and path, so use a publicly reachable host for phone challenges. A loopback URL is only useful on the same device.

### The 90-second judge route

1. Start [the last gate](http://127.0.0.1:4329/#show=27). Two computer pilots have traded the lead. Orange has cleared every gate. Blue has just missed one.
2. In [Photo finish](http://127.0.0.1:4329/lab.html#finish), compare gates 25, 26 and 27. Change a single press by 200 ms. Orange goes from ten behind to 120 ahead. All later control changes stay fixed. Reset it and check the original result.
3. In [Verify](http://127.0.0.1:4329/lab.html#proof), try the example and damage it. On a secure origin, compare the valid flight hash to the Kotlin result in [compiler.json](evidence/compiler.json). Try a code from your own finish screen.
4. Fly [a new race](http://127.0.0.1:4329/). Take one seat or share the keyboard. Switch pilots on the results page. Inspect a turn, download a flight card or pass the challenge along.

### Field controls

| Action | Pilot 1 | Pilot 2 |
| --- | --- | --- |
| Hold for upward acceleration | W or Space | ↑ or Enter |
| Touch | Hold your pad | Hold your pad |
| Standard gamepad | First pad A | Second pad A |

Release to accelerate down. The nose keeps some speed when you switch direction. Start turning before you reach the next ring. Escape or P pauses, M toggles sound and F requests full screen. On a controller, use Start to pause. Use the slower nine-gate flight school with its aim guide to practice. Enable reduced motion or gentler effects in settings. Audio needs a user gesture in most browsers.

**Scoring.** A blue gate pays 100. On nine of the 27 gates there is also a smaller gold diamond worth 180. The nose can score through one opening at a time. Within the middle third, add 50. Each preceding hit in the streak adds 5, capped at 45. Missing breaks the streak. Both seats keep flying until the end. A full center line through all nine diamonds reaches 5,760.

### Staff a booth

- Use landscape, a physical keyboard or two touch targets. Check both seats at the same time at the actual venue. Some keyboards cannot register every key combination. W and ↑ are alternatives.
- In settings enable **Event booth**. After 20 seconds with no interaction on results, the deck hands control back. The last eligible flight becomes the next rival. After 24 idle seconds at home, a silent formation starts. A key or tap exits it. Idle dialogs, paused playback and looping reviews return home after a minute. Leave this tab in the foreground.
- Each finish can share a QR and a PNG. The challenge fits in the URL fragment. The site has no score endpoint. Anyone holding the link can replay the input. Saving or sharing a card is optional. Explain this before a public round.
- The board keeps up to nine recent eligible paths and the best locally. The camera switches every four seconds. With no recorded paths the idle feature uses a labeled computer demonstration. Clear the flight board between events. If storage is denied the board is temporary. A paused round and a practice round do not count.
- For prizes, supervise the heat on a trusted local machine. Anyone can synthesize these public control codes. The checksum catches damage, it does not establish who flew. Imported rivals cannot populate the board.

## Inspect and reproduce

| Command | Result |
| --- | --- |
| `node lab/rehearse.mjs` | Replays both seeded pilots and checks the selected photo finish. |
| `node lab/sensitivity.mjs` | Runs 2,400 synthetic pilots and 3,000 timing perturbations. No people took part. |
| `node lab/rebuild.mjs` | Compiles the Java course, runs its tests and compares it with the shipped course. With the Kotlin compiler, it also checks the second reader. |
| `node lab/parent-audit.mjs` | Tests every parent index with three speed limits. See [the two Java findings](evidence/README.md#how-an-unreachable-check-earned-its-place) and [results](evidence/state-limit.json). Requires Java 17 or newer. |

Set `IDEA_HOME` to a local IntelliJ IDEA installation with a bundled JDK and Kotlin compiler. This build used IDEA 2025.1, JetBrains Runtime 21.0.6 and the bundled Kotlin compiler. Alternatively set `JAVA_HOME` to a JDK 17+ and `KOTLIN_HOME` to a Kotlin JVM compiler distribution with `lib/kotlin-compiler.jar`. A JDK alone suffices for the course. See [the evidence guide](evidence/README.md) before using `--save`.

Open the project in IntelliJ IDEA, choose SDK 17 and run **Verify track**. **Compile course** writes `src/course.json`. The audit is optional at runtime. The two run configurations, inspection profile and formatting settings are included. No proprietary IDE binaries are redistributed.

### Where to look

- `track/` contains the Java gate generator, search and regression tests. `audit/FlightAudit.kt` is an independent decoder and uses the Java flight model.
- `src/flight.mjs` is the integer 60 Hz simulation. `heat.mjs` reconciles late events. `coach.mjs` searches nearby alternatives. `replay.mjs` stores the transition ticks as deltas or a bit set, using the shorter encoding. `ticket.mjs` draws a local QR.
- `art/` contains the plane meshes, software rasterizer and baker. Generated poses are included. `src/sky.mjs` and `src/stage.mjs` draw the harbors. `src/audio.mjs` synthesizes the score and gate cues.
- `lab.html` uses the same score engine as the live heat. Its seeded pilots were selected for a close outcome. The browser tests used simulated input and viewport sizes. Hardware, human playability and event throughput have not been evaluated with visitors.

Original code and game art are MIT licensed. Third-party fonts, icons and libraries retain the terms in [the notices](THIRD_PARTY.txt) and [the QR notice](THIRD_PARTY_QR.txt). The AI workflow and its limitations are documented [here](AI_SHOWCASE.md).
