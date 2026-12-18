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
import { footnotes, urls } from "./generate.js";

// Generated documents against remark-gfm and Sätteri, wherever those two agree. markdown-it differs from micromark in places that have nothing to do with GFM (how far a lazy line reaches, an unclosed fence's last line break); a generated string that lands on one is explained by name below, and each name is pinned at the end with an input that differs without this plugin. Anything else that differs fails.

const md = new MarkdownIt().use(gfm);
const plainMd = new MarkdownIt();
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm, { singleTilde: false })
  .use(remarkRehype)
  .use(rehypeStringify);
const plainProcessor = unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(rehypeStringify);
const reference = {
  remark: (input: string) =>
    normalizeHtml(String(processor.processSync(input))),
  satteri: (input: string) =>
    normalizeHtml(markdownToHtml(input, { features: { gfm: true } }).html)
};

const LABEL = String.raw`\[\^(?:\\.|[^\s\]\\])+\]:`;

// Indented code's last blank lines, and the line break before code in a tight list item, which the engines write differently.
const code = (html: string) =>
  html.replaceAll(/\n+<\/code><\/pre>/g, `\n</code></pre>`);
const tight = (html: string) => html.replaceAll(`\n<pre>`, `<pre>`);

/** Why markdown-it renders a generated string differently, when the reason is outside this plugin. */
const explain = (
  input: string,
  ours: string,
  theirs: string
): string | undefined => {
  if (/```|~~~/.test(input) && ours.includes(`<pre><code`)) return `fence`;
  if (/\t[ \t]*(?:\n|$)/.test(input)) return `tab before a line ending`;
  if (theirs.includes(`&#x60;`) && theirs.replaceAll(`&#x60;`, "`") === ours) {
    return `backtick in an attribute`;
  }
  if (/[*_]~|~[*_]/.test(input)) return `tilde beside emphasis`;
  if (/<[a-z][\d+.a-z-]{1,31}:[^\s<>]*%[\da-f]{2}/i.test(input)) {
    return `percent escape in an autolink`;
  }
  if (
    new RegExp(String.raw`\]:[ \t]*${LABEL}|(?:^|\n) {4,}${LABEL}`).test(input)
  ) {
    return `definition nested in a definition`;
  }
  if (/(?:^|\n)[ \t]*>[^\n]*\n(?: {4,}|\t)/.test(input)) {
    return `lazy line indented four columns`;
  }
  if (
    new RegExp(
      String.raw`(?:^|\n)[ \t]*(?:>[ \t]*|[-*+][ \t]+|${LABEL}[ \t]*)+[-*+][ \t]*(?:\n|$)`
    ).test(input)
  ) {
    return `empty list item after a paragraph`;
  }
  if (/(?:^|\n)[ \t]*[-*+][ \t]*\n[ \t]*\n/.test(input)) {
    return `empty list item before blank lines`;
  }
  if (code(theirs) === code(ours)) return `blank lines ending indented code`;
  if (tight(theirs) === tight(ours)) return `code in a tight list item`;
  return undefined;
};

const compare = (inputs: readonly string[]) => {
  const unexplained: { input: string; ours: string; theirs: string }[] = [];
  const explained = new Map<string, number>();
  for (const input of inputs) {
    const theirs = reference.remark(input);
    if (theirs !== reference.satteri(input)) continue;
    const ours = normalizeHtml(md.render(input));
    if (ours === theirs) continue;
    const why = explain(input, ours, theirs);
    if (why) explained.set(why, (explained.get(why) ?? 0) + 1);
    else unexplained.push({ input, ours, theirs });
  }
  return { unexplained, explained };
};

// Three engines on 20,000 documents each take some seconds.
const SLOW = { timeout: 120_000 } as const;

describe("gfm against remark-gfm and Sätteri on generated documents", () => {
  it(
    "renders 20,000 documents of bare URLs as both references do",
    SLOW,
    () => {
      expect(compare(urls(20_000)).unexplained).toStrictEqual([]);
    }
  );

  it(
    "renders 20,000 documents of footnotes as both references do",
    SLOW,
    () => {
      expect(compare(footnotes(20_000)).unexplained).toStrictEqual([]);
    }
  );
});

const plain = (input: string) => ({
  markdownIt: normalizeHtml(plainMd.render(input)),
  remark: normalizeHtml(String(plainProcessor.processSync(input))),
  satteri: normalizeHtml(markdownToHtml(input).html)
});

// Each explanation above, on an input with no GFM in it: markdown-it without this plugin already differs there from remark and Sätteri, which agree. If one stops differing, its explanation is no longer needed and hides nothing.
describe("the differences explained are markdown-it's own", () => {
  it.each([
    [`fence`, "~~~\ncode"],
    [`tab before a line ending`, "a\t\nb"],
    [`backtick in an attribute`, "![`](u)"],
    [`percent escape in an autolink`, "<http://a.b/%21>"],
    [`lazy line indented four columns`, "> a\n    >\n  b"],
    [`empty list item after a paragraph`, "a\n> -"],
    [`empty list item before blank lines`, "-\n\n\n- "],
    [`blank lines ending indented code`, "x\n    \n    y\n  \n    "],
    [`code in a tight list item`, "- /\n    ```"]
  ])("%s", (_, input) => {
    const { markdownIt, remark, satteri } = plain(input);
    expect(remark).toBe(satteri);
    expect(markdownIt).not.toBe(remark);
  });

  // micromark's attention markers: with GFM strikethrough on, a `*` or `_` beside a `~` may open or close as if the tilde were not punctuation. markdown-it reads the tilde as punctuation, as CommonMark does; this plugin leaves emphasis alone.
  it("tilde beside emphasis", () => {
    const input = "a*~+*";
    expect(reference.remark(input)).toBe(`<p>a<em>~+</em></p>`);
    expect(reference.satteri(input)).toBe(reference.remark(input));
    expect(normalizeHtml(md.render(input))).toBe(`<p>a*~+*</p>`);
  });

  // The one explanation that is micromark's alone: see differences.test.ts. Sätteri reads the line as markdown-it does from 0.12, so the two references differ on this input and it is passed over; the explanation stays for the nested definitions they still read alike.
  it("definition nested in a definition", () => {
    const input = "x[^a]\n\n[^1]: [^A]:\n    text";
    expect(normalizeHtml(md.render(input))).not.toBe(reference.remark(input));
    expect(reference.satteri(input)).toBe(normalizeHtml(md.render(input)));
  });
});
