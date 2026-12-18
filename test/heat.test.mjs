import { test } from "node:test";
import assert from "node:assert/strict";
import { TOTAL, HZ, evaluate, LINES } from "../src/flight.mjs";
import { Heat } from "../src/heat.mjs";
function drive(heat, presses, player, drift = 0) {
  let on = false;
  return presses.map((tick, i) => {
    const time = heat.epoch + ((tick + 0.2) * 1000) / HZ / heat.rate;
    const held = (on = !on);
    return {
      at: time + (i % 2 ? drift : 0),
      send: () => heat.key(player, held, time),
    };
  });
}
for (const fps of [24, 30, 50, 59.94, 60, 90, 120, 144, 165, 240]) {
  test(
    "Duel at " + fps + " fps preserves both tapes including delayed events",
    () => {
      const heat = new Heat(2, 3000, 1);
      const events = [
        ...drive(heat, LINES.blue, 0, 31),
        ...drive(heat, LINES.gold, 1, 18),
      ].sort((a, b) => a.at - b.at);
      const got = [];
      for (let t = 2500; t <= 39100; t += 1000 / fps) {
        while (events.length && events[0].at <= t) events.shift().send();
        heat.draw(t, (seat, g) => got.push(seat + "/" + g.id));
      }
      const result = heat.finish();
      assert.deepEqual(result[0].frames, evaluate(LINES.blue).frames);
      assert.deepEqual(result[1].frames, evaluate(LINES.gold).frames);
      assert.deepEqual(
        result.map((r) => r.points),
        [5040, 5760],
      );
      assert.equal(new Set(got).size, 54);
      assert.equal(got.length, 54);
    },
  );
}
test("Events before launch, releases, tiny taps and speed changes are reproducible", () => {
  const h = new Heat(1, 3000, 0.65);
  h.key(0, true, 2800);
  h.draw(2899);
  assert.equal(h.tick, 0);
  h.draw(3257);
  assert.equal(h.tick, 10);
  h.key(0, false, 3259);
  h.key(0, true, 3260);
  h.key(0, false, 3400);
  h.draw(3600);
  assert.throws(() => h.finish());
  h.shift(15733);
  h.draw(19333);
  assert.equal(h.tick, 23);
  h.draw(90000);
  assert.equal(h.tick, TOTAL);
  assert.deepEqual(h.finish()[0].presses, [0, 15]);
  assert.ok(!h.ranked);
});
test("Opposite inputs at one timestamp cancel. Impossible seats are ignored.", () => {
  const h = new Heat(1, 0, 1);
  h.key(-1, true, 0);
  h.key(0, true, 0);
  h.key(0, false, 0);
  h.draw(36000);
  assert.equal(h.finish()[0].points, 0);
  assert.deepEqual(h.finish()[0].presses, []);
});
