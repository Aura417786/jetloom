import { go, root } from "./harness.mjs";
import { gamekit, examples, lines } from "./virtual-flight.mjs";
import { tape } from "../../src/replay.mjs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import jsQR from "jsqr";
await go("dist", "10", async ({ page: p, snap, out, url }) => {
  const { tick, click, hit, action, race, screen, get, start, box, log } =
    await gamekit(p, url);
  const qr = async (sel) => {
    const [data, w, h] = await p.evaluate((sel) => {
      const c = document.querySelector(sel);
      return [
        Array.from(
          c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
        ),
        c.width,
        c.height,
      ];
    }, sel);
    return jsQR(Uint8ClampedArray.from(data), w, h)?.data;
  };
  const modal = async (title) => assert.equal(await get("#dialog-name"), title);
  const assertScreen = async (s) => assert.equal(await screen(), s);
  const step = async (key) => {
    console.log(key);
    await snap(key);
  };
  await click("#learn");
  await modal("Flight school");
  await step("lesson");
  await action("practice");
  const lesson = {
    start: await start(),
    rate: 0.65,
    inc: 256,
    runs: [examples.wait.edges],
  };
  await race({ ...lesson, end: 340 });
  await step("practice");
  await race({ ...lesson, end: 857 });
  await assertScreen("results");
  await step("practiced");
  assert.equal(await log(), null);
  await action("home");
  await click("#duel");
  await step("pair-menu");
  await action("start-duel");
  const full = {
    start: await start(),
    inc: 208,
    runs: [examples.lead.edges, examples.follow.edges],
  };
  for (const [k, t] of [
    ["duel-early", 247],
    ["duel-mid", 1170],
    ["duel-late", 1908],
  ]) {
    await race({ ...full, end: t });
    await step(k);
  }
  await race({ ...full, end: 2161 });
  await assertScreen("results");
  console.log("duel", await get(".tallies"));
  await step("duel-table");
  const history = await log();
  assert.equal(history.total, 2);
  assert.equal(history.previous[0][1], tape(examples.lead.edges));
  assert.equal(history.previous[1][1], tape(examples.follow.edges));
  const first = await qr("#stamp");
  assert(first?.endsWith("#r=" + tape(examples.lead.edges)));
  await action("pilot-1");
  const second = await qr("#stamp");
  assert(second?.endsWith("#r=" + tape(examples.follow.edges)));
  console.log("QR", first.length, second.length);
  const [d] = await Promise.all([p.waitForEvent("download"), action("card")]);
  await d.saveAs(path.join(out, "card.png"));
  await action("clip");
  await tick(270);
  await tick(270);
  await tick(270);
  await assertScreen("track");
  await step("advice");
  await click("#leave");
  await action("watch");
  await tick(165);
  await click("#playback");
  await step("playback");
  await click("#rate");
  await click("#leave");
  await action("hangar");
  await step("history");
  await action("formation");
  await tick(120);
  await p.evaluate(() => {
    const e = document.querySelector("#scrub");
    e.value = 1600;
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await step("formation");
  await click("#leave");
  await modal("Flight board");
  await action("race-1");
  await tick(51);
  await step("opponent");
  await hit("Escape");
  await modal("On hold");
  await step("hold");
  await action("settings");
  await step("prefs");
  await click('[data-pref="calm"]');
  await action("done");
  await modal("On hold");
  await action("resume");
  await race({
    runs: [examples.wait.edges],
    start: await start(),
    end: 2162,
    inc: 287,
  });
  await assertScreen("results");
  assert.equal((await log()).total, 2);
  await step("paused-result");
  await action("home");
  await click("#rival");
  await step("rivals");
  await action("choose-chase");
  await click("#solo");
  const third = {
    runs: [examples.wait.edges],
    start: await start(),
    end: 2161,
    inc: 180,
    kind: "touch",
  };
  await race(third);
  await assertScreen("results");
  assert.equal((await log()).previous[2][1], tape(examples.wait.edges));
  assert.equal((await log()).total, 3);
  await step("solo-score");
  for (const [w, h, k] of [
    [390, 844, "result-mobile"],
    [320, 590, "result-tiny"],
    [1366, 768, "result-laptop"],
    [1024, 768, "result-1024"],
    [854, 390, "result-small"],
  ]) {
    await box(w, h);
    await step(k);
    console.log(
      k,
      await p.evaluate(() => [
        document.querySelector("#results").scrollHeight - innerHeight,
        document.querySelector("#results").scrollWidth - innerWidth,
      ]),
    );
  }
  await box(390, 844);
  await action("home");
  await click("#rival");
  await step("rivals-mobile");
  await click("#dismiss");
  await click("#learn");
  await step("lesson-mobile");
  await click("#dismiss");
  await click("#duel");
  await step("pair-mobile");
  await action("start-duel");
  await race({
    runs: [lines.blue.presses, lines.gold.presses],
    start: await start(),
    end: 2162,
    inc: 314,
    kind: "touch",
  });
  assert.equal((await log()).total, 5);
  await step("duel-mobile");
  await p.evaluate(() => (document.querySelector("#results").scrollTop = 9999));
  await step("qr-mobile");
  await p.goto(url + "#r=" + tape(examples.lead.edges));
  await p.waitForTimeout(250);
  await action("home").catch(() => {});
  await p.reload();
  await p.waitForSelector("#sheet[open]");
  await modal("A flight to beat");
  await step("import-mobile");
  await action("solo");
  await race({
    runs: [examples.wait.edges],
    start: await start(),
    end: 2162,
    inc: 286,
  });
  await assertScreen("results");
  assert.equal((await log()).total, 6);
  await step("remote-result");
});
