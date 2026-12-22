import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import { VFile } from "vfile";
import { markdownToHtml } from "satteri";
import { abbr } from "../../packages/mdit-abbr/src";
import { remarkAbbr } from "../../packages/remd-abbr/src";
import { satteriAbbr } from "../../packages/sat-abbr/src";
import { GROWTH_CHECK } from "../utils/hostile.js";

const timed = (run: () => void): number => {
  const started = performance.now();
  run();
  return performance.now() - started;
};
// The fastest of three runs: a pause for garbage collection only ever makes one slower.
const fastest = (run: () => void): number =>
  Math.min(timed(run), timed(run), timed(run));

// One paragraph whose every other line is a definition: each line is cut out and the paragraph split around it, so the cut must cost each line once, not the whole paragraph again.
const paragraph = (lines: number): string =>
  "HTML text\n*[HTML]: Hyper Text\n".repeat(lines / 2);

const md = new MarkdownIt().use(abbr);
const parser = unified().use(remarkParse);
const transform = unified().use(remarkAbbr);
const satteri = (plugins: boolean) => (input: string) =>
  markdownToHtml(input, {
    features: { gfm: false, frontmatter: false, smartPunctuation: false },
    mdastPlugins: plugins ? [satteriAbbr()] : []
  });

// remark parses one long paragraph in more than linear time by itself, so its plugin is timed on the tree alone; Sätteri's by the difference the plugin makes.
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

describe("abbr: definition lines in a paragraph are cut in linear time", () => {
  it.each(cost)("%s", GROWTH_CHECK, (_engine, time) => {
    expect(time(paragraph(8000)) / time(paragraph(2000))).toBeLessThan(8);
  });
});

// One line of `*[` openings that never close: Sätteri looks for a definition line in the source before it reads the tree, and that look must cost the line once, not once for each opening.
const openings = (count: number): string => "*[a ".repeat(count);

describe("abbr: a line of definition openings is read in linear time", () => {
  it.each(cost)("%s", GROWTH_CHECK, (_engine, time) => {
    expect(time(openings(20_000)) / time(openings(5000))).toBeLessThan(8);
  });
});
