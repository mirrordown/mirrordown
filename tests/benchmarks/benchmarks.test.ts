import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { features } from "../presets/features.js";
import {
  engines,
  inPreset,
  installedVersion,
  pagePath,
  readBlocks,
  renderBlocks,
  resultsPath
} from "../../scripts/benchmark/page.mjs";

interface Cell {
  median: number;
}
// What a feature adds: the middle of the differences between pairs of passes, with and without it, and the low end of the range that middle lies in.
interface Added {
  added: number;
  low: number;
}
interface Results {
  versions: Record<string, Record<string, string>>;
  features: Record<string, Record<string, Added | undefined>>;
  alone: Record<string, Record<string, Cell>>;
  suite: Record<string, Record<string, Cell>>;
  scaling: Record<string, Record<string, Record<string, Cell>>>;
  install: Record<
    string,
    { bytes: number; packages: number; native: unknown[] }
  >;
}

const results = JSON.parse(readFileSync(resultsPath, `utf8`)) as Results;
const median = (cells: Record<string, Cell>, id: string): number =>
  cells[id]?.median ?? Number.NaN;
// Fastest first, among the engines the row has.
const order = (cells: Record<string, Cell>): string[] =>
  engines
    .map(({ id }) => id)
    .filter((id) => cells[id] !== undefined)
    .toSorted((a, b) => median(cells, a) - median(cells, b));
const majorMinor = (version: string | undefined): string | undefined =>
  version?.split(`.`).slice(0, 2).join(`.`);

// The Benchmarks page exists so someone choosing an engine can trust it. Each test here catches a way it goes out of date without anyone noticing; each names the command that brings it back.
describe("the Benchmarks page", () => {
  // A page that leaves out the newest plugin set tells the reader nothing about what it costs, and one that lists a removed set reports a cost nobody pays.
  it("has a row for each feature in each preset that has it, and no other: run `node scripts/benchmark.mjs`", () => {
    // GFM is an option of all three presets and not one of the features the presets' tests list, because each engine brings its own.
    const expected = [
      ...engines.map(({ id }) => `gfm on ${id}`),
      ...features.flatMap((feature) =>
        engines
          .filter(({ id }) => inPreset(feature, id))
          .map(({ id }) => `${feature.key} on ${id}`)
      )
    ];
    const recorded = Object.entries(results.features).flatMap(([key, cells]) =>
      Object.entries(cells)
        .filter(([, cell]) => cell !== undefined)
        .map(([id]) => `${key} on ${id}`)
    );
    expect({
      missing: expected.filter((row) => !recorded.includes(row)),
      extra: recorded.filter((row) => !expected.includes(row))
    }).toEqual({ missing: [], extra: [] });
  });

  // Timings of one release presented as another's mislead the reader the page is for; a patch release is not expected to move them, a minor or major one may.
  it("records the major and minor version of every engine package installed: run `node scripts/benchmark.mjs`", () => {
    const installed = engines.flatMap(({ packages }) =>
      packages.map((name) => `${name} ${majorMinor(installedVersion(name))}`)
    );
    const recorded = engines.flatMap(({ id, packages }) =>
      packages.map(
        (name) => `${name} ${majorMinor(results.versions[id]?.[name])}`
      )
    );
    expect(recorded).toEqual(installed);
  });

  // The tables are generated: one edited by hand, or left behind when the results changed, shows numbers the results file does not hold.
  it("shows the tables the committed results make: run `node scripts/benchmark.mjs --tables`", () => {
    expect(readBlocks(readFileSync(pagePath, `utf8`))).toEqual(
      renderBlocks(results)
    );
  });

  // "Which engine should I pick?" is written by hand and compares the engines in words. A new run that reverses one of those comparisons leaves the advice wrong while every table is right, so each comparison it makes is checked here against the results.
  it("still bears out each comparison its prose makes: rewrite 'Which engine should I pick?' to match the results", () => {
    // Fastest alone: Sätteri. Fastest with the whole suite: markdown-it, then Sätteri.
    expect(order(results.alone.commonmark)[0]).toBe(`satteri`);
    expect(order(results.alone.gfm)[0]).toBe(`satteri`);
    expect(order(results.suite.all)).toEqual([
      `markdown-it`,
      `satteri`,
      `remark`
    ]);
    // remark is the slowest alone, with the suite, and on every shape of the scaling table. (Not in every row of the features table: a feature may cost another engine more.)
    const rows = [
      ...Object.values(results.alone),
      ...Object.values(results.suite),
      ...Object.values(results.scaling).flatMap((bySize) =>
        Object.values(bySize)
      )
    ];
    expect(rows.filter((cells) => order(cells).at(-1) !== `remark`)).toEqual(
      []
    );
    // The preset multiplies Sätteri's time far more than the others'.
    const cost = (id: string): number =>
      median(results.suite.all, id) / median(results.alone.gfm, id);
    expect(cost(`satteri`)).toBeGreaterThan(
      10 * Math.max(cost(`markdown-it`), cost(`remark`))
    );
    // On Sätteri most features add more than the whole parse takes alone, and the four its parser handles itself are among the cheaper half.
    const added = Object.entries(results.features).flatMap(([key, cells]) =>
      cells.satteri && key !== `gfm`
        ? [{ key, added: cells.satteri.low > 0 ? cells.satteri.added : 0 }]
        : []
    );
    expect(
      added.filter((cell) => cell.added > median(results.alone.gfm, `satteri`))
        .length
    ).toBeGreaterThan(added.length / 2);
    const cheaperHalf = added
      .toSorted((a, b) => a.added - b.added)
      .slice(0, Math.ceil(added.length / 2))
      .map(({ key }) => key);
    expect(cheaperHalf).toEqual(
      expect.arrayContaining([`sub`, `sup`, `definitionList`, `attrs`])
    );
    // On markdown-it most features cost too little for the run to tell from nothing.
    const mdit = Object.values(results.features).flatMap((cells) =>
      cells[`markdown-it`] ? [cells[`markdown-it`]] : []
    );
    expect(mdit.filter((cell) => cell.low <= 0).length).toBeGreaterThan(
      mdit.length / 2
    );
    // On table rows and emphasis runs, four times the input makes remark's time grow far more than the input did (twice as much is the line drawn here), and more than either other engine's.
    for (const shape of [`Table rows`, `Emphasis runs in one paragraph`]) {
      const bySize = results.scaling[shape];
      const [small, large] = Object.keys(bySize);
      const growth = (id: string): number =>
        median(bySize[large], id) / median(bySize[small], id);
      expect(growth(`remark`)).toBeGreaterThan(
        (2 * Number(large)) / Number(small)
      );
      expect(growth(`remark`)).toBeGreaterThan(
        Math.max(growth(`markdown-it`), growth(`satteri`))
      );
    }
    // markdown-it installs few packages and no native code; remark installs the most packages and is pure JavaScript; Sätteri has a native binary, and is the largest install.
    const install = results.install;
    expect(install[`markdown-it`].packages).toBeLessThan(
      install.remark.packages / 5
    );
    expect(
      engines
        .map(({ id }) => id)
        .toSorted((a, b) => install[b].bytes - install[a].bytes)[0]
    ).toBe(`satteri`);
    expect(
      engines
        .map(({ id }) => id)
        .toSorted((a, b) => install[b].packages - install[a].packages)[0]
    ).toBe(`remark`);
    expect(
      Object.fromEntries(
        Object.entries(install).map(([id, { native }]) => [
          id,
          native.length > 0
        ])
      )
    ).toEqual({ "markdown-it": false, remark: false, satteri: true });
  });
});
