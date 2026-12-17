import { describe, expect, it } from "vite-plus/test";
import { markdownToHtml } from "satteri";
import { normalizeHtml } from "../utils/index.js";
import { cases, FILES } from "./cases.js";

// Sätteri reads GFM in its parser, so there is no sat-gfm package: these fixtures check that its `gfm` feature renders what remark-gfm and mdit-gfm do.
const render = (input: string): string =>
  normalizeHtml(markdownToHtml(input, { features: { gfm: true } }).html);

describe.each(FILES)("gfm/sat: %s", (file) => {
  it.each(cases(file))("$name", ({ input, expected }) => {
    expect(render(input)).toBe(expected);
  });
});
