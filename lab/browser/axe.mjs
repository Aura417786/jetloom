import { go, root } from "./harness.mjs";
import { gamekit, examples, lines } from "./virtual-flight.mjs";
import path from "node:path";
import fs from "node:fs/promises";
const folder = "dist";
await go(folder, "10", async ({ page: p, out, url }) => {
  const { tick, click, action, race, screen, get, start, box } = await gamekit(
    p,
    url,
  );
  await p.addScriptTag({
    path: path.join(root, "node_modules/axe-core/axe.min.js"),
  });
  const results = [];
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
  ]) {
    await box(width, height);
    const check = async (name) => {
      const report = await p.evaluate(async () => {
        const a = await axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return {
          version: a.testEngine.version,
          passes: a.passes.length,
          incomplete: a.incomplete.map((r) => r.id),
          findings: a.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((x) => ({
              target: x.target,
              failure: x.failureSummary,
            })),
          })),
        };
      });
      console.log(
        width,
        name,
        report.passes,
        JSON.stringify(report.findings).slice(0, 260),
      );
      results.push({ width, height, name, ...report });
    };
    await check("home");
    await click("#learn");
    await check("learn");
    await click("#dismiss");
    await click("#gear");
    await check("settings");
    await click("#dismiss");
    await click("#rival");
    await check("rival");
    await click("#dismiss");
    await click("#duel");
    await check("duel");
    await action("start-duel");
    const run = {
      start: await start(),
      inc: 380,
      runs: [examples.lead.edges, examples.follow.edges],
    };
    await race({ ...run, end: 1134 });
    await check("race");
    await race({ ...run, end: 2161 });
    await check("results");
    await action("clip");
    await tick(90);
    await check("coach");
    await click("#leave");
    await action("hangar");
    await check("hangar");
    await click("#dismiss");
    await action("home");
  }
  await fs.writeFile(
    path.join(out, "axe.json"),
    JSON.stringify(results, null, 2),
  );
});
