import { describe, expect, it } from "vite-plus/test";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { normalizeHtml } from "../utils/index.js";
import { cases, FILES } from "./cases.js";

// remark-gfm is the reference markdown-it is held to, configured as the remark preset configures it: single-tilde strikethrough off, so `~sub~` stays subscript.
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm, { singleTilde: false })
  .use(remarkRehype)
  .use(rehypeStringify);

describe.each(FILES)("gfm/remd: %s", (file) => {
  it.each(cases(file))("$name", ({ input, expected }) => {
    expect(normalizeHtml(String(processor.processSync(input)))).toBe(expected);
  });
});
