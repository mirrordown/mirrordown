import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import type { Root } from "hast";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { VFile } from "vfile";
import { dataTables } from "../../packages/mdit-data-tables/src";
import { rehypeDataTables } from "../../packages/remd-data-tables/src";
import { satteriDataTables } from "../../packages/sat-data-tables/src";
import { GROWTH_CHECK, HOSTILE_TIME_LIMIT } from "../utils/hostile.js";
import { markdownIt, remark, satteri } from "./engines.js";

const timed = (run: () => void): number => {
  const started = performance.now();
  run();
  return performance.now() - started;
};

const COLUMNS = Array.from({ length: 8 }, (_, column) => column);

// A table of `rows` rows of numbers. `arrows` puts an arrow in every header cell and every row's name, so each cell is in three scopes and the precedence is decided for every one; otherwise only the corner has one.
const tableOf = (rows: number, arrows: boolean): string => {
  const header = `| ${arrows ? `⬆️` : `↕️`} | ${COLUMNS.map((column) => `c${column}${arrows ? ` ⬇️` : ``}`).join(` | `)} |`;
  const rule = `|${` --- |`.repeat(COLUMNS.length + 1)}`;
  const body = Array.from(
    { length: rows },
    (_, row) =>
      `| r${row}${arrows ? ` ↕️` : ``} | ${COLUMNS.map((column) => `${(row * 7 + column * 13) % 101}`).join(` | `)} |`
  );
  return [header, rule, ...body].join(`\n`);
};

const renderSatteri = (input: string): string =>
  markdownToHtml(input, {
    features: { gfm: true },
    hastPlugins: [satteriDataTables()]
  }).html;

// The fastest of three renders.
const fastestSatteri = (input: string): number =>
  Math.min(...[0, 1, 2].map(() => timed(() => renderSatteri(input))));

const shapes = [
  { name: `one arrow in the corner`, arrows: false },
  { name: `an arrow on every column and row`, arrows: true }
];

// Every cell is read once and each scope's steps take one pass over its cells, so the plugin's cost is the number of cells, however many scopes cover them.
describe(`data-tables on a large table`, () => {
  it.each(shapes)(
    `renders 1,000 rows with $name in time, the same in every engine`,
    { timeout: 120_000 },
    ({ arrows }) => {
      const input = tableOf(1000, arrows);
      const bare = [
        () => new MarkdownIt().render(input),
        () =>
          String(
            unified()
              .use(remarkParse)
              .use(remarkGfm)
              .use(remarkRehype)
              .use(rehypeStringify)
              .processSync(input)
          ),
        () => markdownToHtml(input, { features: { gfm: true } }).html
      ];
      const html: string[] = [];
      [markdownIt(), remark(), satteri()].forEach((render, engine) => {
        const without = timed(bare[engine] ?? (() => undefined));
        const own = timed(() => html.push(render(input)));
        expect(own - without).toBeLessThan(HOSTILE_TIME_LIMIT);
      });
      expect(html[0]).toContain(`data-step`);
      expect(html).toStrictEqual(html.map(() => html[0]));
    }
  );

  describe.each(shapes)(`four times as many rows, $name`, ({ arrows }) => {
    // markdown-it's rule alone, on tokens parsed beforehand: the parser itself is a large share of a render.
    it(`take markdown-it's rule about four times as long`, GROWTH_CHECK, () => {
      const parser = new MarkdownIt();
      const md = new MarkdownIt().use(dataTables);
      // The plugin pushes its rule to the end of the core chain.
      const rule = md.core.ruler.getRules(``).at(-1)!;
      const time = (input: string): number =>
        Math.min(
          ...[0, 1, 2, 3, 4].map(() => {
            const state = new md.core.State(input, md, {});
            state.tokens = parser.parse(input, {});
            return timed(() => rule(state));
          })
        );
      expect(
        time(tableOf(16_000, arrows)) / time(tableOf(4000, arrows))
      ).toBeLessThan(8);
    });

    // The rehype plugin alone, on a hast tree made beforehand. Smaller than the others: remark-gfm's own parse grows faster than the rows (about 0.6 s for 500 rows, 6 s for 2,000), and it runs before the timing.
    it(`take remark's plugin about four times as long`, GROWTH_CHECK, () => {
      const toHast = unified()
        .use(remarkParse)
        .use(remarkGfm)
        .use(remarkRehype);
      const transform = unified().use(rehypeDataTables);
      const time = (input: string): number => {
        const tree = toHast.runSync(toHast.parse(input));
        const file = new VFile(input);
        const trees = [0, 1, 2, 3, 4].map((): Root => structuredClone(tree));
        return Math.min(
          ...trees.map((copy) => timed(() => transform.runSync(copy, file)))
        );
      };
      expect(
        time(tableOf(2000, arrows)) / time(tableOf(500, arrows))
      ).toBeLessThan(8);
    });

    // Sätteri's whole render: its visitors run inside it.
    it(`take Sätteri about four times as long`, GROWTH_CHECK, () => {
      expect(
        fastestSatteri(tableOf(8000, arrows)) /
          fastestSatteri(tableOf(2000, arrows))
      ).toBeLessThan(8);
    });
  });
});
