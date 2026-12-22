#!/usr/bin/env node
// Measures markdown-it, remark and Sätteri, alone and with the Mirrordown presets, writes the results to `docs/src/data/benchmarks.json` and the tables of the Benchmarks page from them. Run `node scripts/benchmark.mjs --help`.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync
} from "node:fs";
import { cpus, platform, arch, totalmem, version, release } from "node:os";
import { join } from "node:path";
import {
  command,
  engines,
  guidePages,
  packageDir,
  pagePath,
  presets,
  readPackage,
  resultsPath,
  root,
  writeBlocks
} from "./benchmark/page.mjs";

const HELP = `Benchmark the three engines and regenerate the Benchmarks page.

Usage:
  node scripts/benchmark.mjs            Measure (three rounds, about twenty minutes), write the results and the page.
  node scripts/benchmark.mjs --quick    One round with short time budgets, to try a change. Writes both too;
                                        do not commit its numbers.
  node scripts/benchmark.mjs --tables   Measure nothing: regenerate the page's tables from the committed results.

Results: docs/src/data/benchmarks.json. Page: docs/public/guide/introduction/benchmarks.md.
The packages must be built first: vp run --filter "./packages/**" build.
The numbers come from one machine: replace the whole file in one run, never edit it or merge two.`;

const args = process.argv.slice(2);
if (args.includes(`--help`) || args.includes(`-h`)) {
  console.log(HELP);
  process.exit(0);
}
const unknown = args.filter((arg) => ![`--quick`, `--tables`].includes(arg));
if (unknown.length > 0) {
  console.error(`Unknown option ${unknown.join(`, `)}.\n\n${HELP}`);
  process.exit(2);
}
const quick = args.includes(`--quick`);

const writePage = (results) => {
  writeFileSync(
    pagePath,
    writeBlocks(readFileSync(pagePath, `utf8`), results),
    `utf8`
  );
  console.log(`Wrote ${pagePath}`);
};

if (args.includes(`--tables`)) {
  writePage(JSON.parse(readFileSync(resultsPath, `utf8`)));
  process.exit(0);
}

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

// ── The packages measured ───────────────────────────────────────────────

// Every @mirrordown package a preset pulls in, from the workspace's package.json files.
const workspace = new Map(
  readdirSync(join(root, `packages`))
    .map((name) => join(root, `packages`, name))
    .filter((dir) => existsSync(join(dir, `package.json`)))
    .map((dir) => [readPackage(dir).name, dir])
);
const mirrordown = {};
const addWorkspace = (name) => {
  if (Object.hasOwn(mirrordown, name)) return;
  const dir = workspace.get(name);
  const pkg = readPackage(dir);
  mirrordown[name] = pkg.version;
  for (const dep of Object.keys(pkg.dependencies ?? {})) {
    if (workspace.has(dep)) addWorkspace(dep);
  }
};
for (const preset of Object.values(presets)) addWorkspace(preset);

// A stale build would be measured without a word: each package's dist must be newer than every file of its source.
const newest = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce((latest, entry) => {
    const path = join(dir, entry.name);
    return Math.max(
      latest,
      entry.isDirectory() ? newest(path) : statSync(path).mtimeMs
    );
  }, 0);
const stale = Object.keys(mirrordown).filter((name) => {
  const dir = workspace.get(name);
  const dist = join(dir, `dist`, `index.mjs`);
  return !existsSync(dist) || statSync(dist).mtimeMs < newest(join(dir, `src`));
});
if (stale.length > 0) {
  fail(
    `Not built, or built before their source last changed: ${stale.join(`, `)}.\nRun: vp run --filter "./packages/**" build`
  );
}

const versions = Object.fromEntries(
  engines.map(({ id, packages }) => [
    id,
    Object.fromEntries(
      packages.map((name) => {
        const dir = packageDir(name);
        if (!dir) fail(`${name} is not installed. Run: vp install`);
        return [name, readPackage(dir).version];
      })
    )
  ])
);

// What installing the engine puts on disk: its packages and everything they depend on, each counted once. Optional dependencies count where installed, which is how a platform's native binary arrives.
const footprint = (names) => {
  const seen = new Set();
  const native = [];
  let bytes = 0;
  const size = (dir, pkg) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.name === `node_modules` || entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        size(path, pkg);
      } else {
        const file = lstatSync(path).size;
        bytes += file;
        if (/\.(?:node|wasm)$/.test(entry.name)) {
          native.push({ package: pkg, file: entry.name, bytes: file });
        }
      }
    }
  };
  const visit = (name, from, optional) => {
    const found = packageDir(name, from);
    if (!found) {
      if (optional) return;
      fail(`${name} is not installed. Run: vp install`);
    }
    const dir = realpathSync(found);
    if (seen.has(dir)) return;
    seen.add(dir);
    const pkg = readPackage(dir);
    size(dir, pkg.name);
    for (const dep of Object.keys(pkg.dependencies ?? {})) {
      visit(dep, dir, false);
    }
    for (const dep of Object.keys(pkg.optionalDependencies ?? {})) {
      visit(dep, dir, true);
    }
  };
  for (const name of names) visit(name, root, false);
  return { packages: seen.size, bytes, native };
};
const install = Object.fromEntries(
  engines.map(({ id, packages }) => [id, footprint(packages)])
);

// ── Timing ──────────────────────────────────────────────────────────────

