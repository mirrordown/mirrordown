import type {
  Delimiter,
  MarkdownIt as MDit,
  StateInline
} from "@mirrordown/core/markdown-it";

// A pair nested deeper than this stays text, as in the remark and Sätteri plugins: Sätteri rejects a document whose content nests deeper than 128 levels, and a spoiler is two levels there (the label and the content span).
const MAX_DEPTH = 50;

// The revealed content is a following sibling of the checkbox so CSS's
// `:checked ~ .content` combinator can reach it. Order matters: <input> must
// precede the <span>, or the reveal never fires.
const OPEN_HTML =
  `<label class="markdown-spoiler">` +
  `<input type="checkbox" class="markdown-spoiler-toggle" aria-label="spoiler">` +
  `<span class="markdown-spoiler-content">`;
const CLOSE_HTML = `</span></label>`;

// markdown-it's built-in `text` rule greedily consumes runs of non-terminator
// characters, and `|` is NOT in its default terminator set (unlike `=`, `~`,
// `^`, `+` used by the other sigil plugins). Without a break at `|`, the text
// rule swallows `||spoiler||` whole and our inline rule never runs. Re-implement
// `text` (the documented "alternative implementation" from markdown-it) with `|`
// appended to the terminator set — changing only where text runs break, not how
// any other character is handled.
// The list is a hand copy of markdown-it's `isTerminatorChar` plus `|`; tests/spoiler/mdit.test.ts fails if the two drift apart. `ruler.at` replaces the rule for the whole instance, so a plugin that replaces `text` after this one silently turns spoilers off.
const TERMINATOR_RE = /[\n!#$%&*+\-:<=>@[\\\]^_`{}~|]/;

const textWithPipeTerminator = (
  state: { src: string; pos: number; pending: string; posMax: number },
  silent: boolean
): boolean => {
  const pos = state.pos;
  // Nothing left to consume. Must return false (not true) — a `true` return that doesn't advance state.pos violates markdown-it's rule contract and can hang the inline parser when another rule probes at the boundary by calling skipToken at posMax (mdit-sub once did; it no longer scans ahead). The core text rule returns false here too.
  if (pos >= state.posMax) return false;
  const slice = state.src.slice(pos, state.posMax);
  const idx = slice.search(TERMINATOR_RE);

  // first char is a terminator -> empty text, let other rules try
  if (idx === 0) return false;

  // no terminator before posMax -> text till the end of the inline span
  if (idx < 0) {
    if (!silent) state.pending += slice;
    state.pos = state.posMax;
    return true;
  }

  if (!silent) state.pending += state.src.slice(pos, pos + idx);
  state.pos += idx;

  return true;
};

const postProcess = (state: StateInline, delimiters: Delimiter[]): void => {
  const loneMarkers: number[] = [];
  // The closers of the pairs around the current delimiter, innermost last.
  const around: number[] = [];

  for (const [i, startDelim] of delimiters.entries()) {
    if (startDelim.marker !== 0x7c /* | */) {
      continue;
    }

    if (startDelim.end === -1) {
      continue;
    }

    const endDelim = delimiters[startDelim.end];
    const openToken = state.tokens[startDelim.token];
    const closeToken = endDelim && state.tokens[endDelim.token];
    if (!endDelim || !openToken || !closeToken) {
      continue;
    }

    while ((around.at(-1) ?? Infinity) < i) {
      around.pop();
    }

    if (around.length >= MAX_DEPTH) {
      continue;
    }

    around.push(startDelim.end);

    openToken.type = `spoiler_open`;
    openToken.tag = `span`;
    openToken.nesting = 1;
    openToken.markup = `||`;
    openToken.content = ``;

    closeToken.type = `spoiler_close`;
    closeToken.tag = `span`;
    closeToken.nesting = -1;
    closeToken.markup = `||`;
    closeToken.content = ``;

    const beforeClose = state.tokens[endDelim.token - 1];
    if (beforeClose?.type === `text` && beforeClose.content === `|`) {
      loneMarkers.push(endDelim.token - 1);
    }
  }

  // odd-length delimiter sequences leave a lone marker that must move after
  // spoiler_close tags
  for (let k = loneMarkers.length - 1; k >= 0; k--) {
    const i = loneMarkers[k];
    if (i === undefined) continue;
    let j = i + 1;

    while (state.tokens[j]?.type === `spoiler_close`) {
      j++;
    }

    j--;

    const from = state.tokens[i];
    const to = state.tokens[j];
    if (i !== j && from && to) {
      state.tokens[j] = from;
      state.tokens[i] = to;
    }
  }
};

// The tokens of a description, as markdown-it holds them in an image token's children.
interface DescriptionToken {
  type: string;
  children: DescriptionToken[] | null;
}

// markdown-it writes an image's alt from the text tokens of its description, and its `text_join`, which makes the token of an escaped character or a character reference text, does not reach into a description: `![\||a||](x)` lost the escaped `|`. They are made text there too, as remark and Sätteri keep them, so an escaped marker stays in the alt. After `text_join`, no such token is left outside a description.
const joinDescriptions = (tokens: DescriptionToken[] | null): void => {
  for (const token of tokens ?? []) {
    if (token.type === `text_special`) {
      token.type = `text`;
    } else {
      joinDescriptions(token.children);
    }
  }
};

/**
 * markdown-it plugin for Discord-style spoiler syntax (`||text||`), rendering a
 * fully declarative, JavaScript-free click-to-reveal spoiler.
 *
 * Each `||...||` becomes a `<label>` wrapping a visually-hidden checkbox and a
 * `<span>` of content; CSS reveals the span when the checkbox is checked. The
 * label makes the whole black bar a click target, and the checkbox keeps it
 * keyboard-operable (Space) and announced as a control by screen readers.
 * Emits byte-identical HTML to `@mirrordown/remd-spoiler`.
 */
export function spoiler(md: MDit): void {
  // Make `|` break text runs so the spoiler delimiter rule can fire.
  md.inline.ruler.at(`text`, textWithPipeTerminator);

  md.inline.ruler.before(`emphasis`, `spoiler`, (state, silent) => {
    const marker = state.src.charCodeAt(state.pos);

    if (silent) {
      return false;
    }

    if (marker !== 0x7c /* | */) {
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

  md.inline.ruler2.before(`emphasis`, `spoiler`, (state) => {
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

  md.renderer.rules[`spoiler_open`] = (): string => OPEN_HTML;
  md.renderer.rules[`spoiler_close`] = (): string => CLOSE_HTML;

  md.core.ruler.after(`text_join`, `image_text_join`, (state) => {
    joinDescriptions(state.tokens);
  });
}
