import { describe, expect, it } from "vite-plus/test";
import { SPEC, SPEC_GFM, cases } from "./cases.js";
import { asDel, markdownIt } from "./engines.js";

describe("cjk-friendly/mdit", () => {
  // The rule does not depend on GFM, so the CommonMark cases hold with strikethrough on and off.
  const commonMark = markdownIt({ gfm: false });
  const gfm = markdownIt();
  // The corpus is about emphasis and strikethrough alone, so its expected HTML was made without Mirrordown's delimiter sets (`~one~` stays text).
  const corpus = markdownIt({ spans: false });

  it.each(cases(`cjk-friendly`))("$name", ({ input, expected }) => {
    expect(commonMark(input)).toBe(expected);
    expect(asDel(gfm(input))).toBe(expected);
  });

  it.each(cases(`cjk-friendly-gfm`))("gfm: $name", ({ input, expected }) => {
    expect(asDel(gfm(input))).toBe(expected);
  });

  it.each([...SPEC, ...SPEC_GFM].flatMap(cases))(
    "corpus: $name",
    ({ input, expected }) => {
      expect(asDel(corpus(input))).toBe(expected);
    }
  );

  // The corpus cases the two engines render differently without the plugin too: markdown-it's runs of three or more tildes, and GFM's bare URLs, which this markdown-it has none of (it runs without mdit-gfm, as the corpus's markdown-it did).
  it.each(cases(`spec-mdit`))(
    "corpus, markdown-it's own: $name",
    ({ input, expected }) => {
      expect(corpus(input)).toBe(expected);
    }
  );

  // A variation selector belongs to the character before it. markdown-it reads that character in its source, where a NUL is already U+FFFD, a symbol, so the selector makes punctuation and the run opens before `"`; micromark keeps a NUL apart from the text around it, and remark reads the selector as following nothing (as markdown-it-cjk-friendly and remark-cjk-friendly differ in the same way).
  it("reads the character before a variation selector after a NUL as U+FFFD", () => {
    expect(corpus(`a\0︀**"b"**`)).toBe(`<p>a�︀<strong>"b"</strong></p>`);
  });
});
