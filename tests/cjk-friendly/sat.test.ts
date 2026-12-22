import { describe, expect, it } from "vite-plus/test";
import { markdownToHtml } from "satteri";
import { satteriDel } from "../../packages/sat-del/src";
import { satteriIns } from "../../packages/sat-ins/src";
import { satteriMark } from "../../packages/sat-mark/src";
import { satteriSpoiler } from "../../packages/sat-spoiler/src";
import { normalizeHtml } from "../utils/index.js";
import { SPEC, SPEC_GFM, cases } from "./cases.js";
import { satteri } from "./engines.js";

// Sätteri has the rule in its parser, as its `cjkFriendlyEmphasis` feature, so there is no Mirrordown package for it: these tests hold that feature, and the Mirrordown delimiter plugins that follow it, to the fixtures markdown-it and remark render.

describe("cjk-friendly/sat", () => {
  // The rule does not depend on GFM, so the CommonMark cases hold with GFM on and off.
  const commonMark = satteri({ gfm: false });
  const gfm = satteri();
  // The corpus is about emphasis and strikethrough alone, so its expected HTML was made without Mirrordown's delimiter sets (`~one~` stays text). Without them, Sätteri's subscript is off too; with it on, a `~~` run closes after any character but whitespace (pinned below), so the GFM cases, which are about strikethrough, run without it as well.
  const corpus = satteri({ spans: false });

  it.each(cases(`cjk-friendly`))("$name", ({ input, expected }) => {
    expect(commonMark(input)).toBe(expected);
    expect(gfm(input)).toBe(expected);
  });

  it.each(cases(`cjk-friendly-gfm`))("gfm: $name", ({ input, expected }) => {
    expect(corpus(input)).toBe(expected);
  });

  // The cases kept per engine are remark's where Sätteri renders what remark does: its runs of three or more tildes, and GFM's bare URLs.
  const own = cases(`spec-sat-gfm`);
  const ownNames = new Set(own.map(({ name }) => name));
  it.each(
    [...SPEC, ...SPEC_GFM, `spec-remd`]
      .flatMap(cases)
      .filter(({ name }) => !ownNames.has(name))
  )("corpus: $name", ({ input, expected }) => {
    expect(corpus(input)).toBe(expected);
  });

  // Sätteri's GFM strikes a single tilde and has no switch for it, where markdown-it has no single-tilde strikethrough and remark-gfm runs with `singleTilde: false`, as in the presets. The rule plays no part: these render the same with it off. The presets turn subscript on, which takes `~x~` in all three engines.
  it.each(own)("corpus, Sätteri's own: $name", ({ input, expected }) => {
    expect(corpus(input)).toBe(expected);
    expect(satteri({ spans: false, cjk: false })(input)).toBe(expected);
  });

  // An engine difference that is not the rule's: with subscript on, Sätteri lets a `~~` run close after any character but whitespace, as its `~` does, where markdown-it, remark and Sätteri's GFM alone need a right-flanking run. The two strings of the GFM fixture it reaches strike through here, with the rule on or off.
  it.each([
    [`~~a.~~b and ~~a~~b`, `<p><del>a.</del>b and <del>a</del>b</p>`],
    [`🎉~~"a"~~ and a~~a𝜵~~a`, `<p>🎉<del>"a"</del> and a<del>a𝜵</del>a</p>`]
  ])(
    "closes `~~` after punctuation before a letter with subscript on: %s",
    (input, expected) => {
      expect(gfm(input)).toBe(expected);
      expect(satteri({ cjk: false })(input)).toBe(expected);
    }
  );

  // A variation selector belongs to the character before it. Sätteri reads a NUL as U+FFFD, a symbol, as markdown-it does, so the selector makes punctuation and the run opens before `"`; remark keeps the NUL apart and reads the selector as following nothing (pinned in its test).
  it("reads the character before a variation selector after a NUL as U+FFFD", () => {
    expect(corpus(`a\0︀**"b"**`)).toBe(`<p>a�︀<strong>"b"</strong></p>`);
  });
});

// Mirrordown's delimiters follow the document's feature, as Sätteri's own `*` and `~~` do: both flank by the rule, or neither.
describe("cjk-friendly/sat: Mirrordown's delimiters", () => {
  const plugins = [satteriDel(), satteriIns(), satteriMark(), satteriSpoiler()];
  const render = (input: string, cjkFriendlyEmphasis?: boolean): string =>
    normalizeHtml(
      markdownToHtml(input, {
        features: {
          frontmatter: false,
          smartPunctuation: false,
          ...(cjkFriendlyEmphasis === undefined ? {} : { cjkFriendlyEmphasis })
        },
        mdastPlugins: plugins
      }).html
    );

  it.each([
    [`==強調。==テスト`, `<mark>強調。</mark>テスト`],
    [`++追加。++テスト`, `<ins>追加。</ins>テスト`],
    [`--削除。--テスト`, `<del>削除。</del>テスト`],
    [`**強調。**テスト`, `<strong>強調。</strong>テスト`]
  ])("flank by the rule with the feature on: %s", (input, html) => {
    expect(render(input, true)).toBe(`<p>${html}</p>`);
    expect(render(input, false)).toBe(`<p>${input}</p>`);
  });

  it("keep CommonMark's rule when the feature is not set", () => {
    expect(render(`==強調。==テスト **強調。**テスト`)).toBe(
      `<p>==強調。==テスト **強調。**テスト</p>`
    );
  });

  it("flank a spoiler by the rule with the feature on", () => {
    expect(render(`||ネタバレ。||テスト`, true)).toContain(
      `<span class="markdown-spoiler-content">ネタバレ。</span></label>テスト`
    );
    expect(render(`||ネタバレ。||テスト`, false)).toBe(
      `<p>||ネタバレ。||テスト</p>`
    );
  });
});
