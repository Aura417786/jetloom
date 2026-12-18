import { go, root } from "./harness.mjs";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const duel = require("../../evidence/duel.json");
await go("dist", "10", async ({ page: p, snap, out, url }) => {
  await p.goto(url + "lab.html");
  await p.waitForSelector("[data-ready=yes]");
  async function jump(id) {
    await p.evaluate(
      (id) =>
        document.querySelector("#" + id).scrollIntoView({ block: "start" }),
      id,
    );
    await p.waitForTimeout(160);
  }
  const text = (sel) => p.locator(sel).textContent();
  assert.match(await text("#strip"), /4,420/);
  assert.match(await text("#note"), /trails by 10/);
  assert.match(await text("#stats"), /5,760/);
  const inspect = [];
  for (const [w, h, k] of [
    [1600, 800, "desk"],
    [390, 844, "mobile"],
    [320, 590, "tiny"],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    if (!(await p.evaluate(() => !!window.axe)))
      await p.addScriptTag({
        path: path.join(root, "node_modules/axe-core/axe.min.js"),
      });
    await p.evaluate(() => window.scrollTo(0, 0));
    await snap("lab-" + k);
    const info = await p.evaluate(async () => {
      const r = await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      });
      return {
        width: innerWidth,
        passed: r.passes.length,
        violations: r.violations.map((x) => [
          x.id,
          x.nodes.map((v) => v.target),
        ]),
      };
    });
    inspect.push(info);
    console.log(info);
    await jump("gold");
    await snap("gold-" + k);
    await jump("proof");
    await snap("audit-" + k);
    await p.locator("#try").click();
    await p.evaluate(() =>
      document.querySelector(".change").scrollIntoView({ block: "center" }),
    );
    await snap("turn-" + k);
    assert.match(await text("#note"), /wins by 120/);
    await p.locator("#reset").click();
  }
  await fs.writeFile(
    path.join(out, "axe-lab.json"),
    JSON.stringify(inspect, null, 2),
  );
  await p.setViewportSize({ width: 1366, height: 768 });
  const ranges = await p.evaluate(() => {
    const set = (el, n) => {
      el.value = n;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const s = document.querySelector("#shift"),
      g = document.querySelector("#gate"),
      list = [],
      markers = [];
    for (let i = -12; i <= 12; i++) {
      set(s, i);
      list.push(document.querySelector("#note").textContent);
    }
    for (let i = 1; i <= 27; i++) {
      set(g, i);
      markers.push(document.querySelector("#moment").textContent);
    }
    return { markers, list };
  });
  console.log("dial", new Set(ranges.list).size, ranges.markers.slice(-3));
  assert.equal(ranges.markers[25], "Orange leads by 75");
  await p.locator("#break").click();
  assert.match(await text("#verdict"), /Rejected/);
  await p.locator("#example").click();
  await p.locator("#verdict code").waitFor({ state: "attached" });
  console.log("Orange digest", await text("#verdict code"));
  await p.locator("#easy").click();
  assert.match(await text("#stats"), /5,040/);
  await p.locator("#route-link").click();
  await p.waitForSelector("#scrub");
  assert.match(await text(".viewnote"), /5,040/);
  await p.locator("#leave").click();
  assert.equal(await p.locator("#air").getAttribute("data-screen"), "home");
  assert.equal(
    await p.evaluate(() => localStorage.getItem("jetloom/v1/last-nine")),
    null,
  );
  await p.goto(url + "lab.html");
  await p.locator("#jump").click();
  await p.waitForSelector("#scrub");
  assert.match(await text(".viewnote"), /27/);
  assert.equal(
    await p.evaluate(() => localStorage.getItem("jetloom/v1/last-nine")),
    null,
  );
});
