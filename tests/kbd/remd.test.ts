import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { remarkKbd } from "../../packages/remd-kbd/src";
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

const cmProcessor = unified()
  .use(remarkParse)
  .use(remarkKbd)
  .use(remarkRehype)
  .use(rehypeStringify);

const gfmProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkKbd)
  .use(remarkRehype)
  .use(rehypeStringify);

describe("kbd/remd", () => {
  it.each(cmCases)("kbd (remark): $name", ({ input, expected }) => {
    expect(normalizeHtml(String(cmProcessor.processSync(input)))).toBe(
      expected
    );
  });

  it.each(gfmCases)("kbd (remark) gfm: $name", ({ input, expected }) => {
    expect(normalizeHtml(String(gfmProcessor.processSync(input)))).toBe(
      expected
    );
  });
});

// GFM reads a bare URL greedily, and a key written before a URL in brackets, `[[k]](www.a.com)`, reads as a link the kbd plugin takes apart. The text it takes out is read for URLs again, as markdown-it reads it, and no key opens inside a URL's text, so an author gets the same keys and the same links in the three engines.
const urlCases = parseFixture(
  read("fixtures/kbd-urls.md"),
  read("expected/kbd-urls.html")
);

describe("kbd/remd beside a bare URL", () => {
  it.each(urlCases)("$name", ({ input, expected }) => {
    expect(normalizeHtml(String(gfmProcessor.processSync(input)))).toBe(
      expected
    );
  });

  // The plugin asks the processor whether remark-gfm reads bare URLs when the tree is transformed, not when it is attached, so the two may be listed in either order.
  it("works listed before remark-gfm", () => {
    const first = unified()
      .use(remarkParse)
      .use(remarkKbd)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeStringify);
    const input = "[[k]](www.a.com)";
    expect(String(first.processSync(input))).toBe(
      String(gfmProcessor.processSync(input))
    );
  });
});
