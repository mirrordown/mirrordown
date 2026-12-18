import { describe, expect, it } from "vite-plus/test";
import { engines } from "../presets/engines.js";

// A span plugin (mark, ins, spoiler, kbd) rebuilds the text of the paragraph it finds a span in. The nodes it builds keep their place by line, which is what recognition reads to tell that the line after a step body or tab panel is written without its `>`: the block there goes on the group, as in markdown-it, not on the body's last paragraph.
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
    [`% e\n> \\==s== ==t==\n{.k}`, `<div class="markdown-tabs k"`],
    [`% e\n> [[a]] b\n{.k}`, `<div class="markdown-tabs k"`],
    [`@1. e\n> a [[b]]\n{.k}`, `<ol class="markdown-steps k"`]
  ])("%j", (input, group) => {
    const expected = mdit(input);
    expect(expected.startsWith(group)).toBe(true);
    for (const [, make] of others) expect(make(options)(input)).toBe(expected);
  });
});

// Rebuilt twice, by one span plugin and then another, a text that starts with a line ending keeps the line after it: the header written there starts its group, as in markdown-it.
describe("a header on the line after a span, against another span", () => {
  it.each([
    [`--O--\n@1.==O==`, `<p><del>O</del></p><ol class="markdown-steps">`],
    [`==O==\n% ++a++`, `<p><mark>O</mark></p><div class="markdown-tabs"`]
  ])("%j", (input, start) => {
    const expected = mdit(input);
    expect(expected.startsWith(start)).toBe(true);
    for (const [, make] of others) expect(make(options)(input)).toBe(expected);
  });
});

// A span built inside one text, as most are, is placed by that text's lines: a caption line ending with one is still found when a header on the next line cuts the paragraph it is in.
describe("a caption ending in a span, then a header on the next line", () => {
  it.each([
    [
      `p\n~: ==a==\n% b`,
      `<figure class="markdown-caption"><p>p</p><figcaption><mark>a</mark></figcaption></figure><div class="markdown-tabs"`
    ],
    [
      `p\n~: c [[a]]\n@1. b`,
      `<figure class="markdown-caption"><p>p</p><figcaption>c <kbd>a</kbd></figcaption></figure><ol class="markdown-steps">`
    ],
    [
      `> p\n> ~: ++a++\n> % b`,
      `<blockquote><figure class="markdown-caption"><p>p</p><figcaption><ins>a</ins></figcaption></figure><div class="markdown-tabs"`
    ]
  ])("%j", (input, start) => {
    const expected = mdit(input);
    expect(expected.startsWith(start)).toBe(true);
    for (const [, make] of others) expect(make(options)(input)).toBe(expected);
  });
});
