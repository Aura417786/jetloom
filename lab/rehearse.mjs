// Two feedback controllers selected for a close finish. No positions or results are scripted.
import { advance, fly, GATES, evaluate, TOTAL } from "../src/flight.mjs";
import { helpTurn } from "../src/coach.mjs";
import { tape } from "../src/replay.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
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

const roster = [
  {
    seed: 27424,
    cadence: 12,
    wait: 4,
    error: 28,
    predict: 12,
    kites: 60,
  },
  {
    seed: 27859,
    cadence: 11,
    wait: 3,
    error: 37,
    predict: 12,
    kites: 21,
  },
];
const pilots = roster.map(({ seed, ...settings }) => {
  const run = evaluate(controller(seed, settings));
  const tip = helpTurn(run);
  return {
    seed,
    settings,
    code: tape(run.presses),
    points: run.points,
    gates: run.hits,
    changes: run.presses.length,
    tip: {
      gate: tip.id + 1,
      by: tip.by,
      which: tip.index,
      other: tip.other.points,
    },
  };
});
assert.deepEqual(
  pilots.map((x) => x.points),
  [4420, 4410],
);
const data =
  JSON.stringify(
    { note: "Selected simulated duel. Computer controls only.", pilots },
    null,
    2,
  ) + "\n";
if (process.argv.includes("--save"))
  fs.writeFileSync("evidence/duel.json", data);
else
  assert.equal(
    data,
    fs.readFileSync("evidence/duel.json", "utf8").replaceAll("\r\n", "\n"),
  );
console.log(
  "Duel verified",
  pilots.map((p) => p.points),
);
