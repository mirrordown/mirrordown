import type {
  Delimiter,
  MarkdownIt,
  StateCore,
  StateInline,
  Token
} from "@mirrordown/core/markdown-it";
import {
  Scanner,
  closingRun,
  cutLiteral,
  literalAt,
  mayStart,
  openingRun,
  restAddress,
  segments,
  type Literal
} from "@mirrordown/core";
import { normalizeUri } from "./normalize-uri.js";

// GFM's bare URLs as remark-gfm finds them, which Sätteri follows: micromark links a literal while it tokenizes the text (below, `tokenize`), and a later pass over the text nodes (below, `transform`) links what it left. Both passes are read in `@mirrordown/core`, which the span plugins of remark and Sätteri share.

const BACKSLASH = 0x5c;
const BRACKET_OPEN = 0x5b;
const BRACKET_CLOSE = 0x5d;

type InlineRule = (state: StateInline, silent: boolean) => boolean;

// markdown-it's own text rule, for an instance whose rule list can't be read: it stops at these.
const TERMINATORS = new Set([
  0x0a, 0x21, 0x23, 0x24, 0x25, 0x26, 0x2a, 0x2b, 0x2d, 0x3a, 0x3c, 0x3d, 0x3e,
  0x40, 0x5b, 0x5c, 0x5d, 0x5e, 0x5f, 0x60, 0x7b, 0x7d, 0x7e
]);
const isTerminator = (code: number): boolean => TERMINATORS.has(code);
const builtInText: InlineRule = (state, silent) => {
  let pos = state.pos;
  while (pos < state.posMax && !isTerminator(state.src.charCodeAt(pos))) pos++;
  if (pos === state.pos) return false;
  if (!silent) state.pending += state.src.slice(state.pos, pos);
  state.pos = pos;
  return true;
};

// The text rule the instance has now: a plugin may replace it (mdit-spoiler does, to stop at `|`), at any time before a render. Ruler has no public way to read a rule, so this reads its private list, and falls back to markdown-it's own rule should a release drop it.
const textRule = (md: MarkdownIt): InlineRule => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const ruler = md.inline.ruler as unknown as {
    __rules__?: Array<{ name: string; enabled: boolean; fn: InlineRule }>;
  };
  const found = ruler.__rules__?.find(
    (rule) => rule.name === `text` && rule.enabled
  );
  return found?.fn ?? builtInText;
};

// What markdown-it escapes: a backslash before anything else is a backslash, but its escape rule takes the next character with it.
const isEscapable = (code: number): boolean =>
  (code >= 0x21 && code <= 0x2f) ||
  (code >= 0x3a && code <= 0x40) ||
  (code >= 0x5b && code <= 0x60) ||
  (code >= 0x7b && code <= 0x7e);

const pushLink = (state: StateInline, href: string, content: string): void => {
  const open = state.push(`link_open`, `a`, 1);
  open.attrs = [[`href`, normalizeUri(href)]];
  open.markup = `linkify`;
  open.info = `auto`;
  const text = state.push(`text`, ``, 0);
  text.content = content;
  const close = state.push(`link_close`, `a`, -1);
  close.markup = `linkify`;
  close.info = `auto`;
};

/** A run of `=`, `+`, `-` or `|` at an edge of a bare URL, read by the other inline rules as delimiters until markdown-it has paired them: it goes back into the link when it pairs with nothing on its side. */
interface EdgeRun {
  /** `close` for a run that ends a URL, `open` for one that starts an address. */
  side: `close` | `open`;
  /** The run's delimiters, `[from, to)` of `list`. */
  list: Delimiter[];
  from: number;
  to: number;
  /** The link's opening and text tokens. */
  open: Token;
  text: Token;
  /** The tokens the run was read into, and, for a run that ends a URL, the text that trailed the shorter link. */
  drop: Token[];
  /** An attribute block after a closing run, which starts the text token after the run's. */
  block: string;
  /** The link as it was before the run was taken out of it. */
  content: string;
  href: string;
}

