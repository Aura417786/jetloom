import { chromium } from "playwright";
import http from "node:http";
import path from "node:path";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const types = {
  html: "text/html",
  js: "text/javascript",
  mjs: "text/javascript",
  css: "text/css",
  json: "application/json",
  woff2: "font/woff2",
  png: "image/png",
  svg: "image/svg+xml",
  zip: "application/zip",
  wasm: "application/wasm",
  jpg: "image/jpeg",
  ico: "image/x-icon",
  csv: "text/csv",
  txt: "text/plain",
  wav: "audio/wav",
  mp3: "audio/mpeg",
  webp: "image/webp",
  mp4: "video/mp4",
  pdf: "application/pdf",
};
export async function server(folder) {
  const dir = path.resolve(root, folder);
  const server = http.createServer(async (req, res) => {
    try {
      const uri = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      const dest = path.resolve(
        dir,
        "." + uri + (uri.endsWith("/") ? "index.html" : ""),
      );
      if (!dest.startsWith(dir + path.sep)) throw new Error();
      const ext = path.extname(dest).slice(1);
      const data = await fs.readFile(dest);
      res
        .writeHead(200, {
          "Content-Type": types[ext] || "application/octet-stream",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "no-store",
        })
        .end(data);
    } catch {
      res.writeHead(404).end("Not found");
    }
  });
  await new Promise((res, rej) =>
    server.on("error", rej).listen(0, "127.0.0.1", res),
  );
  return { url: "http://127.0.0.1:" + server.address().port + "/", server };
}
export async function browser() {
  return await chromium.launch({
    headless: true,
    ...(process.env.BROWSER_BIN
      ? { executablePath: process.env.BROWSER_BIN }
      : {}),
  });
}
export async function go(folder, slug, tests, args = {}) {
  const out = path.resolve(root, "out", "browser");
  await fs.mkdir(out, { recursive: true });
  if (folder !== "dist")
    throw new Error("Browser test expects dist in project");
  const local = await server(folder);
  const errors = [];
  let b;
  try {
    b = await browser();
    const ctx = await b.newContext({
      viewport: { width: 1440, height: 900 },
      ...args,
      acceptDownloads: true,
    });
    const page = await ctx.newPage();
    page.on("pageerror", (ex) => {
      errors.push(ex.message);
      console.error("Page:", ex.message);
    });
    page.on("console", (a) => {
      if (a.type() === "warning" || a.type() === "error") {
        const from = a.location().url || "";
        if (from && !from.startsWith(local.url)) return;
        console.log(a.type(), from.slice(0, 100), a.text().slice(0, 240));
        if (a.type() === "error") errors.push(a.text());
      }
    });
    page.on("requestfailed", (a) =>
      console.log("request failed", a.url().split("?")[0].slice(0, 146)),
    );
    page.setDefaultTimeout(6500);
    await page.goto(local.url, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const snap = async (name, fullPage = false) => {
      await page.waitForTimeout(230);
      const info = await page.evaluate(() => ({
        horizontal: document.documentElement.scrollWidth > innerWidth + 1,
        height: document.documentElement.scrollHeight,
      }));
      if (info.horizontal) errors.push("Horizontal overflow at " + name);
      await page.screenshot({
        path: path.join(out, name + ".png"),
        fullPage,
        animations: "disabled",
      });
    };
    await tests({ b, page, snap, out, url: local.url });
    if (errors.length) throw new Error(JSON.stringify(errors));
    console.log("Browser QA PASS", slug);
  } finally {
    await b?.close();
    local.server?.close();
  }
}
export { root };
