import {
  evaluate,
  GATES,
  fly,
  advance,
  TOTAL,
  LINES,
  RECORD,
} from "../src/flight.mjs";
import { tape, readTape } from "../src/replay.mjs";
import { writeFileSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const runs = 600;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function rng(seed) {
  let x = seed >>> 0;
  return (n) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return Math.floor((n * ((x ^ (x >>> 16)) >>> 0)) / 4294967296);
  };
}
// Every several frames, steer at either the next wide opening or an alternate.
// Looking ahead accounts for braking. These are parameterized controllers, not human models.
function controller(seed, { cadence, wait, error, predict, kites }) {
  const rand = rng(seed);
  const s = fly(),
    choices = GATES.map((g) => (g.c != null && rand(100) < kites ? g.c : g.y));
  const plan = [],
    pending = [];
  let next = 0,
    held = false;
  for (let t = 0; t < TOTAL; t++) {
    if (next === t) {
      const y = choices[s.next] ?? 0;
      const drift = rand(error * 2 + 1) - error;
      const shouldRise = s.y + s.speed * predict > y + drift;
      pending.push({ at: t + wait, held: shouldRise });
      next += cadence + rand(7) - 3;
    }
    if (pending[0]?.at === t) {
      const action = pending.shift().held;
      if (held !== action) {
        held = action;
        plan.push(t);
      }
    }
    advance(s, held);
  }
  return plan;
}
const profiles = {
  wait: { cadence: 21, wait: 10, error: 76, predict: 0, kites: 0 },
  follow: { cadence: 17, wait: 6, error: 60, predict: 7, kites: 0 },
  lead: { cadence: 12, wait: 2, error: 30, predict: 12, kites: 0 },
  chase: { cadence: 11, wait: 2, error: 22, predict: 12, kites: 100 },
};
function summarize(data) {
  const summary = {};
  for (const name of [
    "points",
    "hits",
    "centers",
    "chips",
    "longest",
    "codeLength",
    "first",
    "middle",
    "final",
  ]) {
    const a = data.map((x) => x[name]).sort((x, y) => x - y);
    summary[name] = {
      p10: a[Math.round(0.1 * (a.length - 1))],
      p50: (a[a.length / 2] + a[a.length / 2 - 1]) / 2,
      p90: a[Math.round(0.9 * (a.length - 1))],
      mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2),
    };
  }
  summary.gates = GATES.map(
    (_, i) =>
      +(
        data
          .map((x) => +(x.pins[i].type !== "miss"))
          .reduce((a, b) => a + b, 0) / data.length
      ).toFixed(3),
  );
  return summary;
}
function row(inputs) {
  const code = tape(inputs);
  const f = evaluate(readTape(code));
  const part = (i) =>
    f.pins.slice(i, i + 9).filter((g) => g.type !== "miss").length;
  assert.ok(
    f.points <= RECORD && f.hits <= 27 && f.centers <= 27 && f.chips <= 9,
  );
  assert.deepEqual(f.presses, inputs);
  return {
    points: f.points,
    hits: f.hits,
    centers: f.centers,
    chips: f.chips,
    longest: f.longest,
    pins: f.pins,
    codeLength: code.length,
    first: part(0),
    middle: part(9),
    final: part(18),
  };
}
const examples = {};
const model = Object.fromEntries(
  Object.entries(profiles).map(([id, profile]) => {
    const data = Array.from({ length: runs }, (_, i) =>
      row(controller(15000 + i, profile)),
    );
    const summary = summarize(data);
    const middle = data.toSorted((a, b) => a.points - b.points)[runs / 2];
    const seed = 15000 + data.indexOf(middle);
    examples[id] = {
      seed,
      expected: middle.points,
      rings: middle.hits,
      edges: controller(seed, profile),
    };
    console.log(
      id,
      summary.points,
      summary.hits,
      summary.first.mean,
      summary.middle.mean,
      summary.final.mean,
      "code",
      summary.codeLength.p90,
    );
    return [id, { profile, summary }];
  }),
);
const timing = {};
for (const count of [1, 2, 3, 5, 9]) {
  const delayed = LINES.gold.map((t) => t + count);
  const trial = row(delayed);
  const data = Array.from({ length: runs }, (_, i) => {
    const rand = rng(41000 + i);
    let prev = -1;
    return row(
      LINES.gold.map(
        (t, index) =>
          (prev = clamp(
            t + rand(2 * count + 1) - count,
            prev + 1,
            TOTAL - LINES.gold.length + index,
          )),
      ),
    );
  });
  const summary = summarize(data);
  timing[count] = {
    uniformShift: { points: trial.points, hits: trial.hits },
    independentJitter: summary,
  };
  console.log(
    "timing ±",
    count,
    summary.points.p50,
    summary.hits.p50,
    "shift",
    trial.points,
  );
}
const report = {
  type: "Synthetic sensitivity tests only. No human participation or outcome is implied.",
  runsPerSetting: runs,
  controllerRuns: runs * Object.keys(model).length,
  jitterRuns: runs * Object.keys(timing).length,
  units:
    "60 ticks per second, position -400 to +400. Each leg has nine opportunities.",
  model,
  timing,
};
report.sha256 = Object.fromEntries(
  [
    "src/course.json",
    "src/replay.mjs",
    "src/flight.mjs",
    "lab/sensitivity.mjs",
  ].map((f) => [
    f,
    createHash("sha256")
      .update(readFileSync(f, "utf8").replaceAll("\r\n", "\n"))
      .digest("hex"),
  ]),
);
if (process.argv.includes("--save")) {
  writeFileSync(
    "evidence/sensitivity.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  writeFileSync("src/practice.json", JSON.stringify(examples, null, 2) + "\n");
}
