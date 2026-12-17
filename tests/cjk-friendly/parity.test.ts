import { describe, expect, it } from "vite-plus/test";
import { comparable } from "../utils/hostile.js";
import { commonMarkExamples, corpus } from "./cases.js";
import { asDel, markdownIt, remark, satteri } from "./engines.js";
import { SPAN_ALPHABET, generate } from "./generate.js";

// Our markdown-it against our remark on the inputs of the comparison with the reference packages, with GFM and Mirrordown's delimiter sets in both, as the presets have them. An input the two engines render differently without the plugin is set aside: that difference is theirs. Every other input must render alike with it, but for the differences pinned below, each of which the engines show without CJK text too. The CommonMark mode of both engines is covered by the fixtures.

const ASTRAL_PUNCTUATION = /^[\p{P}\p{S}]$/u;
const isAstralPunctuation = (character: string): boolean =>
  character.codePointAt(0)! > 0xff_ff && ASTRAL_PUNCTUATION.test(character);

const md = markdownIt();
const rm = remark();
const mdOff = markdownIt({ cjk: false });
const rmOff = remark({ cjk: false });

const asLetters = (text: string): string =>
  Array.from(text, (c) => (isAstralPunctuation(c) ? `ß` : c)).join(``);

describe.each([
  {
    inputs: `generated strings`,
    strings: generate(4000),
    changed: 50,
    closes: 17,
    crossing: []
  },
  {
    inputs: `generated strings with Mirrordown's delimiters`,
    strings: generate(4000, SPAN_ALPHABET),
    changed: 50,
    closes: 14,
    crossing: [`Ａ--.あ^~++--~`, `)Ａ++））(_++_`, `||字~_Ａ--(==||~`]
  },
  {
    inputs: `the specification's corpus`,
    strings: corpus().map(({ input }) => input),
    changed: 50,
    closes: 6,
    crossing: []
  },
  {
    inputs: `the CommonMark examples`,
    strings: commonMarkExamples().map(({ markdown }) => markdown),
    changed: 0,
    closes: 0,
    crossing: []
  }
])(
  "cjk-friendly parity on $inputs",
  ({ strings, changed, closes, crossing }) => {
    const compared = strings.filter(
      (input) => asDel(mdOff(input)) === rmOff(input)
    );
    const differ = compared.filter((input) => asDel(md(input)) !== rm(input));

    it("compares inputs the plugin changes", () => {
      expect(
        compared.filter((input) => rm(input) !== rmOff(input)).length
      ).toBeGreaterThanOrEqual(changed);
    });

    it("renders alike, but for the crossing spans pinned below", () => {
      expect(differ).toStrictEqual(crossing);
    });

    // Without the plugin, micromark's own emphasis and strikethrough read `🎉` as two code units, neither punctuation, where markdown-it reads one symbol; inputs that differ for that reason alone (markdown-it, given a letter there, renders what remark does) are set aside above. With the plugin, remark reads the whole character too, and they render alike.
    it("closes the differences that come from astral characters alone", () => {
      const astralOnly = strings.filter(
        (input) =>
          asDel(mdOff(input)) !== rmOff(input) &&
          Array.from(input).some(isAstralPunctuation) &&
          asDel(mdOff(asLetters(input))) === asLetters(rmOff(input))
      );
      expect(astralOnly.length).toBeGreaterThanOrEqual(closes);
      expect(
        astralOnly.filter((input) => asDel(md(input)) !== rm(input))
      ).toStrictEqual([]);
    });
  }
);

// Sätteri against each of the other two, on the same inputs, with GFM, subscript, superscript and Mirrordown's delimiter plugins, as its preset has them. An input Sätteri and the other engine render differently with the rule off is set aside, as above.
const sat = satteri();
const satOff = satteri({ cjk: false });
const others = [
  [`remark`, rm, rmOff],
  [
    `markdown-it`,
    (input: string) => asDel(md(input)),
    (input: string) => asDel(mdOff(input))
  ]
] as const;

