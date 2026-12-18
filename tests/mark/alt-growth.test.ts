import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import { VFile } from "vfile";
import { markdownToHtml } from "satteri";
import { del } from "../../packages/mdit-del/src";
import { ins } from "../../packages/mdit-ins/src";
import { kbd } from "../../packages/mdit-kbd/src";
import { mark } from "../../packages/mdit-mark/src";
import { spoiler } from "../../packages/mdit-spoiler/src";
import { remarkDel } from "../../packages/remd-del/src";
import { remarkIns } from "../../packages/remd-ins/src";
import { remarkKbd } from "../../packages/remd-kbd/src";
import { remarkMark } from "../../packages/remd-mark/src";
import { remarkSpoiler } from "../../packages/remd-spoiler/src";
import { satteriDel } from "../../packages/sat-del/src";
import { satteriIns } from "../../packages/sat-ins/src";
import { satteriKbd } from "../../packages/sat-kbd/src";
import { satteriMark } from "../../packages/sat-mark/src";
import { satteriSpoiler } from "../../packages/sat-spoiler/src";
import { GROWTH_CHECK } from "../utils/hostile.js";

const timed = (run: () => void): number => {
  const started = performance.now();
  run();
  return performance.now() - started;
};
// The fastest of three runs: a pause for garbage collection only ever makes one slower.
const fastest = (run: () => void): number =>
  Math.min(timed(run), timed(run), timed(run));

// One paragraph of images whose descriptions hold every span's markers and an escaped one: each alt is read against its own image's source, so the cost of an image must not grow with the paragraph around it.
const paragraph = (images: number): string =>
  "![==a== --b-- ++c++ [[D]] ||e|| \\==f==](x.png)\n".repeat(images);

const md = new MarkdownIt().use(kbd).use(del).use(ins).use(mark).use(spoiler);
const parser = unified().use(remarkParse);
const transform = unified()
  .use(remarkKbd)
  .use(remarkDel)
  .use(remarkIns)
  .use(remarkMark)
  .use(remarkSpoiler);
const satteri = (plugins: boolean) => (input: string) =>
  markdownToHtml(input, {
    features: { gfm: false, frontmatter: false, smartPunctuation: false },
    mdastPlugins: plugins
      ? [
          satteriKbd(),
          satteriDel(),
          satteriIns(),
          satteriMark(),
          satteriSpoiler()
        ]
      : []
  });

// remark's plugins are timed on the tree alone, Sätteri's by the difference they make.
const cost: [string, (input: string) => number][] = [
  ["markdown-it", (input) => fastest(() => md.render(input))],
  [
    "remark",
    (input) =>
      Math.min(
        ...[1, 2, 3].map(() => {
          const file = new VFile(input);
          const tree = parser.parse(file);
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

describe("span plugins: the alts of many images are read in linear time", () => {
  it.each(cost)("%s", GROWTH_CHECK, (_engine, time) => {
    expect(time(paragraph(8000)) / time(paragraph(2000))).toBeLessThan(8);
  });
});