// What every literal `literalAt` reads holds: `www.`, `http://` or `https://`, or an address's `@` between a character it may hold and a domain whose first dot is followed by a letter or a digit. A text without any of these holds no literal, and is not looked through.
const MAY_HOLD_LITERAL = /www\.|https?:\/\/|[-+.\w]@[-\w]*\.[a-z\d]/i;

/** Per inline parse: brackets that may still open a link's text, and raw `<a>` tags still open. */
interface InlineContext {
  /** Whether the text may hold a literal at all. */
  mayHold: boolean;
  brackets: number;
  text: InlineRule;
  scanner: Scanner;
  runs: EdgeRun[];
  /** The last run of text the text rule read, `[from, to)` while the text ended at `max`: it reads to the same place from anywhere inside it, so a long run with many URLs in it is read once, not once for each. */
  textRun: { from: number; to: number; max: number };
}

// Restores the inline state to what it was before a run was offered, so the link can be pushed whole.
interface Saved {
  tokens: number;
  pending: string;
  level: number;
  list: Delimiter[];
  delimiters: number;
}
const save = (state: StateInline): Saved => ({
  tokens: state.tokens.length,
  pending: state.pending,
  level: state.level,
  list: state.delimiters,
  delimiters: state.delimiters.length
});
const restore = (state: StateInline, saved: Saved): void => {
  state.tokens.length = saved.tokens;
  state.tokens_meta.length = saved.tokens;
  state.pending = saved.pending;
  state.level = saved.level;
  state.delimiters = saved.list;
  saved.list.length = saved.delimiters;
};

/**
 * Reads `[from, to)` with the other inline rules, once, as markdown-it's tokenizer would from `from`: the rules are asked in order, and the first to take the run reads it. True when one rule read exactly the run as delimiters, which are then `[before, state.delimiters.length)`.
 */
const readRun = (
  state: StateInline,
  self: InlineRule,
  from: number,
  to: number
): boolean => {
  const list = state.delimiters;
  const before = list.length;
  state.pos = from;
  for (const rule of state.md.inline.ruler.getRules(``)) {
    if (rule === self || !rule(state, false)) continue;
    return (
      state.pos === to && state.delimiters === list && list.length > before
    );
  }
  return false;
};

const isText = (token: Token): boolean =>
  token.type === `text` || token.type === `text_special`;

// The tokens that hold `value[start, end)` of a run, split where the range cuts one: a token kept whole keeps its type, so an escaped character stays escaped for the plugins that read the text later.
const slice = (
  TokenClass: StateCore["Token"],
  run: Token[],
  offsets: number[],
  start: number,
  end: number
): Token[] => {
  const result: Token[] = [];
  for (const [index, token] of run.entries()) {
    const from = offsets[index]!;
    const to = from + token.content.length;
    if (to <= start || from >= end) continue;
    if (from >= start && to <= end) {
      result.push(token);
      continue;
    }
    const piece = new TokenClass(`text`, ``, 0);
    piece.level = token.level;
    piece.content = token.content.slice(
      Math.max(start, from) - from,
      Math.min(end, to) - from
    );
    result.push(piece);
  }
  return result;
};

// One at a time: a spread passes every token as an argument, and a long run of them is more than a call takes.
const append = (target: Token[], tokens: readonly Token[]): void => {
  for (const token of tokens) target.push(token);
};

const linkRun = (TokenClass: StateCore["Token"], run: Token[]): Token[] => {
  const offsets: number[] = [];
  let value = ``;
  for (const token of run) {
    offsets.push(value.length);
    value += token.content;
  }
  const pieces = segments(value);
  if (!pieces.some((piece) => piece.href !== undefined)) return run;
  const level = run[0]?.level ?? 0;
  const result: Token[] = [];
  for (const piece of pieces) {
    const tokens = slice(TokenClass, run, offsets, piece.start, piece.end);
    if (piece.href === undefined) {
      append(result, tokens);
      continue;
    }
    const open = new TokenClass(`link_open`, `a`, 1);
    open.attrs = [[`href`, normalizeUri(piece.href)]];
    open.markup = `linkify`;
    open.info = `auto`;
    open.level = level;
    for (const token of tokens) token.level = level + 1;
    const close = new TokenClass(`link_close`, `a`, -1);
    close.markup = `linkify`;
    close.info = `auto`;
    close.level = level;
    result.push(open);
    append(result, tokens);
    result.push(close);
  }
  return result;
};

