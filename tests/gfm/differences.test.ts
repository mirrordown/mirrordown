import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { gfm } from "../../packages/mdit-gfm/src";
import { normalizeHtml } from "../utils/index.js";

// Where remark-gfm and Sätteri render the same input differently, markdown-it follows one of them. Each case pins all three engines, so a release of either reference that changes its side shows here.

const engines = (html: boolean) => {
  const md = new MarkdownIt({ html }).use(gfm);
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm, { singleTilde: false })
    .use(remarkRehype, { allowDangerousHtml: html })
    .use(rehypeStringify, { allowDangerousHtml: html });
  return {
    markdownIt: (input: string) => normalizeHtml(md.render(input)),
    remark: (input: string) =>
      normalizeHtml(String(processor.processSync(input))),
    satteri: (input: string) =>
      normalizeHtml(markdownToHtml(input, { features: { gfm: true } }).html)
  };
};
const { markdownIt, remark, satteri } = engines(false);

const ref = `<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup>`;
const footer = `<section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label">Footnotes</h2><ol><li id="user-content-fn-1"><p>n <a href="#user-content-fnref-1" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p></li></ol></section>`;

describe("gfm: where remark and Sätteri differ", () => {
  // A footnote reference in a link's text: remark makes a link that holds a link, which HTML cannot nest (a browser closes the first at the second). Sätteri reads no link, and neither does markdown-it, whose link rule gives up on a label holding a token that starts with `[`.
  describe("a footnote reference in a link's text", () => {
    const input = "[l[^1]](u)\n\n[^1]: n";
    it("is no link in markdown-it, as in Sätteri", () => {
      expect(markdownIt(input)).toBe(`<p>[l${ref}](u)</p>${footer}`);
      expect(satteri(input)).toBe(markdownIt(input));
    });
    it("is a link holding the reference in remark", () => {
      expect(remark(input)).toBe(`<p><a href="u">l${ref}</a></p>${footer}`);
    });
  });

  // A label with a space is no footnote label, so `[^x y]: s` is a link reference definition, as CommonMark reads it, and `[^x y]` a link to it. markdown-it reads it so with its own rules, as remark does, and as Sätteri does from 0.12 (it dropped the definition and left the reference as text before).
  describe("a bracketed caret label with a space", () => {
    const input = "a[^x y]\n\n[^x y]: s";
    it("is a link reference in all three", () => {
      expect(markdownIt(input)).toBe(`<p>a<a href="s">^x y</a></p>`);
      expect(remark(input)).toBe(markdownIt(input));
      expect(satteri(input)).toBe(markdownIt(input));
    });
  });

  // Sätteri's `gfm` feature reads a single tilde as strikethrough, as remark-gfm does by default. The presets turn single tildes off for subscript, so markdown-it reads them as remark-gfm with `singleTilde: false` does: as text, for mdit-sub to read.
  describe("a single tilde", () => {
    const input = "~a~";
    it("is text in markdown-it, as in remark with single tildes off", () => {
      expect(markdownIt(input)).toBe(`<p>~a~</p>`);
      expect(remark(input)).toBe(markdownIt(input));
    });
    it("is strikethrough in Sätteri", () => {
      expect(satteri(input)).toBe(`<p><del>a</del></p>`);
    });
  });
});

describe("gfm: where micromark's reading is a quirk markdown-it does not copy", () => {
  // micromark checks a footnote's continuation indent by reading the last indent event, so a definition nested right inside another reads its parent's four columns as its own: a line indented four columns continues both. markdown-it reads GFM's rule, each definition needing four columns of its own, so the line belongs to the outer footnote, and so does Sätteri from 0.12 (it copied micromark before).
  const input = "x[^a][^1]\n\n[^1]: [^A]:\n    text";
  it("gives the line to the outer footnote in markdown-it and Sätteri", () => {
    expect(markdownIt(input)).toContain(
      `<li id="user-content-fn-1"><p>text <a href="#user-content-fnref-1"`
    );
    expect(satteri(input)).toBe(markdownIt(input));
  });
  it("gives the line to the inner footnote in remark", () => {
    expect(remark(input)).toContain(
      `<li id="user-content-fn-a"><p>text <a href="#user-content-fnref-a"`
    );
  });
});

// A tab runs to the next tab stop, counted from the start of the line. A definition's content starts after its label, so a tab after a marker in it is measured from that column: one column short and `- \tcode` is a paragraph, not the indented code remark reads.
describe("gfm: a tab after a marker in a footnote's definition", () => {
  it.each([
    ["z[^a]\n\n[^a]: - \tcode\n  y"],
    ["z[^a]\n\n[^a]: -\tcode"],
    ["z[^a]\n\n[^a]:\t- \tcode"],
    ["z[^a]\n\n[^ab]: - \tcode"],
    ["z[^a]\n\n[^a]: >\tquote\n    > \tcode"],
    ["z[^a]\n\n[^a]: 1.\tcode"],
    ["- z[^a]\n\n  [^a]: - \tcode"],
    ["> z[^a]\n>\n> [^a]: - \tcode"]
  ])("reads %j as remark does", (input) => {
    expect(markdownIt(input)).toBe(remark(input));
  });
  it("reads indented code in the list item", () => {
    expect(markdownIt("z[^a]\n\n[^a]: - \tcode")).toContain(
      `<ul><li><pre><code>code\n</code></pre></li></ul>`
    );
  });
});

// With raw HTML allowed, the raw tags are no text, and the text between them is read as anywhere else. A plugin that tracked raw `<a>` tags to avoid a link inside a link would differ from both references here.
describe("gfm: with raw HTML allowed", () => {
  const html = engines(true);
  it.each([
    [`<a href="x">www.a.com</a>`],
    [`<b>www.a.com</b> and <span>a@b.co</span>`],
    [`<a href="x">a[^1]</a>\n\n[^1]: n`]
  ])("reads %j as remark and Sätteri do", (input) => {
    expect(html.remark(input)).toBe(html.satteri(input));
    expect(html.markdownIt(input)).toBe(html.remark(input));
  });
  it("links a bare URL inside a raw <a>, as both references do", () => {
    expect(html.markdownIt(`<a href="x">www.a.com</a>`)).toBe(
      `<p><a href="x"><a href="http://www.a.com">www.a.com</a></a></p>`
    );
  });
});
