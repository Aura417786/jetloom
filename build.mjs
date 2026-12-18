import { build } from "esbuild";
import {
  readFile,
  readdir,
  writeFile,
  mkdir,
  copyFile,
} from "node:fs/promises";
import { zipSync } from "fflate";
await mkdir("dist", { recursive: true });
await build({
  entryPoints: ["src/main.mjs"],
  outfile: "dist/air.js",
  bundle: true,
  format: "esm",
  loader: { ".woff2": "file", ".png": "dataurl" },
  minify: true,
  legalComments: "inline",
  target: "es2022",
});
await build({
  entryPoints: ["src/recorder.mjs"],
  outfile: "dist/recorder.js",
  bundle: true,
  format: "esm",
  loader: { ".woff2": "file" },
  minify: true,
  legalComments: "inline",
  target: "es2022",
});
await copyFile("lab.html", "dist/lab.html");
await copyFile("index.html", "dist/index.html");
await writeFile(
  "dist/THIRD_PARTY.txt",
  (await readFile("THIRD_PARTY.txt", "utf8")) +
    "\n\n" +
    (await readFile("THIRD_PARTY_QR.txt", "utf8")),
);
if (!process.argv.includes("--preview")) {
  const files = [
    "LICENSE",
    "README.md",
    "AI_SHOWCASE.md",
    "THIRD_PARTY.txt",
    "THIRD_PARTY_QR.txt",
    ".gitignore",
    "index.html",
    "lab.html",
    "Jetloom.iml",
    "build.mjs",
    "serve.mjs",
    "package.json",
    "package-lock.json",
  ];
  const visit = async (dir) => {
    for (const item of await readdir(dir, { withFileTypes: true })) {
      const name = dir + "/" + item.name;
      if (item.isDirectory()) {
        await visit(name);
        continue;
      }
      if (
        item.isFile() &&
        /^[a-zA-Z0-9_. -]+\.(?:java|kt|mjs|css|json|md|png|xml|txt)$/.test(
          item.name,
        ) &&
        !["workspace.xml", "tasks.xml"].includes(item.name)
      )
        files.push(name);
    }
  };
  for (const dir of [
    "src",
    "art",
    "track",
    "audit",
    "lab",
    "test",
    "evidence",
    ".idea/codeStyles",
    ".idea/inspectionProfiles",
    ".run",
  ])
    await visit(dir);
  files.push(".idea/modules.xml", ".idea/misc.xml");
  const source = {};
  for (const f of files.sort()) source[f] = await readFile(f);
  await writeFile(
    "dist/source.zip",
    zipSync(source, { level: 7, mtime: new Date(2026, 11, 17) }),
  );
}
