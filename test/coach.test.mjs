import assert from "node:assert/strict";
import test from "node:test";
import { LINES, evaluate, GATES, HZ, TOTAL } from "../src/flight.mjs";
import { helpTurn, selectClip, linePlot } from "../src/coach.mjs";
import example from "../src/practice.json" with { type: "json" };

test("one-change coaching is reproducible, local, and strictly beneficial at the gate and finish", () => {
  for (const e of Object.values(example)) {
    const a = evaluate(e.edges);
    const tip = helpTurn(a);
    assert.ok(tip);
    assert.deepEqual(a.presses, e.edges);
    const changes = tip.other.presses.filter(
      (x, i) => a.presses[i] !== x,
    ).length;
    assert.equal(changes, 1);
    assert.equal(tip.other.presses.length, e.edges.length);
    assert.ok(Math.abs(tip.by) <= 12 && tip.by !== 0);
    assert.equal(tip.other.presses[tip.index] - a.presses[tip.index], tip.by);
    assert.ok(tip.other.points > a.points);
    assert.equal(tip.award, tip.other.pins[tip.id].gain - a.pins[tip.id].gain);
    assert.ok(tip.award > 0);
    assert.deepEqual(tip.other.pins.slice(0, tip.id), a.pins.slice(0, tip.id));
    assert.deepEqual(tip.other, evaluate(tip.other.presses));
    const g = GATES[tip.id];
    const clip = selectClip(a, tip);
    assert.ok(
      clip.first <= g.at - HZ && clip.last >= g.at && clip.last <= TOTAL,
    );
  }
});
test("no invented steer or phantom prize for empty, rapid-fire or optimal inputs", () => {
  for (const line of [
    [],
    Array.from({ length: TOTAL }, (_, i) => i),
    LINES.gold,
  ]) {
    const a = evaluate(line);
    assert.equal(helpTurn(a), null);
    const clip = selectClip(a, null);
    assert.ok(clip.first >= 0 && clip.first < clip.last && clip.last <= TOTAL);
  }
});
test("ribbon plot includes the exact end frame and maps signed altitude to its lane", () => {
  const a = evaluate([1, 67, 105, 388]);
  for (const [first, last] of [
    [0, 2160],
    [170, 313],
  ]) {
    const trail = linePlot(a, first, last, 103, 74, 11);
    assert.deepEqual(trail[0], [0, ((a.frames[first] + 400) * 74) / 800]);
    assert.deepEqual(trail.at(-1), [103, ((a.frames[last] + 400) * 74) / 800]);
    assert.ok(
      trail.every(
        ([x, y], i) =>
          x >= 0 &&
          x <= 103 &&
          (!i || x > trail[i - 1][0]) &&
          y >= 0 &&
          y <= 74,
      ),
    );
  }
});
