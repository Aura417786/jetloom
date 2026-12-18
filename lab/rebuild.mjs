// Optional offline course and parity check. Regular players only need the static build.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const ide = process.env.IDEA_HOME;
const jdk = ide ? path.join(ide, "jbr") : process.env.JAVA_HOME;
const kotlin = ide
  ? path.join(ide, "plugins", "Kotlin", "kotlinc")
  : process.env.KOTLIN_HOME;
const save = process.argv.includes("--save");
const fileHash = (src) =>
  createHash("sha256")
    .update(fs.readFileSync(src, "utf8").replaceAll("\r\n", "\n"))
    .digest("hex");
const java = (file) => (jdk ? path.join(jdk, "bin", file) : file);
const exec = (bin, args, opt = {}) =>
  execFileSync(bin, args, { stdio: "inherit", windowsHide: true, ...opt });
const javaArgs = ["-XX:ActiveProcessorCount=3", "-Djava.awt.headless=true"];
const classes = "out/classes";
const generated = "out/course.json";
fs.mkdirSync(classes, { recursive: true });
const sources = [
  "track/src/jetloom/Flight.java",
  "track/src/jetloom/Course.java",
  "track/src/jetloom/CourseCompiler.java",
  "track/test/jetloom/VerifyTrack.java",
];
exec(java("javac"), [
  "-J-Xmx192m",
  "--release",
  "17",
  "-Xlint:all",
  "-Werror",
  "-d",
  classes,
  ...sources,
]);
exec(java("java"), [
  "-Xmx192m",
  ...javaArgs,
  "-ea",
  "-cp",
  classes,
  "jetloom.VerifyTrack",
]);
exec(java("java"), [
  "-Xmx192m",
  ...javaArgs,
  "-ea",
  "-cp",
  classes,
  "jetloom.CourseCompiler",
  generated,
]);
assert.equal(
  fileHash(generated),
  fileHash("src/course.json"),
  "Course mismatch",
);
if (!kotlin) {
  console.log(
    "Course verified. Set IDEA_HOME or KOTLIN_HOME for the optional second reader.",
  );
  process.exit(0);
}
const jar = path.join(kotlin, "lib", "kotlin-compiler.jar");
assert.ok(fs.existsSync(jar), "Kotlin JVM compiler is missing");
const prefix = [
  "-Xmx490m",
  ...javaArgs,
  "-Dkotlin.home=" + kotlin,
  "-cp",
  path.join(kotlin, "lib", "*"),
  "org.jetbrains.kotlin.cli.jvm.K2JVMCompiler",
];
exec(java("java"), [...prefix, "-version"]);
exec(java("java"), [
  ...prefix,
  "-jvm-target",
  "17",
  "-classpath",
  classes,
  "audit/FlightAudit.kt",
  "-include-runtime",
  "-d",
  "out/review.jar",
]);
exec(process.execPath, ["lab/parity.mjs", ...(save ? ["--save"] : [])], {
  env: { ...process.env, ...(jdk ? { JAVA_HOME: jdk } : {}) },
});
const sample = JSON.parse(fs.readFileSync("evidence/duel.json", "utf8"))
  .pilots[1].code;
const result = execFileSync(
  java("java"),
  [
    "-Xmx128m",
    ...javaArgs,
    "-cp",
    ["out/review.jar", classes].join(path.delimiter),
    "jetloom.FlightAudit",
    "--batch",
  ],
  { input: sample + "\n", encoding: "utf8", windowsHide: true },
).trim();
assert.equal(
  result,
  "4410 27 4 8 97 225d0014ee68bdb6f52fcdff51965f2da3842ebd6375d845c64e0f6801c08a4d",
);
const provenance = {
  use: ide ? "IDEA_HOME" : "KOTLIN_HOME",
  courseSHA256: fileHash("src/course.json"),
  kotlinReader: fileHash("audit/FlightAudit.kt"),
  readerResult: result,
  java: Object.fromEntries(sources.map((p) => [p, fileHash(p)])),
};
if (ide) {
  const { name, version, buildNumber } = JSON.parse(
    fs.readFileSync(path.join(ide, "product-info.json"), "utf8"),
  );
  provenance.ide = { name, version, buildNumber };
}
provenance.javac = execFileSync(java("javac"), ["-version"], {
  encoding: "utf8",
  windowsHide: true,
}).trim();
provenance.kotlinJarSHA256 = createHash("sha256")
  .update(fs.readFileSync(jar))
  .digest("hex");
if (save)
  fs.writeFileSync(
    "evidence/compiler.json",
    JSON.stringify(provenance, null, 2) + "\n",
  );
console.log("Audited Orange", result);
