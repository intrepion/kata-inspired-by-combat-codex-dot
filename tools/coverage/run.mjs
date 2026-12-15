import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createInstrumenter } from "istanbul-lib-instrument";
import coverage from "istanbul-lib-coverage";
import ts from "typescript";

const root = new URL("../../", import.meta.url);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "crossfire-coverage-"));
try {
  const instrumenter = createInstrumenter({
    parserPlugins: ["typescript"],
    compact: false,
    coverageGlobalScope: "globalThis",
    coverageGlobalScopeFunc: false,
  });
  const source = instrumenter.instrumentSync(fs.readFileSync(new URL("game.ts", root), "utf8"), "game.ts");
  const original = instrumenter.lastFileCoverage();
  const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;
  const script = path.join(temp, "game.js");
  const raw = path.join(temp, "raw");
  fs.mkdirSync(raw);
  fs.writeFileSync(script, compiled);
  execFileSync(process.execPath, ["--test", "tests/rules.test.cjs"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CROSSFIRE_SCRIPT: script, CROSSFIRE_COUNTS: raw },
  });
  const counts = coverage.createCoverageMap({ "game.ts": original });
  const sources = fs.readdirSync(raw);
  assert.ok(sources.length > 0, "Game tests must emit coverage");
  for (const file of sources) {
    const observations = JSON.parse(fs.readFileSync(path.join(raw, file), "utf8"));
    assert.ok(observations.length > 0);
    for (const observed of observations) {
      assert.deepEqual(Object.keys(observed), ["game.ts"]);
      for (const field of ["statementMap", "fnMap", "branchMap"]) {
        assert.deepEqual(observed["game.ts"][field], JSON.parse(JSON.stringify(original[field])));
      }
      counts.merge(observed);
    }
  }
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(counts.toJSON()), { flag: "wx" });
  for (const kind of ["lines", "branches"]) {
    const { covered, total } = counts.getCoverageSummary()[kind];
    console.log(`Authored ${kind}: ${covered}/${total} (${(100 * covered / total).toFixed(2)}%)`);
  }
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
