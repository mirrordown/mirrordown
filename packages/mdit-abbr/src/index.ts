// The `env` casts are reviewed: markdown-it types its values as unknown.
/* oxlint-disable typescript/no-unsafe-type-assertion */
// Forked and modified from https://github.com/markdown-it/markdown-it-abbr/blob/master/index.mjs

import type {
  PluginSimple,
  RuleBlock,
  RuleCore,
  StateBlock,
  StateCore,
  Token
} from "@mirrordown/core/markdown-it";

// markdown-it 15 types the values in `env` as unknown; this plugin is the only one that writes `abbreviations`.
interface AbbrEnv {
  abbreviations?: Record<string, string>;
}

const ESCAPE_RE = /\\(?<escaped>.)/g;

const isText = (token: Token): boolean =>
  token.type === "text" || token.type === "text_special";

const abbrDefinition: RuleBlock = (
  state: StateBlock,
  startLine,
  _endLine,
  silent
) => {
  let labelEnd = -1;
  let pos = state.bMarks[startLine] + state.tShift[startLine];
  const max = state.eMarks[startLine];

  if (
    pos + 2 >= max ||
    state.src.charCodeAt(pos++) !== 42 /* * */ ||
    state.src.charCodeAt(pos++) !== 91 /* [ */
  ) {
    return false;
  }

  const labelStart = pos;

  while (pos < max) {
    const ch = state.src.charCodeAt(pos);
    if (ch === 91 /* [ */) return false;
    if (ch === 93 /* ] */) {
      labelEnd = pos;
      break;
    }
    if (ch === 92 /* \ */) pos++;
    pos++;
  }

  if (labelEnd < 0 || state.src.charCodeAt(labelEnd + 1) !== 58 /* : */) {
    return false;
  }

  const label = state.src
    .slice(labelStart, labelEnd)
    .replaceAll(ESCAPE_RE, "$<escaped>")
    .trim();
  const title = state.src.slice(labelEnd + 2, max).trim();

  // A blank term or a blank title is not a definition, and the space around either is not part of it, as in remark and Sätteri.
  if (label.length === 0 || title.length === 0) return false;
  // Asked only now: in silent mode the question is whether this line ends the paragraph above it, and a line with no term or no title is not a definition.
  if (silent) return true;

  // The `:` prefix, as in markdown-it-abbr, keeps a term from naming a member every object inherits: with `_`, the term `_proto__` became the key `__proto__` and was never stored.
  ((state.env as AbbrEnv).abbreviations ??= {})[`:${label}`] ??= title;
  state.line = startLine + 1;

  return true;
};

/** markdown-it plugin for abbreviations (`*[term]: definition`), rendering `<abbr>` elements. */
export const abbr: PluginSimple = (md) => {
  const { escapeRE, lib } = md.utils;

  const OTHER_CHARS = " \r\n$+<=>^`|~";
  const UNICODE_PUNCTUATION_REGEXP = lib.ucmicro.P.source;
  const UNICODE_SPACE_REGEXP = lib.ucmicro.Z.source;
  const WORDING_REGEXP_TEXT = `${UNICODE_PUNCTUATION_REGEXP}|${UNICODE_SPACE_REGEXP}|[${OTHER_CHARS.split("").map(escapeRE).join("")}]`;

  const abbrReplace: RuleCore = (state: StateCore) => {
    const { tokens } = state;
    const { abbreviations } = state.env as AbbrEnv;

    // No terms means an empty alternation, which matches the empty string at the same place forever.
    if (!abbreviations || Object.keys(abbreviations).length === 0) return;

    const abbreviationsRegExpText = Object.keys(abbreviations)
      .map((item) => item.slice(1))
      .toSorted((a, b) => b.length - a.length)
      .map(escapeRE)
      .join("|");

    const regexpSimple = new RegExp(`(?:${abbreviationsRegExpText})`);
    const regExp = new RegExp(
      `(^|${WORDING_REGEXP_TEXT})(${abbreviationsRegExpText})($|${WORDING_REGEXP_TEXT})`,
      "g"
    );

    const tokensLength = tokens.length;

    for (let i = 0; i < tokensLength; i++) {
      const token = tokens[i];

      if (token.type !== "inline") continue;

      let children = token.children!;

      // Text is scanned a run at a time. Until `text_join`, which runs after this rule, an escaped character or a character reference is a `text_special` token of its own, and it is a character of the word around it, not the edge of the text.
      for (let index = children.length - 1; index >= 0; index--) {
        if (!isText(children[index])) continue;

        const end = index + 1;
        while (index > 0 && isText(children[index - 1])) index--;
        const run = children.slice(index, end);
        const text = run.map((child) => child.content).join("");
        regExp.lastIndex = 0;

        if (!regexpSimple.test(text)) continue;

        const nodes: Token[] = [];
        // The run's tokens over `from` to `to` of its text. A piece of a `text_special` token stays one, so the typographer, which runs later, still leaves an escaped character alone.
        const pushText = (from: number, to: number): void => {
          let offset = 0;
          for (const child of run) {
            const start = Math.max(from, offset) - offset;
            const stop = Math.min(to, offset + child.content.length) - offset;
            offset += child.content.length;
            if (start >= stop) continue;
            const textToken = new state.Token(child.type, "", 0);
            textToken.content = child.content.slice(start, stop);
            textToken.info = child.info;
            textToken.markup = child.markup;
            nodes.push(textToken);
          }
        };
        let pos = 0;

        for (let match = regExp.exec(text); match; match = regExp.exec(text)) {
          const [, before, word, after] = match;
          const wordStart = match.index + before.length;

          pushText(pos, wordStart);

          const abbrOpenToken = new state.Token("abbr_open", "abbr", 1);
          abbrOpenToken.attrPush(["title", abbreviations[`:${word}`]]);
          nodes.push(abbrOpenToken);

          pushText(wordStart, wordStart + word.length);

          const abbrCloseToken = new state.Token("abbr_close", "abbr", -1);
          nodes.push(abbrCloseToken);

          regExp.lastIndex -= after.length;
          pos = regExp.lastIndex;
        }

        if (nodes.length === 0) continue;

        pushText(pos, text.length);

        children = [
          ...children.slice(0, index),
          ...nodes,
          ...children.slice(end)
        ];
        token.children = children;
      }
    }
  };

  md.block.ruler.before("reference", "abbr_definition", abbrDefinition, {
    alt: ["paragraph", "reference"]
  });
  md.core.ruler.after("linkify", "abbr_replace", abbrReplace);
};