// Two causes are left, neither the rule's. Sätteri's subscript closes after any character but whitespace (`a~a.~a` is a subscript there, text in the other two, pinned in `sub/sat.test.ts`), so where the rule lets a `~` open beside CJK text or after an ideographic variation selector, or keeps a `~` after punctuation and a variation selector from closing, Sätteri pairs it where the others do not. And Sätteri, like remark, builds `==`, `++`, `--` and `||` after its parser has paired `~` and `_`, so the three spans that cross one render as in remark, not as in markdown-it (pinned above).
const SUBSCRIPT_CLOSES = {
  generated: [`字~.“~󠄀𠮷~`],
  spans: [`a󠄀~*~a.==*。`, `~（ ^a“︀~︁--`]
};
const CROSSING = [`Ａ--.あ^~++--~`, `)Ａ++））(_++_`, `||字~_Ａ--(==||~`];

describe.each([
  {
    inputs: `generated strings`,
    strings: generate(4000),
    changed: 50,
    differ: {
      remark: SUBSCRIPT_CLOSES.generated,
      "markdown-it": SUBSCRIPT_CLOSES.generated
    }
  },
  {
    inputs: `generated strings with Mirrordown's delimiters`,
    strings: generate(4000, SPAN_ALPHABET),
    changed: 50,
    differ: {
      remark: SUBSCRIPT_CLOSES.spans,
      "markdown-it": [...CROSSING, ...SUBSCRIPT_CLOSES.spans]
    }
  },
  {
    inputs: `the specification's corpus`,
    strings: corpus().map(({ input }) => input),
    changed: 50,
    differ: { remark: [], "markdown-it": [] }
  },
  {
    inputs: `the CommonMark examples`,
    strings: commonMarkExamples().map(({ markdown }) => markdown),
    changed: 0,
    differ: { remark: [], "markdown-it": [] }
  }
])(
  "cjk-friendly parity in Sätteri on $inputs",
  ({ strings, changed, differ }) => {
    it("compares inputs the rule changes", () => {
      expect(
        strings.filter((input) => sat(input) !== satOff(input)).length
      ).toBeGreaterThanOrEqual(changed);
    });

    it.each(others)(
      "renders what %s does, but for the pinned strings",
      (name, on, off) => {
        const compared = strings.filter(
          (input) => satOff(input) === off(input)
        );
        expect(
          compared.filter((input) => sat(input) !== on(input)).toSorted()
        ).toStrictEqual(differ[name].toSorted());
      }
    );
  }
);

// The three strings pinned above, with the CJK text that lets a run flank replaced by a space or a letter, and no plugin: the engines differ there already. remark builds `==`, `++`, `--` and `||` after micromark has paired `~` and `_`, so a span of ours cannot cross one of micromark's, while markdown-it pairs all of them in one list.
describe("cjk-friendly parity: spans that cross a micromark construct", () => {
  it.each([` --.a^~++--~`, `) ++))(_++_`, `||a ~_A--(==||~`])(
    "differ without the plugin: %s",
    (input) => {
      expect(asDel(mdOff(input))).not.toBe(rmOff(input));
    }
  );
});

// markdown-it turns every line ending into `\n`, remark keeps `\r`; neither is the plugin's.
describe("cjk-friendly parity: line endings", () => {
  it.each([`\r\n`, `\r`])("reads %j as a line ending", (ending) => {
    const input = `**テスト。**テスト${ending}==次。==です${ending}${ending}~~削除。~~テスト`;
    const html = remark()(input);
    expect(html).toContain(`<strong>テスト。</strong>`);
    expect(html).toContain(`<mark>次。</mark>`);
    expect(html).toContain(`<del>削除。</del>`);
    expect(comparable(asDel(markdownIt()(input)))).toBe(comparable(html));
    expect(comparable(satteri()(input))).toBe(comparable(html));
  });
});
