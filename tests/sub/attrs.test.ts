import { expect, it, describe } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { sub } from "../../packages/mdit-sub/src";
import { attrs } from "../../packages/mdit-attrs/src";
import { remarkSub } from "../../packages/remd-sub/src";
import { remarkAttrs } from "../../packages/remd-attrs/src";
import { satteriBuiltinAttributes } from "../../packages/preset-satteri/src/builtin-attributes.js";
import { normalizeHtml } from "../utils/index.js";

const md = new MarkdownIt().use(sub).use(attrs);

const remd = (src: string) =>
  normalizeHtml(
    String(
      unified()
        .use(remarkParse)
        .use(remarkGfm, { singleTilde: false })
        .use(remarkSub)
        .use(remarkAttrs)
        .use(remarkRehype)
        .use(rehypeStringify)
        .processSync(src)
    )
  );

describe("sub + attrs: sub inline with block attr on paragraph", () => {
  const input = "H~2~O molecule. {.chemical}";
  const expected = '<p class="chemical">H<sub>2</sub>O molecule.</p>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

describe("sub + attrs: sub with heading attrs", () => {
  const input = "## Formulas {.formulas}\n\nH~2~O";
  const expected = '<h2 class="formulas">Formulas</h2><p>H<sub>2</sub>O</p>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

describe("sub + attrs: sub and block attrs coexist", () => {
  const input = "Water is H~2~O and CO~2~. {.chemistry}";
  const expected =
    '<p class="chemistry">Water is H<sub>2</sub>O and CO<sub>2</sub>.</p>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

// Sätteri's subscript node takes no attribute block: its parser leaves a block after one as text, or gives it to the paragraph when it ends the paragraph. The Sätteri preset adds an internal plugin that places it as the markdown-it and remark attrs plugins do; it runs here on its own.
const satteri = (src: string, plugin = true) =>
  normalizeHtml(
    markdownToHtml(src, {
      features: {
        gfm: true,
        subscript: true,
        attributes: true,
        frontmatter: false,
        smartPunctuation: false
      },
      mdastPlugins: plugin ? [satteriBuiltinAttributes()] : []
    }).html
  );

const engines: [string, (src: string) => string][] = [
  ["markdown-it", (src) => normalizeHtml(md.render(src))],
  ["remark", remd],
  ["sätteri", (src) => satteri(src)]
];

// A block written right after a subscript, touching it, is the subscript's wherever it stands; a space before the block makes it the paragraph's when it ends one.
describe.each(engines)(
  "sub + attrs: a block right after a subscript goes on the <sub> (%s)",
  (_, render) => {
    it.each([
      ["ending a paragraph", "x~2~{.k}", '<p>x<sub class="k">2</sub></p>'],
      [
        "in the middle of a paragraph",
        "x~2~{.k} tail",
        '<p>x<sub class="k">2</sub> tail</p>'
      ],
      ["ending a heading", "# x~2~{.k}", '<h1>x<sub class="k">2</sub></h1>'],
      [
        "ending a list item",
        "- x~2~{.k}",
        '<ul><li>x<sub class="k">2</sub></li></ul>'
      ],
      [
        "in a table cell",
        "| a |\n|---|\n| x~2~{.k} |",
        '<table><thead><tr><th>a</th></tr></thead><tbody><tr><td>x<sub class="k">2</sub></td></tr></tbody></table>'
      ],
      ["in emphasis", "*x~2~{.k}*", '<p><em>x<sub class="k">2</sub></em></p>'],
      [
        "two blocks, both",
        "x~2~{.a}{#i}",
        '<p>x<sub class="a" id="i">2</sub></p>'
      ],
      [
        "two blocks, then text",
        "x~2~{.a}{.b} tail",
        '<p>x<sub class="a b">2</sub> tail</p>'
      ],
      [
        "with CRLF line endings",
        "x~2~{.k}\r\n",
        '<p>x<sub class="k">2</sub></p>'
      ],
      [
        "spaced, it is the paragraph's",
        "x~2~ {.k}",
        '<p class="k">x<sub>2</sub></p>'
      ],
      ["escaped, it stays text", "x~2~\\{.k}", "<p>x<sub>2</sub>{.k}</p>"],
      [
        "unclosed, it stays text",
        "x~2~{.k tail",
        "<p>x<sub>2</sub>{.k tail</p>"
      ]
    ])("%s", (_name, input, expected) => {
      expect(render(input)).toBe(expected);
    });
  }
);

// Without the preset's plugin, Sätteri keeps its own reading. Pinned, so a change in Sätteri that makes the plugin redundant is noticed.
describe("sub + attrs: Sätteri without the preset's plugin", () => {
  it("gives a block ending the paragraph to the paragraph", () => {
    expect(satteri("x~2~{.k}", false)).toBe('<p class="k">x<sub>2</sub></p>');
  });
  it("leaves a block in the middle of a paragraph as text", () => {
    expect(satteri("x~2~{.k} tail", false)).toBe(
      "<p>x<sub>2</sub>{.k} tail</p>"
    );
  });
});
