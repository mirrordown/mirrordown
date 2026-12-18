import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { blockIds } from "../../packages/mdit-block-ids/src";
import { gfm } from "../../packages/mdit-gfm/src";
import { taskLists } from "../../packages/mdit-task-lists/src";
import { normalizeHtml, parseFixture } from "../utils/index.js";

const dir = import.meta.dirname;
const read = (path: string) => readFileSync(join(dir, path), "utf8");

const cmCases = parseFixture(
  read("fixtures/block-ids-commonmark.md"),
  read("expected/block-ids-commonmark.html")
);
const gfmCases = parseFixture(
  read("fixtures/block-ids-gfm.md"),
  read("expected/block-ids-gfm.html")
);

const extensionCases = parseFixture(
  read("fixtures/block-ids-extensions-gfm.md"),
  read("expected/block-ids-extensions-gfm.html")
);

const md = new MarkdownIt().use(blockIds);
const mdGfm = new MarkdownIt().use(gfm).use(taskLists).use(blockIds);

describe("block-ids/mdit", () => {
  it.each(cmCases)("block-ids (markdown-it): $name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });

  it.each(gfmCases)(
    "block-ids (markdown-it) gfm: $name",
    ({ input, expected }) => {
      expect(normalizeHtml(md.render(input))).toBe(expected);
    }
  );

  // Footnotes, bare URLs and strikethrough come from mdit-gfm, task lists from mdit-task-lists.
  it.each(extensionCases)(
    "block-ids (markdown-it) gfm extensions: $name",
    ({ input, expected }) => {
      expect(normalizeHtml(mdGfm.render(input))).toBe(expected);
    }
  );

  // remark and Sätteri skip a footnote's definition when a marker in its own paragraph looks for the block before it, and name the paragraph before the definition. mdit-block-ids still reads the definition's tokens as that block, and the id is lost with them. Pinned so that the fix is noticed.
  // markdown-it renders an indented code block's attributes on its `<pre>`, and a fence's language class after them; the plugin's renderer wrappers keep both where remark and Sätteri put them. A highlighter that writes its own `<pre>` replaces the renderer's output, and the id with it.
  it("puts a code block's id on its <code>, after a fence's language class", () => {
    expect(normalizeHtml(md.render("para\n\n    code\n\n^a"))).toBe(
      '<p>para</p><pre><code id="^a">code\n</code></pre>'
    );
    expect(normalizeHtml(md.render("```js\ncode\n```\n\n^b"))).toBe(
      '<pre><code class="language-js" id="^b">code\n</code></pre>'
    );
  });

  // With `linkify`, a bare URL becomes a link before the plugin reads the text after it, as GFM's autolink literals do in remark and Sätteri (the shared `block-ids-extensions-gfm` case).
  it("reads a marker after a link linkify made", () => {
    const linkify = new MarkdownIt({ linkify: true }).use(blockIds);
    expect(normalizeHtml(linkify.render("See https://example.com ^url"))).toBe(
      '<p id="^url">See <a href="https://example.com">https://example.com</a></p>'
    );
    expect(normalizeHtml(linkify.render("See https://example.com/^url"))).toBe(
      '<p>See <a href="https://example.com/%5Eurl">https://example.com/^url</a></p>'
    );
  });

  // Typographer replacements run after the plugin, so an identifier written with `--` is read before it becomes a dash.
  it("reads a marker before the typographer rewrites it", () => {
    const typographer = new MarkdownIt({ typographer: true }).use(blockIds);
    expect(normalizeHtml(typographer.render("text ^a--b"))).toBe(
      '<p id="^a--b">text</p>'
    );
  });
});
