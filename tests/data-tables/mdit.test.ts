import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { withLineEndings } from "../cjk-breaks/line-endings.js";
import { parseFixture } from "../utils/index.js";
import { markdownIt } from "./engines.js";

const dir = import.meta.dirname;
const read = (path: string) => readFileSync(join(dir, path), "utf8");

// The shared fixture, with LF, CRLF and lone CR line endings: tables are read line by line, and a cell's text must not keep a stray CR.
const cases = withLineEndings(
  parseFixture(
    read("fixtures/data-tables.md"),
    read("expected/data-tables.html")
  )
);

const render = markdownIt();

describe("data-tables/mdit", () => {
  it.each(cases)("data-tables (markdown-it): $name", ({ input, expected }) => {
    expect(render(input)).toBe(expected);
  });

  // Whatever a table's arrows ask for, its legend holds one ramp: a reader has one scale to learn for each table. The other two engines write the same bytes, so one engine answers for all.
  it.each(cases)("one ramp at most: $name", ({ input }) => {
    for (const legend of render(input)
      .split(`class="markdown-data-table-legend"`)
      .slice(1)) {
      expect(legend.split(`class="markdown-data-ramp"`).length - 1).toBe(1);
    }
  });
});
