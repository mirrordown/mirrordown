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
});
