import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { markdownToHtml } from "satteri";
import { satteriMark } from "../../packages/sat-mark/src";
import { normalizeHtml, parseFixture } from "../utils/index.js";

const dir = import.meta.dirname;
const read = (path: string) => readFileSync(join(dir, path), "utf8");

const cmCases = parseFixture(
  read("fixtures/mark-commonmark.md"),
  read("expected/mark-commonmark.html")
);

const gfmCases = parseFixture(
  read("fixtures/mark-gfm.md"),
  read("expected/mark-gfm.html")
);

const render = (input: string, gfm: boolean): string =>
  normalizeHtml(
    markdownToHtml(input, {
      features: { gfm, frontmatter: false, smartPunctuation: false },
      mdastPlugins: [satteriMark()]
    }).html
  );

describe("mark/sat", () => {
  it.each(cmCases)("mark (sätteri): $name", ({ input, expected }) => {
    expect(render(input, false)).toBe(expected);
  });

  it.each(gfmCases)("mark (sätteri) gfm: $name", ({ input, expected }) => {
    expect(render(input, true)).toBe(expected);
  });
});

// GFM reads a bare URL greedily, so a span's closing run written right after a URL would be the URL's and the span would never close. A run that closes a span opened before the URL ends the URL instead, no span opens inside a URL's text, and text the span cuts is read for URLs again, so an author gets the same span and the same link in the three engines.
const urlCases = parseFixture(
  read("fixtures/mark-urls.md"),
  read("expected/mark-urls.html")
);

describe("mark/sat beside a bare URL", () => {
  it.each(urlCases)("$name", ({ input, expected }) => {
    expect(render(input, true)).toBe(expected);
  });
});
