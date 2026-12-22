import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { defineMdastPlugin, markdownToHtml } from "satteri";
import { satteriCjkBreaks } from "../../packages/sat-cjk-breaks/src";
import { satteriTabs } from "../../packages/sat-tabs/src";
import { comparable } from "../utils/hostile.js";
import { normalizeHtml, parseFixture } from "../utils/index.js";
import { withLineEndings } from "./line-endings.js";

const dir = import.meta.dirname;
const read = (path: string) => readFileSync(join(dir, path), "utf8");

const cases = withLineEndings(
  parseFixture(
    read("fixtures/cjk-breaks-commonmark.md"),
    read("expected/cjk-breaks-commonmark.html")
  )
);

const render = (input: string): string =>
  normalizeHtml(
    comparable(
      markdownToHtml(input, {
        features: { gfm: false, frontmatter: false, smartPunctuation: false },
        mdastPlugins: [satteriCjkBreaks()]
      }).html
    )
  );

describe("cjk-breaks/sat", () => {
  it.each(cases)("cjk-breaks (sätteri): $name", ({ input, expected }) => {
    expect(render(input)).toBe(expected);
  });
});

// A hast-rendered container a plugin built in place of each top-level paragraph, holding the paragraph's own inline content: text that no block of mdast's holds.
const boxes = () =>
  defineMdastPlugin({
    name: `boxes`,
    paragraph(node, ctx) {
      if (ctx.parent(node)?.type !== `root`) return;
      ctx.replaceNode(node, {
        type: `box`,
        data: { hName: `div` },
        children: node.children
      });
    }
  });

describe("cjk-breaks/sat: the part of the tree read", () => {
  // The plugin reads the outermost block of mdast's around a wide character, not the whole tree: a tabs group is a node the tabs plugin built, and the paragraph in its panel is the block a break there is decided in.
  it("removes a break in a block inside a node a plugin built", () => {
    const { html } = markdownToHtml(`% 一\n> 本\n> 文\n`, {
      mdastPlugins: [satteriTabs(), satteriCjkBreaks()]
    });
    expect(html).toContain(`<p>本文</p>`);
  });

  // Without a block of mdast's around the text, a node a plugin built may be inline markup the characters are read through, so the whole tree is read.
  it("removes a break in text no block of mdast's holds", () => {
    const { html } = markdownToHtml(`本\n文\n`, {
      mdastPlugins: [boxes, satteriCjkBreaks()]
    });
    expect(normalizeHtml(html)).toBe(`<div>本文</div>`);
  });
});
