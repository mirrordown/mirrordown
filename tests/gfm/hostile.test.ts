import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { gfm } from "../../packages/mdit-gfm/src";
import {
  comparable,
  GROWTH_CHECK,
  HOSTILE_TIME_LIMIT,
  hostileCases
} from "../utils/hostile.js";
import { normalizeHtml } from "../utils/index.js";

const md = new MarkdownIt().use(gfm);
const plain = new MarkdownIt();
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm, { singleTilde: false })
  .use(remarkRehype)
  .use(rehypeStringify);
const engines = [
  (input: string) => md.render(input),
  (input: string) => String(processor.processSync(input)),
  (input: string) => markdownToHtml(input, { features: { gfm: true } }).html
];

const timed = (run: () => void): number => {
  const started = performance.now();
  run();
  return performance.now() - started;
};

// The fastest of three runs: a pause for garbage collection only ever makes one slower.
const fastest = (run: () => void): number =>
  Math.min(timed(run), timed(run), timed(run));

// Each part's syntax as an author writes it around some content, and the characters its scanners read runs of.
const parts = [
  {
    name: `a footnote`,
    wrap: (text: string) => `a[^1]\n\n[^1]: ${text}`,
    marker: `[^`
  },
  {
    name: `a bare URL`,
    wrap: (text: string) => `www.a.com/${text}`,
    marker: `www.`
  },
  {
    name: `an address`,
    wrap: (text: string) => `${text} a@b.co`,
    marker: `a@`
  },
  { name: `strikethrough`, wrap: (text: string) => `~~${text}~~`, marker: `~` }
];

describe.each(parts)(`gfm on hostile input: $name`, ({ wrap, marker }) => {
  it.each(hostileCases(wrap, marker))(`$name`, ({ input }) => {
    const without = timed(() => plain.render(input));
    const html: string[] = [];
    const own = timed(() =>
      html.push(comparable(normalizeHtml(engines[0](input))))
    );
    expect(own - without).toBeLessThan(HOSTILE_TIME_LIMIT);
    for (const render of engines.slice(1)) {
      html.push(comparable(normalizeHtml(render(input))));
    }
    expect(html).toStrictEqual(html.map(() => html[0]));
  });
});

// Four times the input takes about four times as long when each piece is read a fixed number of times, and sixteen times when each piece reads the rest of the input. markdown-it by itself grows about four times on all of these (measured: 3.3 to 4.8), so its whole render is timed.
const shapes = [
  {
    name: `references to one footnote`,
    make: (n: number) => `${`a[^1] `.repeat(n)}\n\n[^1]: n`,
    small: 5000
  },
  {
    name: `footnotes`,
    make: (n: number) =>
      `${Array.from({ length: n }, (_, index) => `a[^${index}]`).join(
        ` `
      )}\n\n${Array.from(
        { length: n },
        (_, index) => `[^${index}]: n${index}`
      ).join(`\n`)}`,
    small: 2500
  },
  {
    name: `footnotes each referencing the next`,
    make: (n: number) =>
      `a[^0]\n\n${Array.from(
        { length: n },
        (_, index) => `[^${index}]: n[^${index + 1}]`
      ).join(`\n\n`)}`,
    small: 2500
  },
  { name: `www.`, make: (n: number) => `www.`.repeat(n), small: 10_000 },
  // Each `www` is tried and refused, and the domain after it runs to the end: read once, not once for each.
  {
    name: `_www.`,
    make: (n: number) => `${`_www.`.repeat(n)}_`,
    small: 10_000
  },
  {
    name: `(`,
    make: (n: number) => `www.a.com/${`(`.repeat(n)}`,
    small: 20_000
  },
  {
    name: `)`,
    make: (n: number) => `www.a.com/${`)`.repeat(n)}`,
    small: 20_000
  },
  {
    name: `[^`,
    make: (n: number) => `${`[^`.repeat(n)}\n\n[^a]: b`,
    small: 10_000
  },
  { name: `a@`, make: (n: number) => `a@`.repeat(n), small: 10_000 },
  {
    name: `.a before trailing punctuation`,
    make: (n: number) => `www.a.com${`.a`.repeat(n)}!`,
    small: 10_000
  },
  { name: `~`, make: (n: number) => `~`.repeat(n), small: 50_000 },
  // One run of text the text rule reads whole, with a URL every few characters: where the run ends is read once, not again after each URL.
  {
    name: `URLs in one run of text`,
    make: (n: number) => `www.a.com `.repeat(n),
    small: 5000
  }
];

describe.each(shapes)(`four times as many $name`, ({ make, small }) => {
  it(`take markdown-it about four times as long`, GROWTH_CHECK, () => {
    const few = make(small);
    const many = make(small * 4);
    expect(
      fastest(() => md.render(many)) / fastest(() => md.render(few))
    ).toBeLessThan(8);
  });
});