const rounds = quick ? 1 : 3;
const worker = join(root, `scripts`, `benchmark`, `worker.mjs`);
const started = Date.now();
// Every timed pass, by case and engine, and the passes of each round apart.
const passes = {};
const actsAlone = {};
for (let round = 0; round < rounds; round++) {
  // Engines take turns, in the opposite order every other round, so none always runs on a machine the others have just warmed.
  const order = round % 2 ? engines.toReversed() : engines;
  for (const { id } of order) {
    let output;
    try {
      output = execFileSync(
        process.execPath,
        [worker, id, ...(quick ? [`--quick`] : [])],
        { cwd: root, maxBuffer: 1 << 26, stdio: [`ignore`, `pipe`, `inherit`] }
      );
    } catch {
      fail(`The ${id} run failed.`);
    }
    const run = JSON.parse(String(output));
    for (const [name, times] of Object.entries(run.cases)) {
      ((passes[name] ??= {})[id] ??= [])[round] = times;
    }
    actsAlone[id] = run.actsAlone;
    console.error(
      `round ${round + 1}/${rounds}: ${id} done (${Math.round((Date.now() - started) / 1000)}s)`
    );
  }
}

const median = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
};
const round4 = (value) => Number(value.toPrecision(4));
// The median and best of every pass of every round, and how far the rounds' own medians are apart, as a share of the median.
const stat = (byRound) => {
  const all = byRound.flat();
  const each = byRound.map(median);
  const middle = median(all);
  return {
    median: round4(middle),
    best: round4(Math.min(...all)),
    passes: all.length,
    spread: round4((Math.max(...each) - Math.min(...each)) / middle)
  };
};
const cells = (name) =>
  Object.fromEntries(
    Object.entries(passes[name]).map(([id, byRound]) => [id, stat(byRound)])
  );

// What a feature adds: the middle of its pairs' differences over every round, and the range that middle lies in 19 times in 20 (the order statistics either side of it that a sign test allows, which assumes nothing about how the differences are spread). A feature whose range reaches zero was not seen to cost anything.
const quantile = (sorted, share) => {
  const at = (sorted.length - 1) * share;
  const below = Math.floor(at);
  const above = Math.ceil(at);
  return sorted[below] + (sorted[above] - sorted[below]) * (at - below);
};
const cost = (byRound) => {
  const all = byRound.flat().toSorted((a, b) => a - b);
  const reach = 0.98 * Math.sqrt(all.length);
  const at = (rank) => all[Math.min(Math.max(rank, 0), all.length - 1)];
  return {
    added: round4(quantile(all, 0.5)),
    low: round4(at(Math.floor(all.length / 2 - reach) - 1)),
    high: round4(at(Math.ceil(all.length / 2 + reach))),
    pairs: all.length
  };
};

const scaling = {};
for (const name of Object.keys(passes).filter((key) =>
  key.startsWith(`scale|`)
)) {
  const [, shape, size] = name.split(`|`);
  (scaling[shape] ??= {})[size] = cells(name);
}

const counts = Object.entries(passes)
  .filter(([name]) => !name.startsWith(`added|`))
  .flatMap(([, byEngine]) =>
    Object.values(byEngine).map((byRound) => byRound.flat().length)
  );
const pairCounts = Object.entries(passes)
  .filter(([name]) => name.startsWith(`added|`))
  .flatMap(([, byEngine]) =>
    Object.values(byEngine).map((byRound) => byRound.flat().length)
  );
const pages = guidePages();
const results = {
  date: new Date().toISOString().slice(0, 10),
  command: quick ? `${command} --quick` : command,
  quick,
  rounds,
  passes: { min: Math.min(...counts), max: Math.max(...counts) },
  pairs: { min: Math.min(...pairCounts), max: Math.max(...pairCounts) },
  minutes: round4((Date.now() - started) / 60_000),
  machine: {
    cpu: cpus()[0].model.trim(),
    cores: cpus().length,
    memoryGB: Math.round(totalmem() / 2 ** 30),
    os: `${version()} ${release()}`,
    platform: `${platform()}-${arch()}`,
    node: process.version
  },
  input: {
    pages: pages.length,
    bytes: pages.reduce((sum, page) => sum + Buffer.byteLength(page), 0)
  },
  versions,
  mirrordown,
  install,
  // The worker stops before timing if any setup returns something other than a string.
  synchronous: Object.fromEntries(engines.map(({ id }) => [id, true])),
  alone: { commonmark: cells(`commonmark`), gfm: cells(`gfm`) },
  suite: { none: cells(`none`), all: cells(`all`) },
  features: Object.fromEntries(
    Object.keys(passes)
      .filter((key) => key.startsWith(`added|`))
      .map((key) => {
        const feature = key.slice(`added|`.length);
        return [
          feature,
          Object.fromEntries(
            Object.entries(passes[key]).map(([id, byRound]) => [
              id,
              // GFM is not timed alone against a sample: it has no row in the feature list.
              feature === `gfm`
                ? cost(byRound)
                : { ...cost(byRound), actsAlone: actsAlone[id][feature] }
            ])
          )
        ];
      })
  ),
  scaling
};

writeFileSync(resultsPath, `${JSON.stringify(results, null, 2)}\n`, `utf8`);
console.log(`Wrote ${resultsPath} in ${results.minutes} minutes`);
writePage(results);
