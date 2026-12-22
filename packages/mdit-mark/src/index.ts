import type {
  Delimiter,
  MarkdownIt as MDit,
  StateInline,
  Token
} from "@mirrordown/core/markdown-it";
import { createHighlightMarkers, type MarkOptions } from "@mirrordown/core";

export type { MarkOptions };

// A pair nested deeper than this stays text, as in the remark and Sätteri plugins (the scan in `@mirrordown/core`): Sätteri rejects a document whose content nests deeper than 128 levels, and markdown-it's own `maxNesting` is 100.
const MAX_DEPTH = 100;

const postProcess = (state: StateInline, delimiters: Delimiter[]): void => {
  let token: Token;
  const loneMarkers: number[] = [];
  const max = delimiters.length;
  // The closers of the pairs around the current delimiter, innermost last.
  const around: number[] = [];

  for (let i = 0; i < max; i++) {
    const startDelim = delimiters[i];

    if (startDelim.marker !== 0x3d /* = */) {
      continue;
    }

    if (startDelim.end === -1) {
      continue;
    }

    while (around.length && around.at(-1)! < i) {
      around.pop();
    }

    if (around.length >= MAX_DEPTH) {
      continue;
    }

    around.push(startDelim.end);

    const endDelim = delimiters[startDelim.end];

    token = state.tokens[startDelim.token];
    token.type = `mark_open`;
    token.tag = `mark`;
    token.nesting = 1;
    token.markup = `==`;
    token.content = ``;

    token = state.tokens[endDelim.token];
    token.type = `mark_close`;
    token.tag = `mark`;
    token.nesting = -1;
    token.markup = `==`;
    token.content = ``;

    if (
      state.tokens[endDelim.token - 1].type === `text` &&
      state.tokens[endDelim.token - 1].content === `=`
    ) {
      loneMarkers.push(endDelim.token - 1);
    }
  }

  // odd-length delimiter sequences leave a lone marker that must move after mark_close tags
  while (loneMarkers.length) {
    const i = loneMarkers.pop()!;
    let j = i + 1;

    while (j < state.tokens.length && state.tokens[j].type === `mark_close`) {
      j++;
    }

    j--;

    if (i !== j) {
      token = state.tokens[j];
      state.tokens[j] = state.tokens[i];
      state.tokens[i] = token;
    }
  }
};

// The tokens of a description, as markdown-it holds them in an image token's children.
interface DescriptionToken {
  type: string;
  children: DescriptionToken[] | null;
}

// markdown-it writes an image's alt from the text tokens of its description, and its `text_join`, which makes the token of an escaped character or a character reference text, does not reach into a description: `![\==a==](x)` lost the escaped `=`. They are made text there too, as remark and Sätteri keep them, so an escaped marker stays in the alt. After `text_join`, no such token is left outside a description.
const joinDescriptions = (tokens: DescriptionToken[] | null): void => {
  for (const token of tokens ?? []) {
    if (token.type === `text_special`) {
      token.type = `text`;
    } else {
      joinDescriptions(token.children);
    }
  }
};

/** markdown-it plugin for `==highlight==` syntax, rendering `<mark>` elements. A highlight that starts with a marker emoji names a variant in `data-highlight`: a colour emoji is removed (`==🔴text==` renders `<mark data-highlight="red">text</mark>`), a label's is kept (`==🐛 Bug==` renders `<mark data-highlight="bug">🐛 Bug</mark>`). `options.markers` adds, renames and turns off markers. */
export function mark(md: MDit, options: MarkOptions = {}): void {
  const markers = createHighlightMarkers(options);

  md.inline.ruler.before(`emphasis`, `mark`, (state, silent) => {
    const marker = state.src.charCodeAt(state.pos);

    if (silent) {
      return false;
    }

    if (marker !== 0x3d /* = */) {
      return false;
    }

    const scanned = state.scanDelims(state.pos, true);
    let len = scanned.length;
    const ch = String.fromCharCode(marker);

    if (len < 2) {
      return false;
    }

    if (len % 2) {
      const token = state.push(`text`, ``, 0);
      token.content = ch;
      len--;
    }

    for (let i = 0; i < len; i += 2) {
      const token = state.push(`text`, ``, 0);
      token.content = ch + ch;

      if (!scanned.can_open && !scanned.can_close) {
        continue;
      }

      state.delimiters.push({
        marker,
        length: 0, // disable "rule of 3" length checks meant for emphasis
        jump: i / 2, // 1 delimiter = 2 characters
        token: state.tokens.length - 1,
        end: -1,
        open: scanned.can_open,
        close: scanned.can_close
      });
    }

    state.pos += scanned.length;

    return true;
  });

  md.inline.ruler2.before(`emphasis`, `mark`, (state) => {
    const tokens_meta = state.tokens_meta;
    const max = state.tokens_meta.length;

    postProcess(state, state.delimiters);

    for (let curr = 0; curr < max; curr++) {
      if (tokens_meta[curr]?.delimiters) {
        postProcess(state, tokens_meta[curr]?.delimiters ?? []);
      }
    }

    return true;
  });

  // A highlight's marker, read once every delimiter rule has run and adjacent text has been joined, so the token after `mark_open` is the highlight's first child as it renders. A character reference is still its own `text_special` token here (markdown-it joins those in later, in `text_join`), so a marker written as one is not plain text and names nothing, as in remark and Sätteri. It runs before attrs, a core rule, so a `data-highlight` written in an attribute block replaces this one.
  md.inline.ruler2.after(`fragments_join`, `mark_variant`, (state) => {
    const { tokens } = state;
    // An emptied text token is dropped, as remark and Sätteri drop the emptied node, so the highlight is as empty to a later plugin as it renders. The list is compacted in one pass, as `fragments_join` does: removing each token on its own is quadratic on a line of many highlights.
    let kept = 0;
    let previous: Token | undefined;
    for (const token of tokens) {
      const split =
        previous?.type === `mark_open` && token.type === `text`
          ? markers.split(token.content)
          : undefined;
      if (split) {
        previous?.attrSet(`data-highlight`, split.variant);
        token.content = split.rest;
      }
      if (!split || split.rest) tokens[kept++] = token;
      previous = token;
    }
    tokens.length = kept;
    return true;
  });

  md.core.ruler.after(`text_join`, `image_text_join`, (state) => {
    joinDescriptions(state.tokens);
  });
}
