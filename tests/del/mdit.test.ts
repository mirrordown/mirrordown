import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { gfm } from "../../packages/mdit-gfm/src";
import { del } from "../../packages/mdit-del/src";
import { normalizeHtml, parseFixture } from "../utils/index.js";

const dir = import.meta.dirname;
const read = (path: string) => readFileSync(join(dir, path), "utf8");

const cmCases = parseFixture(
  read("fixtures/del-commonmark.md"),
  read("expected/del-commonmark.html")
);

const gfmCases = parseFixture(
  read("fixtures/del-gfm.md"),
  read("expected/del-gfm.html")
);

// tables and ~~strikethrough~~ are built-in to markdown-it's default preset
const md = new MarkdownIt().use(del);

describe("del/mdit", () => {
  it.each(cmCases)("del (markdown-it): $name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });

  it.each(gfmCases)("del (markdown-it) gfm: $name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });
});

// GFM reads a bare URL greedily, so a span's closing run written right after a URL would be the URL's and the span would never close. A run that closes a span opened before the URL ends the URL instead, no span opens inside a URL's text, and text the span cuts is read for URLs again, so an author gets the same span and the same link in the three engines.
const urlCases = parseFixture(
  read("fixtures/del-urls.md"),
  read("expected/del-urls.html")
);

const withUrls = new MarkdownIt().use(gfm).use(del);

describe("del/mdit beside a bare URL", () => {
  it.each(urlCases)("$name", ({ input, expected }) => {
    expect(normalizeHtml(withUrls.render(input))).toBe(expected);
  });
});
