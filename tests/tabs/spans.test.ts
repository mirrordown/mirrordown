import { describe, expect, it } from "vite-plus/test";
import { engines } from "../presets/engines.js";

// A span plugin (mark, ins, spoiler) rebuilds the text of the paragraph it finds a span in. The nodes it builds keep their place by line, which is what recognition reads to tell that the line after a step body or tab panel is written without its `>`: the block there goes on the group, as in markdown-it, not on the body's last paragraph.
const options = {
  slug: false,
  autolinkHeadings: false,
  sectionize: false
} as const;
const [[, mditMake], ...others] = engines;
const mdit = mditMake(options);

describe("a span ending a panel or body, then a block on the next line", () => {
  it.each([
    [`% e\n> ==s==\n{.k}`, `<div class="markdown-tabs k"`],
    [`% e\n> a ++s++ b\n{.k}`, `<div class="markdown-tabs k"`],
    [`% e\n> x\n> ||s||\n{.k}`, `<div class="markdown-tabs k"`],
    [`@1. e\n> ==s==\n{.k}`, `<ol class="markdown-steps k"`],
    [`% e\n> \\==s== ==t==\n{.k}`, `<div class="markdown-tabs k"`]
  ])("%j", (input, group) => {
    const expected = mdit(input);
    expect(expected.startsWith(group)).toBe(true);
    for (const [, make] of others) expect(make(options)(input)).toBe(expected);
  });
});
