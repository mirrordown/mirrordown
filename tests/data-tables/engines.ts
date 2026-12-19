import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import type { DataTablesOptions } from "../../packages/core/src";
import { dataTables } from "../../packages/mdit-data-tables/src";
import { rehypeDataTables } from "../../packages/remd-data-tables/src";
import { satteriDataTables } from "../../packages/sat-data-tables/src";
import { comparable } from "../utils/hostile.js";
import { normalizeHtml } from "../utils/index.js";

// Each engine with the plugin alone and GFM tables on (remark needs remark-gfm for them, Sätteri its `gfm` feature), returning HTML in the form the fixtures compare: line endings unified (a CR in a cell's text is the engine's to keep) and normalized as every suite normalizes.
export const markdownIt = (
  options?: DataTablesOptions
): ((input: string) => string) => {
  const md = new MarkdownIt().use(dataTables, options);
  return (input) => normalizeHtml(comparable(md.render(input)));
};

export const remark = (
  options?: DataTablesOptions
): ((input: string) => string) => {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeDataTables, options)
    .use(rehypeStringify);
  return (input) =>
    normalizeHtml(comparable(String(processor.processSync(input))));
};

export const satteri =
  (options?: DataTablesOptions): ((input: string) => string) =>
  (input) =>
    normalizeHtml(
      comparable(
        markdownToHtml(input, {
          features: { gfm: true, frontmatter: false, smartPunctuation: false },
          hastPlugins: [satteriDataTables(options)]
        }).html
      )
    );

export const engines = [
  [`markdown-it`, markdownIt],
  [`remark`, remark],
  [`sätteri`, satteri]
] as const;