// remark's pass over the text nodes, outside links and never in an image's description, which is not a text node there.
const transform = (state: StateCore): void => {
  for (const block of state.tokens) {
    if (block.type !== `inline` || !block.children) continue;
    const children: Token[] = [];
    let links = 0;
    let run: Token[] = [];
    const flush = (): void => {
      if (run.length > 0) append(children, linkRun(state.Token, run));
      run = [];
    };
    for (const token of block.children) {
      if (isText(token) && links === 0) {
        run.push(token);
        continue;
      }
      flush();
      children.push(token);
      if (token.type === `link_open`) links++;
      else if (token.type === `link_close` && links > 0) links--;
    }
    flush();
    block.children = children;
  }
};

// Whether a run paired on its side: a closing run with an opener before it, an opening run with a closer after it. A closing run with an attribute block after it pairs only when its last delimiter closes, as the block then follows the span. The closers of a list are read once.
const pairing = (): {
  paired: (run: EdgeRun) => boolean;
  unpair: (run: EdgeRun) => void;
} => {
  const openersOf = new Map<Delimiter[], Map<number, number>>();
  const openers = (list: Delimiter[]): Map<number, number> => {
    let found = openersOf.get(list);
    if (!found) {
      found = new Map();
      for (const [index, delimiter] of list.entries()) {
        if (delimiter.end >= 0) found.set(delimiter.end, index);
      }
      openersOf.set(list, found);
    }
    return found;
  };
  return {
    paired: (run) => {
      if (run.side === `close` && run.block) {
        return openers(run.list).has(run.to - 1);
      }
      for (let index = run.from; index < run.to; index++) {
        if (
          run.side === `close`
            ? openers(run.list).has(index)
            : run.list[index]!.end >= 0
        ) {
          return true;
        }
      }
      return false;
    },
    // A closing run put back closes nothing: an opener it closed opens nothing.
    unpair: (run) => {
      if (run.side !== `close`) return;
      const found = openers(run.list);
      for (let index = run.from; index < run.to; index++) {
        const opener = found.get(index);
        if (opener !== undefined) run.list[opener]!.end = -1;
      }
    }
  };
};

// Puts each run that paired with nothing back into its link, in one pass over the tokens: the tokens it was read into go, and every delimiter's token index follows the token it pointed at. A delimiter of a run put back points at the token before it and has no marker, so no rule's post-processing reads it.
const restoreRuns = (state: StateInline, runs: EdgeRun[]): void => {
  const { paired, unpair } = pairing();
  const gone = new Set<Token>();
  const blocks: EdgeRun[] = [];
  for (const run of runs) {
    if (paired(run)) continue;
    unpair(run);
    run.text.content = run.content;
    run.open.attrSet(`href`, normalizeUri(run.href));
    for (const token of run.drop) gone.add(token);
    for (let index = run.from; index < run.to; index++) {
      run.list[index]!.marker = 0;
    }
    if (run.block) blocks.push(run);
  }
  if (gone.size === 0) return;
  const { tokens, tokens_meta: meta } = state;
  if (blocks.length > 0) {
    const indexOf = new Map(tokens.map((token, index) => [token, index]));
    for (const run of blocks) {
      const next = tokens[(indexOf.get(run.drop.at(-1)!) ?? -2) + 1];
      if (next?.type === `text` && next.content.startsWith(run.block)) {
        next.content = next.content.slice(run.block.length);
        if (!next.content) gone.add(next);
      }
    }
  }
  const moved: number[] = [];
  let kept = 0;
  for (const [index, token] of tokens.entries()) {
    if (gone.has(token)) {
      moved.push(Math.max(kept - 1, 0));
      continue;
    }
    moved.push(kept);
    tokens[kept] = token;
    meta[kept] = meta[index];
    kept++;
  }
  tokens.length = kept;
  meta.length = kept;
  const lists = [state.delimiters];
  for (const entry of meta) {
    if (entry?.delimiters) lists.push(entry.delimiters);
  }
  for (const list of lists) {
    for (const delimiter of list) {
      delimiter.token = moved[delimiter.token] ?? delimiter.token;
    }
  }
};

