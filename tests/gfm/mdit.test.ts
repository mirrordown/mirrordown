import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { gfm } from "../../packages/mdit-gfm/src";
import { normalizeHtml } from "../utils/index.js";
import { cases, FILES } from "./cases.js";

const md = new MarkdownIt().use(gfm);

describe.each(FILES)("gfm/mdit: %s", (file) => {
  it.each(cases(file))("$name", ({ input, expected }) => {
    expect(normalizeHtml(md.render(input))).toBe(expected);
  });
});
