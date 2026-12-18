import { go, root } from "./harness.mjs";
import { gamekit, examples, lines } from "./virtual-flight.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { tape } from "../../src/replay.mjs";
await go("dist", "10", async ({ page: p, out, snap, url }) => {
  const { tick, click, hit, action, race, screen, get, start, box, log } =
    await gamekit(p, url);
  const check = async (want) => assert.equal(await screen(), want);
  const read = async (k) => get('[data-seat="' + k + '"]');
  await click("#gear");
  await click('[data-pref="booth"]');
  await action("done");
  await tick(24200);
  await check("track");
  assert.match(await get(".viewnote"), /computer demo/i);
  await hit("Escape");
  await check("home");
  await hit("Space");
  await check("track");
  await tick(981);
  assert.equal(await p.locator("#sheet").isVisible(), false);
  await race({
    start: await p.evaluate(() => _time() + 754 * 3 - 981),
    runs: [[]],
    end: 2162,
    inc: 514,
  });
  await check("results");
  assert.equal(await log(), null);
  await tick(21000);
  await check("home");
  const pad = () => ({
    buttons: Array.from({ length: 18 }, () => ({ pressed: false })),
    index: 0,
    axes: [0, 0],
    connected: true,
    mapping: "standard",
  });
  const controllers = [pad(), { ...pad(), index: 1 }];
  const set = async () =>
    p.evaluate((c) => {
      _gamepads(c);
      _tick(16);
    }, controllers);
  await set();
  // A pad selects SOLO on a fresh deck. B pauses. Abort, then test both seats.
  await p.evaluate(() => document.activeElement.blur());
  controllers[0].buttons[0].pressed = true;
  await set();
  await check("track");
  controllers[0].buttons[0].pressed = false;
  controllers[1].buttons[1].pressed = true;
  await set();
  assert.equal(await get("#dialog-name"), "On hold");
  controllers[1].buttons[1].pressed = false;
  await set();
  await action("home");
  await click("#duel");
  await action("start-duel");
  await race({
    start: await start(),
    runs: [examples.follow.edges, examples.lead.edges],
    end: 2161,
    inc: 50,
    kind: "pad",
  });
  await check("results");
  assert.equal((await log()).total, 2);
  await tick(21000);
  await check("home");
  await tick(24200);
  await check("track");
  assert.match(await get(".viewnote"), /Formation • 2 of 9/);
  await hit("Space");
  await check("home");
  await p.evaluate(() => _gamepads([]));
  await tick(17);
  await click("#duel");
  await action("start-duel");
  await tick(220);
  await tick(550);
  await tick(502);
  await tick(592);
  await tick(520);
  await tick(712);
  assert.equal(await get("#dialog-name"), "On hold");
  await action("restart");
  await hit("Space");
  await hit("KeyW");
  await hit("Space", false);
  assert.equal(
    await p.locator('[data-seat="0"]').getAttribute("aria-pressed"),
    "true",
  );
  await hit("KeyW", false);
  assert.equal(
    await p.locator('[data-seat="0"]').getAttribute("aria-pressed"),
    "false",
  );
  await hit("Enter");
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal(await get("#dialog-name"), "On hold");
  await action("home");
  const pairs = [
    ["wait", "lead"],
    ["follow", "wait"],
    ["chase", "follow"],
    ["lead", "chase"],
  ];
  for (const [i, keys] of pairs.entries()) {
    await click("#duel");
    await action("start-duel");
    await race({
      start: await start(),
      runs: keys.map((x) => examples[x].edges),
      end: 2161,
      inc: 428,
      kind: i % 2 ? "touch" : "keys",
    });
    await check("results");
    await action("home");
  }
  assert.equal((await log()).total, 10);
  assert.equal((await log()).previous.length, 9);
  assert.equal((await log()).previous[0][0], 2);
  await click("#hangar");
  await action("formation");
  await tick(80);
  await p.evaluate(() => {
    const el = document.querySelector("#scrub");
    el.value = 1267;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await snap("board-nine");
  await click("#leave");
  await action("wipe");
  await action("hangar");
  assert.equal((await log()).total, 10);
  await action("wipe");
  await action("confirm-wipe");
  await click("#dismiss");
  assert.equal((await log()).total, 0);
  await click("#rival");
  await p.evaluate(() => {
    const entry = document.querySelector("#ticket-entry");
    entry.value = "https://example.invalid/#r=BAD";
    document.querySelector("#import-flight").requestSubmit();
  });
  assert.match(await get("#import-error"), /did not load/);
  await p.evaluate((code) => {
    const entry = document.querySelector("#ticket-entry");
    entry.value = code;
    document.querySelector("#import-flight").requestSubmit();
  }, tape(lines.gold.presses));
  assert.equal(await get("#dialog-name"), "A flight to beat");
  assert.equal((await log()).total, 0);
  await action("preview-rival");
  await tick(120);
  await click("#leave");
  await click("#dismiss");
  await click("#solo");
  await tick(1);
  await race({
    start: await p.evaluate(() => _time() + 754 * 3 - 1),
    runs: [examples.chase.edges],
    end: 2164,
    inc: 465,
  });
  assert.equal((await log()).total, 1);
  assert.equal((await log()).previous[0][1], tape(examples.chase.edges));
  await action("clip");
  await check("track");
  await tick(61000);
  await check("home");
  await click("#duel");
  await action("start-duel");
  await hit("Space");
  await p.evaluate(() =>
    document.activeElement.dispatchEvent(
      new KeyboardEvent("keyup", {
        bubbles: true,
        ctrlKey: true,
        code: "Space",
      }),
    ),
  );
  assert.equal(
    await p.locator('[data-seat="0"]').getAttribute("aria-pressed"),
    "false",
  );
  console.log(
    "Booth, 2 synthetic gamepads, idle attract, held keys, pause, wipe and untrusted link PASS",
  );
});
