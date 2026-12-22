import { expect, it, describe } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { sup } from "../../packages/mdit-sup/src";
import { attrs } from "../../packages/mdit-attrs/src";
import { remarkSup } from "../../packages/remd-sup/src";
import { remarkAttrs } from "../../packages/remd-attrs/src";
import { dl } from "../../packages/mdit-definition-list/src";
import {
  remarkDefinitionList,
  defListHastHandlers
} from "../../packages/remd-definition-list/src";
import { satteriBuiltinAttributes } from "../../packages/preset-satteri/src/builtin-attributes.js";
import { normalizeHtml } from "../utils/index.js";

const md = new MarkdownIt().use(sup).use(attrs);

const remd = (src: string) =>
  normalizeHtml(
    String(
      unified()
        .use(remarkParse)
        .use(remarkGfm)
        .use(remarkSup)
        .use(remarkAttrs)
        .use(remarkRehype)
        .use(rehypeStringify)
        .processSync(src)
    )
  );

// Sätteri's superscript node takes no attribute block: its parser leaves a block after one as text, or gives it to the paragraph when it ends the paragraph. The Sätteri preset adds an internal plugin that places it as the markdown-it and remark attrs plugins do; it runs here on its own.
const satteri = (src: string, plugin = true) =>
  normalizeHtml(
    markdownToHtml(src, {
      features: {
        gfm: true,
        superscript: true,
        attributes: true,
        frontmatter: false,
        smartPunctuation: false
      },
      mdastPlugins: plugin ? [satteriBuiltinAttributes()] : []
    }).html
  );

describe("sup + attrs: sup with heading attrs", () => {
  const input = "## References {.refs}\n\nSee note^1^.";
  const expected =
    '<h2 class="refs">References</h2><p>See note<sup>1</sup>.</p>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
  it("sätteri", () => expect(satteri(input)).toBe(expected));
});

describe("sup + attrs: sup and block attrs coexist", () => {
  const input = "Area is r^2^ × π. {.math}";
  const expected = '<p class="math">Area is r<sup>2</sup> × π.</p>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
  it("sätteri", () => expect(satteri(input)).toBe(expected));
});

const engines: [string, (src: string) => string][] = [
  ["markdown-it", (src) => normalizeHtml(md.render(src))],
  ["remark", remd],
  ["sätteri", (src) => satteri(src)]
];

// A block written right after a superscript, touching it, is the superscript's wherever it stands; a space before the block makes it the paragraph's when it ends one.
describe.each(engines)(
  "sup + attrs: a block right after a superscript goes on the <sup> (%s)",
  (_, render) => {
    it.each([
      ["ending a paragraph", "x^2^{.k}", '<p>x<sup class="k">2</sup></p>'],
      [
        "in the middle of a paragraph",
        "x^2^{.k} tail",
        '<p>x<sup class="k">2</sup> tail</p>'
      ],
      ["ending a heading", "# x^2^{.k}", '<h1>x<sup class="k">2</sup></h1>'],
      [
        "ending a list item",
        "- x^2^{.k}",
        '<ul><li>x<sup class="k">2</sup></li></ul>'
      ],
      [
        "in a table cell",
        "| a |\n|---|\n| x^2^{.k} |",
        '<table><thead><tr><th>a</th></tr></thead><tbody><tr><td>x<sup class="k">2</sup></td></tr></tbody></table>'
      ],
      ["in emphasis", "*x^2^{.k}*", '<p><em>x<sup class="k">2</sup></em></p>'],
      [
        "two blocks, both",
        "x^2^{.a}{#i}",
        '<p>x<sup class="a" id="i">2</sup></p>'
      ],
      [
        "two blocks, then text",
        "x^2^{.a}{.b} tail",
        '<p>x<sup class="a b">2</sup> tail</p>'
      ],
      [
        "with CRLF line endings",
        "x^2^{.k}\r\n",
        '<p>x<sup class="k">2</sup></p>'
      ],
      [
        "spaced, it is the paragraph's",
        "x^2^ {.k}",
        '<p class="k">x<sup>2</sup></p>'
      ],
      ["escaped, it stays text", "x^2^\\{.k}", "<p>x<sup>2</sup>{.k}</p>"],
      [
        "unclosed, it stays text",
        "x^2^{.k tail",
        "<p>x<sup>2</sup>{.k tail</p>"
      ]
    ])("%s", (_name, input, expected) => {
      expect(render(input)).toBe(expected);
    });
  }
);

// At the end of a definition list's term: Sätteri's term ends where its text does, before the block its parser took off the line, so the plugin reads the rest of the line.
describe("sup + attrs: a block after a superscript ending a definition term", () => {
  const input = "x^2^{.k}\n: d";
  const expected = '<dl><dt>x<sup class="k">2</sup></dt><dd>d</dd></dl>';

  it("markdown-it", () =>
    expect(
      normalizeHtml(new MarkdownIt().use(sup).use(dl).use(attrs).render(input))
    ).toBe(expected));
  it("remark", () =>
    expect(
      normalizeHtml(
        String(
          unified()
            .use(remarkParse)
            .use(remarkSup)
            .use(remarkDefinitionList)
            .use(remarkAttrs)
            .use(remarkRehype, { handlers: defListHastHandlers })
            .use(rehypeStringify)
            .processSync(input)
        )
      )
    ).toBe(expected));
  it("sätteri", () =>
    expect(
      normalizeHtml(
        markdownToHtml(input, {
          features: {
            superscript: true,
            definitionList: true,
            attributes: true,
            frontmatter: false,
            smartPunctuation: false
          },
          mdastPlugins: [satteriBuiltinAttributes()]
        }).html
      )
    ).toBe(expected));
});

// Without the preset's plugin, Sätteri keeps its own reading. Pinned, so a change in Sätteri that makes the plugin redundant is noticed.
describe("sup + attrs: Sätteri without the preset's plugin", () => {
  it("gives a block ending the paragraph to the paragraph", () => {
    expect(satteri("x^2^{.k}", false)).toBe('<p class="k">x<sup>2</sup></p>');
  });
  it("leaves a block in the middle of a paragraph as text", () => {
    expect(satteri("x^2^{.k} tail", false)).toBe(
      "<p>x<sup>2</sup>{.k} tail</p>"
    );
  });
});
