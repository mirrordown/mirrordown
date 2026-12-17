// Generated inputs for the comparison with remark-gfm and Sätteri: documents built from pieces that provoke every rule of a bare URL or a footnote, set among random surroundings. The generator is seeded, so a failing string can be replayed.

/** mulberry32: a small seeded generator, the same sequence on every platform. */
const random = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
};

/** What comes around a link or a reference: other inline syntax, brackets, punctuation, line breaks, and characters outside ASCII. */
const SURROUNDINGS: readonly string[] = [
  ` `,
  ` `,
  `x`,
  `\n`,
  `*`,
  `_`,
  `~~`,
  `~~~`,
  `[`,
  `]`,
  `](u)`,
  `![`,
  "`",
  `<`,
  `>`,
  `(`,
  `)`,
  `"`,
  `'`,
  `-`,
  `/`,
  `\\`,
  `&amp;`,
  `&copy`,
  `日`,
  `。`,
  `🎉`,
  `#`,
  `|`,
  `\t`
];

/** The pieces a bare URL or an email address is made of, and the characters that end one or are trimmed from it. */
const URL_PIECES: readonly string[] = [
  `www.`,
  `www.`,
  `http://`,
  `https://`,
  `HTTPS://`,
  `ftp://`,
  `mailto:`,
  `xmpp:`,
  `@`,
  `@`,
  `a`,
  `a`,
  `b-c`,
  `.`,
  `.`,
  `com`,
  `_`,
  `+`,
  `/`,
  `/`,
  `(`,
  `)`,
  `?`,
  `&`,
  `;`,
  `amp`,
  `!`,
  `,`,
  `:`,
  `*`,
  `~`,
  `]`,
  `%2`,
  `日本`,
  `1`
];

/** The pieces a footnote is made of: references, definitions with their markers and continuations, and the containers they can sit in. A link reference definition is left out: markdown-it reads one as a block of its own and micromark as the start of a paragraph, so the lines after one differ without this plugin; the fixtures hold the cases where a footnote definition meets one. */
const FOOTNOTE_PIECES: readonly string[] = [
  `[^a]`,
  `[^a]`,
  `[^A]`,
  `[^b]`,
  `[^1]`,
  `[^a]: `,
  `[^a]: `,
  `[^b]:`,
  `[^1]: `,
  `[^A]: `,
  `\n[^a]: `,
  `\n[^b]: `,
  `[^x y]`,
  `[^]`,
  `[^\\]]`,
  `[^\\]]: `,
  `[^é]`,
  `[^é]: `,
  `[^`,
  `^`,
  `]:`,
  `\n`,
  `\n`,
  `\n\n`,
  `\n    `,
  `\n  `,
  `\n> `,
  `> `,
  `\n- `,
  `- `,
  `# `,
  `    `,
  "```",
  `text`,
  `[l]`,
  `(u)`
];

/** The seed every comparison uses. */
export const SEED = 20_261_217;

const generate = (
  pieces: readonly string[],
  count: number,
  seed: number,
  maxLength: number
): string[] => {
  const next = random(seed);
  const pick = (list: readonly string[]): string =>
    list[Math.floor(next() * list.length)] ?? ``;
  return Array.from({ length: count }, () => {
    const length = 1 + Math.floor(next() * maxLength);
    return Array.from({ length }, () =>
      next() < 0.7 ? pick(pieces) : pick(SURROUNDINGS)
    ).join(``);
  });
};

/** `count` documents that hold bare URLs and email addresses among random surroundings. */
export const urls = (count: number, seed = SEED): string[] =>
  generate(URL_PIECES, count, seed, 12);

/** `count` documents that hold footnote references and definitions among random surroundings. */
export const footnotes = (count: number, seed = SEED): string[] =>
  generate(FOOTNOTE_PIECES, count, seed, 14);
