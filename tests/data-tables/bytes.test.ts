import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { dataTables } from "../../packages/mdit-data-tables/src";
import { rehypeDataTables } from "../../packages/remd-data-tables/src";
import { satteriDataTables } from "../../packages/sat-data-tables/src";
import { comparable } from "../utils/hostile.js";

// The fixtures compare HTML with the whitespace between tags folded away. The frame's own line breaks are the plugins' to write, so here they are compared as written: a page styled on one engine's output looks the same on another's.
const TABLE = `| Name | Time ⬇️ |\n| --- | --- |\n| a | 5 ms |\n| b | — |\n| c | 2 s |`;

const raw = [
  [
    `markdown-it`,
    (input: string) => new MarkdownIt().use(dataTables).render(input)
  ],
  [
    `remark`,
    (input: string) =>
      String(
        unified()
          .use(remarkParse)
          .use(remarkGfm)
          .use(remarkRehype)
          .use(rehypeDataTables)
          .use(rehypeStringify)
          .processSync(input)
      )
  ],
  [
    `sätteri`,
    (input: string) =>
      markdownToHtml(input, {
        features: { gfm: true },
        hastPlugins: [satteriDataTables()]
      }).html
  ]
] as const;

// Only the end of the document differs: remark writes no final line break.
const rendered = (input: string): string[] =>
  raw.map(([, render]) => comparable(render(input)).replace(/\n$/, ``));

describe(`the frame's bytes`, () => {
  it.each([
    [`alone`, TABLE],
    [`between paragraphs`, `before\n\n${TABLE}\n\nafter`],
    [`in a blockquote`, TABLE.replaceAll(/^/gm, `> `)],
    [`in a list`, `- item\n\n${TABLE.replaceAll(/^/gm, `  `)}`]
  ])(`are the same in every engine, %s`, (_, input) => {
    const [first, ...others] = rendered(input);
    expect(first).toContain(
      `<div class="markdown-data-table">\n<div class="markdown-data-table-scroll" role="region" tabindex="0" aria-label="Data table">\n<table>`
    );
    expect(first).toContain(
      `</table>\n</div>\n<div class="markdown-data-table-legend" aria-hidden="true">`
    );
    for (const other of others) expect(other).toBe(first);
  });
});

// Each engine writes a column's alignment its own way (markdown-it and Sätteri as a style, remark as `align`); in every one, an aligned column keeps the author's alignment and is not marked numeric.
describe(`an aligned column`, () => {
  it.each(raw)(`%s leaves it to the author`, (_, render) => {
    const html = render(
      `| Name | Time ⬇️ | Runs |\n| --- | ---: | --- |\n| a | 5 ms | 1 |\n| b | — | 2 |\n| c | 2 s | 3 |`
    );
    expect(html).toMatch(
      /<th [^>]*text-align[^>]*>Time|<th align="right">Time/u
    );
    expect(html).not.toMatch(/data-numeric="">Time/u);
    expect(html).toContain(`<th data-numeric="">Runs</th>`);
    expect(html).toMatch(/<td[^>]* data-missing="">—<\/td>/u);
  });
});
