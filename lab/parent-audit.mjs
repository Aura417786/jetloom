// Run from the repository root. No packages, IDE state or network required.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const sdk = process.env.JAVA_HOME ||
  (process.env.IDEA_HOME ? path.join(process.env.IDEA_HOME, "jbr") : "");
function run(tool, args) {
  const program = sdk ? path.join(sdk, "bin", tool) : tool;
  return execFileSync(program, args, {
    encoding: "utf8", windowsHide: true, timeout: 45000,
  }).trim();
}
const files = ["Course", "CourseCompiler", "Flight"].map((n) => n + ".java");
const read = (name) => readFileSync(path.join("track", "src", "jetloom", name), "utf8")
  .replaceAll("\r\n", "\n");
const fingerprints = () => Object.fromEntries(files.map((name) =>
  [name, createHash("sha256").update(read(name), "utf8").digest("hex")]));
const before = fingerprints();
const marker = /\bMAX = 9\b/g;
assert.equal(read("Flight.java").match(marker)?.length, 1, "Check the release constants");
const source = `package jetloom;
import java.util.List;

public final class ParentAudit {
    private ParentAudit() {}
    public static void main(String[] args) {
        long positions = (long) Flight.FLOOR - Flight.CEILING + 1;
        int size = Math.toIntExact(positions * (2 * Flight.MAX + 1) * 2);
        int failures = 0;
        for (int i = 0; i < size; ++i) {
            Flight.State state = CourseCompiler.decode(i);
            if (CourseCompiler.encode(state, i & 1) != i) throw new AssertionError(i);
            if ((short) i != i) ++failures;
        }
        boolean stopped = false;
        try {
            new CourseCompiler(List.of());
        } catch (IllegalStateException ex) {
            if (!"Too many states".equals(ex.getMessage())) throw ex;
            stopped = true;
        }
        if ((failures != 0) != stopped) throw new AssertionError("Parent index mismatch");
        System.out.printf("%d %d %d %s%n", Flight.MAX, size, failures, stopped);
    }
}
`;
const tmp = realpathSync(tmpdir());
const work = mkdtempSync(path.join(tmp, "jetloom-indices-"));
const results = [];
try {
  for (const max of [8, 9, 10]) {
    const dir = path.join(work, String(max));
    mkdirSync(dir);
    for (const name of files) {
      const text = name === "Flight.java" && max !== 9
        ? read(name).replace(marker, "MAX = " + max) : read(name);
      writeFileSync(path.join(dir, name), text, { flag: "wx" });
    }
    writeFileSync(path.join(dir, "ParentAudit.java"), source, { flag: "wx" });
    run("javac", ["--release", "17", "-encoding", "UTF-8", "-proc:none",
      "-Xlint:all", "-Werror", "-d", dir,
      ...[...files, "ParentAudit.java"].map((p) => path.join(dir, p))]);
    const cols = run("java", ["-ea", "-cp", dir, "jetloom.ParentAudit"]).split(/\s+/);
    assert.equal(cols.length, 4);
    const states = 801 * (2 * max + 1) * 2;
    const lossy = Math.max(0, states - 32768);
    assert.deepEqual(cols, [max, states, lossy, max === 10].map(String));
    results.push({ max, original: max === 9, states, lossy, rejected: cols[3] === "true" });
  }
  assert.deepEqual(fingerprints(), before);
  console.log(JSON.stringify({
    scope: "Exhaustive parent-key test. Temporary variants change one speed constant.",
    sourceSha256LF: before,
    results,
  }, null, 2));
} finally {
  assert.equal(path.dirname(work), tmp);
  assert.equal(realpathSync(work), work);
  assert.match(path.basename(work), /^jetloom-indices-[A-Za-z0-9_-]+$/);
  rmSync(work, { recursive: true });
}
