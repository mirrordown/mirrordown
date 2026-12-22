import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { gfm } from "../../packages/mdit-gfm/src";
import { kbd } from "../../packages/mdit-kbd/src";
import { normalizeHtml, parseFixture } from "../utils/index.js";

const dir = import.meta.dirname;
const read = (path: string) => readFileSync(join(dir, path), "utf8");

const cmCases = parseFixture(
  read("fixtures/kbd-commonmark.md"),
  read("expected/kbd-commonmark.html")
);

const gfmCases = parseFixture(
  read("fixtures/kbd-gfm.md"),
  read("expected/kbd-gfm.html")
);

const md = new MarkdownIt().use(kbd);

describe("kbd/mdit", () => {
  it.each(cmCases)("kbd (markdown-it): $name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });

  it.each(gfmCases)("kbd (markdown-it) gfm: $name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });
});

// GFM reads a bare URL greedily, and a key written before a URL in brackets, `[[k]](www.a.com)`, reads as a link the kbd plugin takes apart. The text it takes out is read for URLs again, as markdown-it reads it, and no key opens inside a URL's text, so an author gets the same keys and the same links in the three engines.
const urlCases = parseFixture(
  read("fixtures/kbd-urls.md"),
  read("expected/kbd-urls.html")
);

const withUrls = new MarkdownIt().use(gfm).use(kbd);

describe("kbd/mdit beside a bare URL", () => {
  it.each(urlCases)("$name", ({ input, expected }) => {
    expect(normalizeHtml(withUrls.render(input))).toBe(expected);
  });
});
