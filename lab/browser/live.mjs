import { go, root } from "./harness.mjs";
import { writeFile } from "node:fs/promises";
import { examples } from "./virtual-flight.mjs";
import { readTape } from "../../src/replay.mjs";
import { evaluate } from "../../src/flight.mjs";
import assert from "node:assert/strict";
import path from "node:path";
await go("dist", "10", async ({ page: p, snap }) => {
  await p.waitForSelector("[data-ready=yes]");
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.locator("#duel").click();
  await p.locator('button[data-action="start-duel"]').focus();
  const trace = await p.evaluate(
    async (runs) => {
      const go = document.querySelector('[data-action="start-duel"]');
      const a = document.querySelector("#air");
      const samples = [],
        gaps = [],
        delays = [];
      const start = performance.now();
      go.click();
      const epoch = start + 2262;
      const events = [];
      for (const [seat, stream] of runs.entries())
        for (const [j, k] of stream.entries()) {
          const code = seat ? "Enter" : "Space",
            time = ((k + 0.5) * 1000) / 60 + epoch;
          setTimeout(
            () => {
              const e = new KeyboardEvent(j % 2 ? "keyup" : "keydown", {
                code,
                bubbles: true,
                cancelable: true,
              });
              events.push([seat, j, k, e.timeStamp - epoch]);
              delays.push(e.timeStamp - time);
              document.activeElement.dispatchEvent(e);
            },
            Math.max(0, time - performance.now()),
          );
        }
      await new Promise((resolve, reject) => {
        const frame = (ts) => {
          if (ts >= epoch) {
            if (samples.length) gaps.push(ts - samples.at(-1));
            samples.push(ts);
          }
          if (a.dataset.screen === "results") resolve();
          else if (ts - start > 43000 || document.querySelector("dialog").open)
            reject(
              new Error(
                "Unexpected pause " +
                  ts +
                  " " +
                  document.querySelector("#inside").textContent.slice(0, 110),
              ),
            );
          else requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      });
      const order = (a) => a.slice().sort((x, y) => x - y);
      const summary = (a) =>
        [0, 0.5, 0.9, 0.95, 0.99, 1].map((q) =>
          Number(order(a)[Math.floor(q * (a.length - 1))].toFixed(2)),
        );
      return {
        resolution: [innerWidth, innerHeight],
        callbacks: samples.length,
        spanMs: +(samples.at(-1) - samples[0]).toFixed(2),
        meanCallbacksPerSecond: +(
          (1000 * (samples.length - 1)) /
          (samples.at(-1) - samples[0])
        ).toFixed(2),
        quantiles: [0, 0.5, 0.9, 0.95, 0.99, 1],
        gapMs: summary(gaps),
        gapsOver50ms: gaps.filter((g) => g > 50).length,
        dispatchDeviationMs: summary(delays),
        buttonEvents: events.length,
        points: Array.from(document.querySelectorAll(".points strong")).map(
          (x) => +x.textContent.replaceAll(",", ""),
        ),
        history: JSON.parse(
          localStorage.getItem("jetloom/v1/last-nine") || "{}",
        ),
      };
    },
    [examples.wait.edges, examples.follow.edges],
  );
  assert.equal(trace.history.total, 2);
  const readbacks = trace.history.previous.map(
    ([, code]) => evaluate(readTape(code)).points,
  );
  assert.deepEqual(readbacks, trace.points);
  delete trace.history;
  const result = {
    method:
      "One local headless browser run in real time, cold-starting a 36 s duel. JS timers dispatch synthetic keyboard events. Timing counts requestAnimationFrame callbacks, which do not measure physical display output. Gameplay updates are fixed at 60 Hz.",
    ...trace,
    verifiedReadbacks: readbacks,
  };
  console.log(result);
  await writeFile(
    path.join(root, "out", "browser", "live-smoke.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  await snap("realtime");
});