/**
 * GFM's bare URLs: `www.` and `http://` or `https://` URLs and email addresses (`mailto:` and `xmpp:` included) become links where they stand in the text, as remark-gfm links them.
 */
export const autolinks = (md: MarkdownIt): void => {
  const contexts = new WeakMap<StateInline, InlineContext>();
  const context = (state: StateInline): InlineContext => {
    let found = contexts.get(state);
    if (!found) {
      found = {
        mayHold: MAY_HOLD_LITERAL.test(state.src),
        brackets: 0,
        text: textRule(state.md),
        scanner: new Scanner(state.src, state.posMax),
        runs: [],
        textRun: { from: 0, to: 0, max: -1 }
      };
      contexts.set(state, found);
    }
    return found;
  };
  // An image's description and other text parsed on its own (a ruby's) is parsed inside another parse: micromark links nothing there, and the description is plain text in remark.
  let depth = 0;
  const parse = md.inline.parse.bind(md.inline);
  md.inline.parse = (src, mdIt, env, outTokens): void => {
    depth++;
    try {
      parse(src, mdIt, env, outTokens);
    } finally {
      depth--;
    }
  };

  // A URL that ends in a run of `=`, `+`, `-` or `|`, before at most one attribute block: the link ends before the run, what pass 1 lets trail the shorter URL is text no rule reads (it was the URL's), and the run is read by the other rules. Returns false when the run is no delimiter there, with the state as it was.
  const offerClosing = (
    state: StateInline,
    found: InlineContext,
    pos: number,
    literal: Literal,
    self: InlineRule
  ): boolean => {
    const content = state.src.slice(pos, literal.end);
    const run = closingRun(content);
    if (!run || literal.href.startsWith(`mailto:`)) return false;
    const short = cutLiteral(content, run.start, 1);
    if (!short) return false;
    const saved = save(state);
    pushLink(state, short.href, content.slice(0, short.end));
    const open = state.tokens.at(-3)!;
    const text = state.tokens.at(-2)!;
    const after = state.tokens.length;
    state.pending += content.slice(short.end, run.start);
    const from = state.delimiters.length;
    if (!readRun(state, self, pos + run.start, pos + run.end)) {
      restore(state, saved);
      return false;
    }
    const block = content.slice(run.end);
    state.pending += block;
    found.runs.push({
      side: `close`,
      list: state.delimiters,
      from,
      to: state.delimiters.length,
      open,
      text,
      drop: state.tokens.slice(after),
      block,
      content,
      href: literal.href
    });
    state.pos = literal.end;
    return true;
  };

  // An address that starts with a run of `+` or `-`, which an address may hold: the run is read by the other rules, and the link starts after it.
  const offerOpening = (
    state: StateInline,
    found: InlineContext,
    pos: number,
    literal: Literal,
    self: InlineRule
  ): boolean => {
    const content = state.src.slice(pos, literal.end);
    const run = openingRun(content);
    if (!run || !literal.href.startsWith(`mailto:`)) return false;
    const rest = restAddress(content, run.end, 1);
    if (!rest) return false;
    if (state.pending) state.pushPending();
    const saved = save(state);
    const from = state.delimiters.length;
    if (!readRun(state, self, pos, pos + run.end)) {
      restore(state, saved);
      return false;
    }
    const list = state.delimiters;
    const to = list.length;
    const drop = state.tokens.slice(saved.tokens);
    pushLink(state, rest.href, content.slice(run.end));
    found.runs.push({
      side: `open`,
      list,
      from,
      to,
      open: state.tokens.at(-3)!,
      text: state.tokens.at(-2)!,
      drop,
      block: ``,
      content,
      href: literal.href
    });
    state.pos = literal.end;
    return true;
  };

  // First of the inline rules: a link starts on a character other rules start on too (`_`, `-`, `+`), and takes what it covers away from them (`*`, `~`, `` ` `` inside a URL).
  const rule: InlineRule = (state, silent) => {
    if (silent || state.linkLevel > 0 || depth > 1) return false;
    const found = context(state);
    if (!found.mayHold) return false;
    // One scanner for the text, so what it learned at one place (where a domain ends, where trailing punctuation does not) holds at the next.
    if (found.scanner.max !== state.posMax) {
      found.scanner = new Scanner(state.src, state.posMax);
    }
    const scanner = found.scanner;
    const start = state.pos;
    // Where the text rule would stop reading from `from`, as it stands on this instance.
    const runEnd = (from: number): number => {
      const known = found.textRun;
      if (known.max === state.posMax && from >= known.from && from < known.to) {
        return known.to;
      }
      state.pos = from;
      const end = found.text(state, true) ? state.pos : from;
      state.pos = start;
      found.textRun = { from, to: end, max: state.posMax };
      return end;
    };
    // The rule is tried where the text rule would start, so it looks through the run of text that rule would take for a place a link starts. A character no rule reads is a run of its own, and a backslash before a character it does not escape is a backslash that markdown-it's escape rule would take with that character.
    let end = Math.max(runEnd(start), start + 1);
    if (
      scanner.code(start) === BACKSLASH &&
      start + 1 < state.posMax &&
      !isEscapable(scanner.code(start + 1)) &&
      scanner.code(start + 1) !== 0x0a
    ) {
      end = Math.max(runEnd(start + 2), start + 2);
    }
    for (let pos = start; pos < end && pos < state.posMax; pos++) {
      if (!mayStart(scanner.code(pos))) continue;
      const literal = literalAt(scanner, pos);
      if (!literal) continue;
      // micromark links nothing inside a link's text that is still open, nor does a raw `<a>` hold one.
      if (found.brackets > 0) return false;
      state.pending += state.src.slice(start, pos);
      if (
        !offerClosing(state, found, pos, literal, rule) &&
        !offerOpening(state, found, pos, literal, rule)
      ) {
        pushLink(state, literal.href, state.src.slice(pos, literal.end));
        state.pos = literal.end;
      }
      return true;
    }
    return false;
  };
  md.inline.ruler.before(`text`, `gfm_autolink_literal`, rule);

  // A run offered at the edge of a URL only closes (or, before an address, only opens): a span may not start inside a URL, nor end inside an address.
  md.inline.ruler2.before(`balance_pairs`, `gfm_autolink_edges`, (state) => {
    for (const run of contexts.get(state)?.runs ?? []) {
      for (let index = run.from; index < run.to; index++) {
        const delimiter = run.list[index]!;
        if (run.side === `close`) delimiter.open = false;
        else delimiter.close = false;
      }
    }
    return true;
  });

  // Once markdown-it has paired the delimiters, a run that paired with nothing goes back into its link.
  md.inline.ruler2.after(`balance_pairs`, `gfm_autolink_restore`, (state) => {
    const runs = contexts.get(state)?.runs ?? [];
    if (runs.length > 0) restoreRuns(state, runs);
    return true;
  });

  // Last of the inline rules, so a bracket that reaches it is one no other rule took: text, which micromark reads as the start or the end of a link's text that is not one.
  md.inline.ruler.push(`gfm_autolink_brackets`, (state, silent) => {
    const code = state.src.charCodeAt(state.pos);
    if (silent || (code !== BRACKET_OPEN && code !== BRACKET_CLOSE)) {
      return false;
    }
    const found = context(state);
    if (code === BRACKET_OPEN) found.brackets++;
    else if (found.brackets > 0) found.brackets--;
    state.pending += state.src[state.pos];
    state.pos++;
    return true;
  });

  md.core.ruler.after(`inline`, `gfm_autolink_literal`, transform);

  // GFM's bare URLs replace markdown-it's own, which link other URLs and would link these again.
  md.core.ruler.disable(`linkify`, true);
  md.inline.ruler.disable(`linkify`, true);
};
