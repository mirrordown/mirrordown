import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { gfm } from "../../packages/mdit-gfm/src";
import { ins } from "../../packages/mdit-ins/src";
import { normalizeHtml, parseFixture } from "../utils/index.js";

const dir = import.meta.dirname;
const read = (path: string) => readFileSync(join(dir, path), "utf8");

const cmCases = parseFixture(
  read("fixtures/ins-commonmark.md"),
  read("expected/ins-commonmark.html")
);

const gfmCases = parseFixture(
  read("fixtures/ins-gfm.md"),
  read("expected/ins-gfm.html")
);

const md = new MarkdownIt().use(ins);

describe("ins/mdit", () => {
  it.each(cmCases)("ins (markdown-it): $name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });

  it.each(gfmCases)("ins (markdown-it) gfm: $name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });
});

// GFM reads a bare URL greedily, so a span's closing run written right after a URL would be the URL's and the span would never close. A run that closes a span opened before the URL ends the URL instead, no span opens inside a URL's text, and text the span cuts is read for URLs again, so an author gets the same span and the same link in the three engines.
const urlCases = parseFixture(
  read("fixtures/ins-urls.md"),
  read("expected/ins-urls.html")
);

const withUrls = new MarkdownIt().use(gfm).use(ins);

describe("ins/mdit beside a bare URL", () => {
  it.each(urlCases)("$name", ({ input, expected }) => {
    expect(normalizeHtml(withUrls.render(input))).toBe(expected);
  });
});
