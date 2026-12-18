import test from "node:test";
import assert from "node:assert/strict";
import { Hangar, fromHash, channel } from "../src/hangar.mjs";
import { tape } from "../src/replay.mjs";
import { LINES, evaluate } from "../src/flight.mjs";
const store = (s = null) => ({
  value: s,
  getItem(k) {
    assert.equal(k, channel);
    return this.value;
  },
  setItem(k, v) {
    assert.equal(k, channel);
    this.value = v;
  },
});
test("Only the most recent nine local flights are woven, with a separate station record", () => {
  const memory = store();
  const h = new Hangar(memory);
  assert.deepEqual(h.wings, []);
  assert.equal(h.best, null);
  for (let i = 1; i <= 12; i++)
    h.save([i === 1 ? evaluate(LINES.gold) : evaluate([10, 20 + i, 45])], true);
  const fresh = new Hangar(memory);
  assert.equal(fresh.wings.length, 9);
  assert.equal(fresh.total, 12);
  assert.equal(fresh.wings[0].serial, 4);
  assert.equal(fresh.latest.serial, 12);
  assert.equal(fresh.best.run.points, 5760);
  assert.ok(
    !memory.value.includes("points") && !memory.value.includes("frames"),
  );
  fresh.wipe();
  assert.equal(new Hangar(memory).best, null);
});
test("An unranked heat, an empty seat and an incoming challenge cannot change booth history", () => {
  const h = new Hangar(store());
  const demo = evaluate(LINES.blue);
  h.save([demo], false);
  h.save([evaluate([])], true);
  assert.equal(h.total, 0);
  assert.equal(fromHash("#r=" + tape(LINES.gold)).run.points, 5760);
  assert.equal(h.best, null);
  assert.equal(fromHash("#r="), null);
  assert.equal(fromHash("#r=%3c"), null);
  h.save([demo, { ...demo, points: 100000000 }], true);
  assert.equal(h.best.run.points, 5040);
  assert.equal(h.total, 2);
});
test("An offline station can still race when local storage is missing or corrupt", () => {
  const inputs = [
    store("bad"),
    store('["bad"]'),
    store("x".repeat(50000)),
    {
      getItem() {
        throw Error("policy");
      },
      setItem() {
        throw Error("policy");
      },
    },
    null,
  ];
  for (const io of inputs) {
    const h = new Hangar(io);
    assert.ok(!h.best);
    h.save([evaluate(LINES.gold)], true);
    assert.equal(h.total, 1);
    assert.equal(h.latest.run.hits, 27);
  }
});
