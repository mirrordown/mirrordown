import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { remarkMark } from "../../packages/remd-mark/src";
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

const cmProcessor = unified()
  .use(remarkParse)
  .use(remarkMark)
  .use(remarkRehype)
  .use(rehypeStringify);

const gfmProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMark)
  .use(remarkRehype)
  .use(rehypeStringify);

describe("mark/remd", () => {
  it.each(cmCases)("mark (remark): $name", ({ input, expected }) => {
    expect(normalizeHtml(String(cmProcessor.processSync(input)))).toBe(
      expected
    );
  });

  it.each(gfmCases)("mark (remark) gfm: $name", ({ input, expected }) => {
    expect(normalizeHtml(String(gfmProcessor.processSync(input)))).toBe(
      expected
    );
  });

  it("needs the file to honour an escape: a bare tree has no source to tell `\\==` from `==`", () => {
    // The parser resolves escapes, so the plugin recovers them from the source in the VFile. `runSync(tree)` without a file is a documented limit, pinned here so a change to it is deliberate.
    const input = String.raw`\==a== ==b==`;
    expect(String(cmProcessor.processSync(input))).toBe(
      "<p>==a== <mark>b</mark></p>"
    );
    const tree = unified().use(remarkParse).parse(input);
    const [paragraph] = unified().use(remarkMark).runSync(tree).children;
    expect(paragraph?.type === "paragraph" && paragraph.children[0]?.type).toBe(
      "mark"
    );
  });
});

// GFM reads a bare URL greedily, so a span's closing run written right after a URL would be the URL's and the span would never close. A run that closes a span opened before the URL ends the URL instead, no span opens inside a URL's text, and text the span cuts is read for URLs again, so an author gets the same span and the same link in the three engines.
const urlCases = parseFixture(
  read("fixtures/mark-urls.md"),
  read("expected/mark-urls.html")
);

describe("mark/remd beside a bare URL", () => {
  it.each(urlCases)("$name", ({ input, expected }) => {
    expect(normalizeHtml(String(gfmProcessor.processSync(input)))).toBe(
      expected
    );
  });

  // The plugin asks the processor whether remark-gfm reads bare URLs when the tree is transformed, not when it is attached, so the two may be listed in either order.
  it("works listed before remark-gfm", () => {
    const first = unified()
      .use(remarkParse)
      .use(remarkMark)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeStringify);
    const input = "==see www.a.com==";
    expect(String(first.processSync(input))).toBe(
      String(gfmProcessor.processSync(input))
    );
  });
});
