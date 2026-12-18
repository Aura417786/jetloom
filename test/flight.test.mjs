import test from "node:test";
import assert from "node:assert/strict";
import {
  START,
  END,
  TOTAL,
  advance,
  evaluate,
  fly,
  hit,
  navigate,
} from "../src/flight.mjs";
import { tape, readTape } from "../src/replay.mjs";
import fs from "node:fs";
const load = (n) =>
  JSON.parse(
    fs.readFileSync(new URL("../src/" + n + ".json", import.meta.url), "utf8"),
  );
test("Both routes that IntelliJ built are actually flyable in the independent game", () => {
  const plan = load("course");
  assert.equal(plan.gates.length, 27);
  for (const i of [0, 9, 18])
    assert.equal(
      plan.gates.slice(i, i + 9).filter((g) => g.c != null).length,
      3,
    );
  assert.equal(TOTAL, 36 * 60);
  assert.equal(START, plan.gates[0].at);
  assert.equal(END, plan.gates[26].at);
  for (const [idx, g] of plan.gates.entries()) {
    assert.ok(g.at % 6 === 0 && (!idx || g.at > plan.gates[idx - 1].at));
    assert.ok(Math.abs(g.y) + g.r <= 418);
    if (g.c != null) assert.ok(Math.abs(g.c - g.y) > g.r + g.n + 25);
  }
  for (const k of ["blue", "gold"]) {
    const record = plan[k];
    const actual = evaluate(record.presses);
    assert.equal(actual.frames.length, TOTAL + 1);
    assert.equal(actual.pins.length, 27);
    assert.equal(actual.hits, 27);
    assert.equal(actual.points, record.points);
    assert.equal(actual.chips, record.chips);
    assert.equal(actual.chips, k === "gold" ? 9 : 0);
    assert.equal(actual.centers, record.centers);
    assert.deepEqual(
      actual.pins.map((p) => p.y),
      record.heights,
    );
    assert.ok(record.presses.length < 156);
  }
});
test("Holding climbs. Letting go descends. The floor and ceiling are recoverable.", () => {
  let x = fly();
  const empty = () => {};
  for (let i = 0; i < 180; i++) advance(x, true, empty);
  assert.equal(x.y, -400);
  for (let i = 0; i < 180; i++) advance(x, false, empty);
  assert.equal(x.y, 400);
  for (let i = 0; i < 40; i++) advance(x, true, empty);
  assert.ok(x.y < 200);
  assert.equal(evaluate([]).hits, 0);
  assert.equal(evaluate([0]).hits, 0);
  assert.equal(evaluate([]).frames.length, TOTAL + 1);
});
test("The tip of the wing owns the hit. The outside edge counts, then a miss clears the chain.", () => {
  const gate = { y: 0, r: 120, c: 260, n: 64 };
  assert.deepEqual(
    [hit(120, gate).type, hit(121, gate).type, hit(260, gate).type],
    ["ring", "miss", "kite"],
  );
  assert.ok(hit(-40, gate).center && !hit(-41, gate).center);
  assert.ok(hit(260, gate).base > hit(0, gate).base);
  const actions = ["ring", "ring", "miss", "kite"].map((kind, i) =>
    hit([2, 110, 150, 260][i], gate),
  );
  let ctx = fly();
  assert.deepEqual(
    actions.map((mark) => {
      navigate(ctx, mark);
      return ctx.chain;
    }),
    [1, 2, 0, 1],
  );
  assert.equal(ctx.longest, 2);
});
test("Malformed inputs cannot acquire a score", () => {
  for (const inputs of [
    [-1],
    [0.5],
    [TOTAL],
    [4, 4],
    [7, 2],
    [0, "2"],
    null,
    { hits: 27 },
  ])
    assert.throws(() => evaluate(inputs));
});
test("A share link carries only input and a route version", () => {
  for (const a of [
    [],
    [0],
    [1, 45, 88, 192, 830, 2159],
    Array.from({ length: TOTAL }, (_, i) => i),
  ]) {
    const code = tape(a);
    assert.ok(code.length < 382 && /^[a-zA-Z0-9_-]+$/.test(code));
    const replay = readTape(code);
    assert.deepEqual(replay, a);
    assert.equal(tape(replay), code);
    assert.throws(() =>
      readTape(code.slice(0, -1) + (code.endsWith("A") ? "B" : "A")),
    );
  }
  for (const broken of ["", "%", null, "A".repeat(500), "#r=cat", "/+/0", "="])
    assert.throws(() => readTape(broken));
});
