import { expect, it, describe } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { dl } from "../../packages/mdit-definition-list/src";
import { attrs } from "../../packages/mdit-attrs/src";
import {
  remarkDefinitionList,
  defListHastHandlers
} from "../../packages/remd-definition-list/src";
import { remarkAttrs } from "../../packages/remd-attrs/src";
import { satteriBuiltinAttributes } from "../../packages/preset-satteri/src/builtin-attributes.js";
import { normalizeHtml } from "../utils/index.js";

const md = new MarkdownIt().use(dl).use(attrs);

const remd = (src: string) =>
  normalizeHtml(
    String(
      unified()
        .use(remarkParse)
        .use(remarkDefinitionList)
        .use(remarkAttrs)
        .use(remarkRehype, { handlers: defListHastHandlers })
        .use(rehypeStringify)
        .processSync(src)
    )
  );

describe("definition-list + attrs: dl with heading attrs", () => {
  const input = "## Glossary {.glossary}\n\nTerm\n: Definition";
  const expected =
    '<h2 class="glossary">Glossary</h2><dl><dt>Term</dt><dd>Definition</dd></dl>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

describe("definition-list + attrs: dl with block attrs on surrounding paragraph", () => {
  const input = "Term\n: Definition\n\nFollowing paragraph. {.note}";
  const expected =
    '<dl><dt>Term</dt><dd>Definition</dd></dl><p class="note">Following paragraph.</p>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

describe("definition-list + attrs: dl coexists with attrs without interference", () => {
  const input = "Apple\n: A red fruit\n\nBanana\n: A yellow fruit";
  const expected =
    "<dl><dt>Apple</dt><dd>A red fruit</dd><dt>Banana</dt><dd>A yellow fruit</dd></dl>";

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

describe("definition-list + attrs: class on dt term applies to dt element", () => {
  const input = "Term {.highlight}\n: Definition";
  const expected =
    '<dl><dt class="highlight">Term</dt><dd>Definition</dd></dl>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

describe("definition-list + attrs: id on standalone paragraph after dl applies to dl", () => {
  const input = "Term\n: Definition\n\n{#glossary}";
  const expected = '<dl id="glossary"><dt>Term</dt><dd>Definition</dd></dl>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

describe("definition-list + attrs: multiple attrs on dt and dl", () => {
  const input =
    "Apple {.fruit}\n: A red fruit\n\nBanana {.fruit}\n: A yellow fruit\n\n{#produce}";
  const expected =
    '<dl id="produce"><dt class="fruit">Apple</dt><dd>A red fruit</dd><dt class="fruit">Banana</dt><dd>A yellow fruit</dd></dl>';

  it("markdown-it", () =>
    expect(normalizeHtml(md.render(input))).toBe(expected));
  it("remark", () => expect(remd(input)).toBe(expected));
});

// Sätteri parses definition lists itself and reads attribute blocks while it parses. It places a block ending a definition and one on the line after the list, but leaves one in a paragraph of its own after a blank line as that paragraph's. The Sätteri preset adds an internal plugin that places them as the markdown-it and remark attrs plugins do; it runs here on its own.
const satteri = (src: string, plugin = true) =>
  normalizeHtml(
    markdownToHtml(src, {
      features: {
        gfm: false,
        frontmatter: false,
        smartPunctuation: false,
        definitionList: true,
        attributes: true
      },
      mdastPlugins: plugin ? [satteriBuiltinAttributes()] : []
    }).html
  );

const engines: [string, (src: string) => string][] = [
  ["markdown-it", (src) => normalizeHtml(md.render(src))],
  ["remark", remd],
  ["sätteri", (src) => satteri(src)]
];

const list = (attributes: string, body = "<dd>d</dd>") =>
  `<dl${attributes}><dt>t</dt>${body}</dl>`;

// A block at the end of a definition's last line is the definition's, as one at the end of a list item's line is the item's. Lazy and continued lines count as the definition's.
describe.each(engines)(
  "definition-list + attrs: a block ending a definition goes on the <dd> (%s)",
  (_, render) => {
    it.each([
      ["spaced", "t\n: d {.k}", list("", '<dd class="k">d</dd>')],
      ["touching", "t\n: d{.k}", list("", '<dd class="k">d</dd>')],
      [
        "the second of two definitions",
        "t\n: a\n: b {.k}",
        list("", '<dd>a</dd><dd class="k">b</dd>')
      ],
      [
        "on a continued line",
        "t\n: d\n  more {.k}",
        list("", '<dd class="k">d\nmore</dd>')
      ],
      [
        "with CRLF line endings",
        "t\r\n: d {.k}\r\n",
        list("", '<dd class="k">d</dd>')
      ],
      ["escaped", "t\n: d \\{.k}", list("", "<dd>d {.k}</dd>")]
    ])("%s", (_name, input, expected) => {
      expect(render(input)).toBe(expected);
    });
  }
);

// A block on its own line after the list, outdented, or in a paragraph of its own after a blank line, is the list's, as for any list. Tight and loose lists alike.
describe.each(engines)(
  "definition-list + attrs: a block after the list goes on the <dl> (%s)",
  (_, render) => {
    it.each([
      ["own line, tight", "t\n: d\n{.k}", list(' class="k"')],
      ["own line, CRLF", "t\r\n: d\r\n{.k}\r\n", list(' class="k"')],
      ["after a blank line, tight", "t\n: d\n\n{.k}", list(' class="k"')],
      [
        "after a blank line, loose",
        "t\n\n: d\n\n{.k}",
        list(' class="k"', "<dd><p>d</p></dd>")
      ],
      [
        "then text",
        "t\n: d\n\n{.k}\n\nnext",
        `${list(' class="k"')}<p>next</p>`
      ],
      [
        "several: classes join in order",
        "t\n: d\n\n{.a}\n\n{.b}",
        list(' class="a b"')
      ],
      ["several: the last id wins", "t\n: d\n\n{#x}\n\n{#y}", list(' id="y"')],
      [
        "in a list item",
        "- t\n  : d\n\n  {.k}",
        `<ul><li>${list(' class="k"')}</li></ul>`
      ]
    ])("%s", (_name, input, expected) => {
      expect(render(input)).toBe(expected);
    });
  }
);

// Without the preset's plugin, Sätteri keeps its own reading: a block in a paragraph of its own after the list stays an empty paragraph with the attributes. Pinned, so a change in Sätteri that makes the plugin redundant is noticed.
describe("definition-list + attrs: Sätteri without the preset's plugin", () => {
  it("leaves a block after the list off the list", () => {
    expect(satteri("t\n: d\n\n{.k}", false)).toBe(
      '<dl><dt>t</dt><dd>d</dd></dl><p class="k"></p>'
    );
  });
});
