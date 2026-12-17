import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { gfm } from "../../packages/mdit-gfm/src";
import { normalizeHtml } from "../utils/index.js";

const render = (md: InstanceType<typeof MarkdownIt>, input: string) =>
  normalizeHtml(md.render(input));
const plain = new MarkdownIt();

describe("gfm options", () => {
  const input = "a[^1] www.a.com ~~b~~\n\n[^1]: n";

  // Each part can be turned off, and leaves markdown-it's own reading of its syntax where it was.
  it("without footnotes, reads `[^1]: n` as markdown-it does: a link reference definition", () => {
    const md = new MarkdownIt().use(gfm, { footnotes: false });
    expect(render(md, input)).toBe(
      `<p>a<a href="n">^1</a> <a href="http://www.a.com">www.a.com</a> <del>b</del></p>`
    );
  });

  it("without bare URLs, links none", () => {
    const md = new MarkdownIt().use(gfm, { autolinks: false });
    expect(render(md, "www.a.com a@b.co https://a.com")).toBe(
      render(plain, "www.a.com a@b.co https://a.com")
    );
  });

  it("without strikethrough, leaves markdown-it's `<s>` and its reading of tilde runs", () => {
    const md = new MarkdownIt().use(gfm, { strikethrough: false });
    for (const text of ["~~b~~", "x ~~~a~~~"]) {
      expect(render(md, text)).toBe(render(plain, text));
    }
  });

  it("with every part off, renders as markdown-it does", () => {
    const md = new MarkdownIt().use(gfm, {
      autolinks: false,
      footnotes: false,
      strikethrough: false
    });
    expect(render(md, input)).toBe(render(plain, input));
  });
});

describe("gfm beside markdown-it's linkify", () => {
  // markdown-it's linkify links what GFM does not (`ftp://`) and would link a GFM URL a second time; bare URLs are GFM's alone, so it is switched off.
  it("links each URL once, as GFM does, with `linkify: true`", () => {
    const md = new MarkdownIt({ linkify: true }).use(gfm);
    expect(render(md, "www.a.com http://b.com ftp://c.com")).toBe(
      `<p><a href="http://www.a.com">www.a.com</a> <a href="http://b.com">http://b.com</a> ftp://c.com</p>`
    );
  });

  // Switched back on afterwards, its rules read text the GFM pass has already linked as a link's text, and leave it.
  it("links nothing twice when linkify is enabled again after the plugin", () => {
    const md = new MarkdownIt({ linkify: true }).use(gfm);
    md.enable(["linkify"]);
    const html = render(md, "www.a.com http://b.com");
    expect(html).not.toMatch(/<a [^>]*>[^<]*<a /);
  });

  it("without bare URLs, leaves linkify on", () => {
    const md = new MarkdownIt({ linkify: true }).use(gfm, { autolinks: false });
    expect(render(md, "ftp://c.com")).toBe(
      `<p><a href="ftp://c.com">ftp://c.com</a></p>`
    );
  });
});

describe("gfm and the document", () => {
  // Footnote labels are the document's: one render's definitions are not another's.
  it("starts every document without the labels of the last", () => {
    const md = new MarkdownIt().use(gfm);
    md.render("[^1]: n");
    expect(render(md, "a[^1]")).toBe(`<p>a[^1]</p>`);
  });

  it("starts afresh when an environment is used twice", () => {
    const md = new MarkdownIt().use(gfm);
    const env = {};
    md.render("a[^1]\n\n[^1]: n", env);
    expect(render(md, "b[^1]")).toBe(`<p>b[^1]</p>`);
    expect(normalizeHtml(md.render("c[^2]", env))).toBe(`<p>c[^2]</p>`);
  });

  it("links bare URLs in inline rendering, where no definition can be", () => {
    const md = new MarkdownIt().use(gfm);
    expect(md.renderInline("www.a.com [^1]")).toBe(
      `<a href="http://www.a.com">www.a.com</a> [^1]`
    );
  });
});
