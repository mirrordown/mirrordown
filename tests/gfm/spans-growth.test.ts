import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { VFile } from "vfile";
import { markdownToHtml } from "satteri";
import { gfm } from "../../packages/mdit-gfm/src";
import { del } from "../../packages/mdit-del/src";
import { ins } from "../../packages/mdit-ins/src";
import { mark } from "../../packages/mdit-mark/src";
import { remarkDel } from "../../packages/remd-del/src";
import { remarkIns } from "../../packages/remd-ins/src";
import { remarkMark } from "../../packages/remd-mark/src";
import { satteriDel } from "../../packages/sat-del/src";
import { satteriIns } from "../../packages/sat-ins/src";
import { satteriMark } from "../../packages/sat-mark/src";
import { GROWTH_CHECK } from "../utils/hostile.js";

const timed = (run: () => void): number => {
  const started = performance.now();
  run();
  return performance.now() - started;
};
// The fastest of three runs: a pause for garbage collection only ever makes one slower.
const fastest = (run: () => void): number =>
  Math.min(timed(run), timed(run), timed(run));

// A run at a URL's end is offered to the span scan and put back when it closes nothing, and text a span cuts is read for URLs again. Each of these must cost the same for every URL, however many there are in the paragraph.
const shapes = [
  {
    name: `highlights each ending in a URL`,
    make: (n: number) => `==a www.a.com== `.repeat(n)
  },
  {
    name: `=, after one URL in a highlight`,
    make: (n: number) => `==a www.a.com${`=`.repeat(n)}`
  },
  {
    name: `insertions of one address`,
    make: (n: number) => `++a@b.co++ `.repeat(n)
  },
  {
    name: `URLs after one opener`,
    make: (n: number) => `==${`www.a.com `.repeat(n)}`
  },
  {
    name: `URLs each ending in a run, after one opener`,
    make: (n: number) => `==${`www.a.com== `.repeat(n)}`
  },
  {
    name: `addresses in one deletion`,
    make: (n: number) => `--${`a@b.co `.repeat(n)}--`
  }
];

const md = new MarkdownIt().use(gfm).use(del).use(ins).use(mark);
const parser = unified().use(remarkParse).use(remarkGfm);
const transform = unified()
  .use(remarkGfm)
  .use(remarkDel)
  .use(remarkIns)
  .use(remarkMark);
const satteri = (plugins: boolean) => (input: string) =>
  markdownToHtml(input, {
    features: { gfm: true, frontmatter: false, smartPunctuation: false },
    mdastPlugins: plugins ? [satteriDel(), satteriIns(), satteriMark()] : []
  });

// markdown-it grows about four times on these by itself, so its whole render is timed; remark's plugins are timed on the tree alone, Sätteri's by the difference they make.
const cost: [string, (input: string) => number][] = [
  ["markdown-it", (input) => fastest(() => md.render(input))],
  [
    "remark",
    (input) =>
      Math.min(
        ...[1, 2, 3].map(() => {
          const file = new VFile(input);
          const tree = parser.runSync(parser.parse(file), file);
          return timed(() => transform.runSync(tree, file));
        })
      )
  ],
  [
    "sätteri",
    (input) =>
      Math.max(
        0.5,
        fastest(() => satteri(true)(input)) -
          fastest(() => satteri(false)(input))
      )
  ]
];

describe.each(shapes)(
  `spans beside bare URLs: four times as many $name`,
  ({ make }) => {
    it.each(cost)(
      `take %s about four times as long`,
      GROWTH_CHECK,
      (_engine, time) => {
        expect(time(make(20_000)) / time(make(5000))).toBeLessThan(8);
      }
    );
  }
);
