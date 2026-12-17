import type {
  MarkdownIt,
  StateCore,
  StateInline,
  Token
} from "@mirrordown/core/markdown-it";
import { normalizeUri } from "./normalize-uri.js";

// GFM's bare URLs as remark-gfm finds them, which Sätteri follows: micromark links a literal while it tokenizes the text (below, `tokenize`), and a later pass over the text nodes (below, `transform`) links what it left. The two read different rules, so both are here.

const AMPERSAND = 0x26;
const AT = 0x40;
const COLON = 0x3a;
const DOT = 0x2e;
const DASH = 0x2d;
const PLUS = 0x2b;
const SLASH = 0x2f;
const SEMICOLON = 0x3b;
const UNDERSCORE = 0x5f;
const PAREN_OPEN = 0x28;
const PAREN_CLOSE = 0x29;
const BACKSLASH = 0x5c;
const BRACKET_OPEN = 0x5b;
const BRACKET_CLOSE = 0x5d;
const LESS_THAN = 0x3c;

const isAsciiAlpha = (code: number): boolean =>
  (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
const isAsciiDigit = (code: number): boolean => code >= 0x30 && code <= 0x39;
const isAsciiAlphanumeric = (code: number): boolean =>
  isAsciiAlpha(code) || isAsciiDigit(code);
const isLineEndingOrSpace = (code: number): boolean =>
  code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;

const WHITESPACE = /\s/;
const PUNCTUATION = /\p{P}|\p{S}/u;
// micromark classifies one UTF-16 unit at a time, so half of a surrogate pair is neither.
const isWhitespace = (code: number): boolean =>
  !Number.isNaN(code) && WHITESPACE.test(String.fromCharCode(code));
const isPunctuation = (code: number): boolean =>
  !Number.isNaN(code) && PUNCTUATION.test(String.fromCharCode(code));

// gfm-autolink-literal's `atext`: what an address may hold before its `@`.
const isAtext = (code: number): boolean =>
  code === PLUS ||
  code === DASH ||
  code === DOT ||
  code === UNDERSCORE ||
  isAsciiAlphanumeric(code);

// The characters that may trail a URL without being part of it.
const TRAIL = new Set([
  0x21,
  0x22,
  0x27,
  PAREN_CLOSE,
  0x2a,
  0x2c,
  DOT,
  COLON,
  SEMICOLON,
  0x3f,
  UNDERSCORE,
  0x7e
]);
// The characters at which a path asks whether the rest is trailing.
const PATH_PUNCTUATION = new Set([
  ...TRAIL,
  AMPERSAND,
  LESS_THAN,
  BRACKET_CLOSE
]);

/** A scan of one text, remembering where a check for trailing punctuation last failed: every check that starts before that point reads the same characters up to it, and fails too, so a run of such characters is read once. */
/** A domain as {@link Scanner.readDomain} read it. */
interface DomainRun {
  start: number;
  end: number;
  lastDot: number;
  /** The dot before the last one. */
  dotBefore: number;
  lastUnderscore: number;
  /** The last underscore before the last dot. */
  underscoreBeforeLastDot: number;
  /** The last character that is neither a dot nor an underscore. */
  lastData: number;
}

class Scanner {
  failFrom = -1;
  failTo = -1;
  domainRun: DomainRun | undefined;
  constructor(
    readonly src: string,
    readonly max: number
  ) {}

  code(pos: number): number {
    return pos < this.max ? this.src.charCodeAt(pos) : Number.NaN;
  }

  // Whether the characters from `pos` are trailing punctuation: they run to the end, to whitespace or to a `<`, with character references and `]` before an opening bracket among them.
  trail(start: number): boolean {
    if (start >= this.failFrom && start <= this.failTo) return false;
    let pos = start;
    for (;;) {
      const code = this.code(pos);
      if (Number.isNaN(code)) return true;
      if (TRAIL.has(code)) {
        pos++;
      } else if (code === AMPERSAND) {
        const name = ++pos;
        while (isAsciiAlpha(this.code(pos))) pos++;
        if (pos === name || this.code(pos) !== SEMICOLON) {
          // Not a character reference. A check from the character that ended it reads it afresh: only the checks from the `&` to there fail the same way.
          this.failFrom = start;
          this.failTo = pos - 1;
          return false;
        }
        pos++;
      } else if (code === BRACKET_CLOSE) {
        pos++;
        const next = this.code(pos);
        if (
          Number.isNaN(next) ||
          next === PAREN_OPEN ||
          next === BRACKET_OPEN ||
          isLineEndingOrSpace(next) ||
          isWhitespace(next)
        ) {
          return true;
        }
      } else {
        if (
          code === LESS_THAN ||
          isLineEndingOrSpace(code) ||
          isWhitespace(code)
        ) {
          return true;
        }
        break;
      }
    }
    this.failFrom = start;
    this.failTo = pos;
    return false;
  }

  // A domain from `start`: where it ends, or -1. No underscore in its last two segments, and something besides dots and underscores.
  domain(start: number): number {
    let run = this.domainRun;
    if (!run || start < run.start || start >= run.end) {
      run = this.readDomain(start);
      this.domainRun = run;
    }
    if (run.lastData < start) return -1;
    // The last two segments from `start`: past the last dot, and between the last two, where those are at or after `start`.
    if (run.lastUnderscore >= Math.max(run.lastDot + 1, start)) return -1;
    if (
      run.lastDot >= start &&
      run.underscoreBeforeLastDot >= Math.max(run.dotBefore + 1, start)
    ) {
      return -1;
    }
    return run.end;
  }

  // Where a domain read from `start` stops, and where its dots and underscores are. The stop depends only on the characters, so a read from any later start inside it stops at the same place: the rule tries each `www` of a run like `_www._www._www.`, which would read the rest of the run again each time.
  readDomain(start: number): DomainRun {
    const run: DomainRun = {
      start,
      end: start,
      lastDot: -1,
      dotBefore: -1,
      lastUnderscore: -1,
      underscoreBeforeLastDot: -1,
      lastData: -1
    };
    let pos = start;
    for (;;) {
      const code = this.code(pos);
      if (code === DOT || code === UNDERSCORE) {
        if (this.trail(pos)) break;
        if (code === UNDERSCORE) {
          run.lastUnderscore = pos;
        } else {
          run.dotBefore = run.lastDot;
          run.lastDot = pos;
          run.underscoreBeforeLastDot = run.lastUnderscore;
        }
        pos++;
      } else if (
        Number.isNaN(code) ||
        isLineEndingOrSpace(code) ||
        isWhitespace(code) ||
        (code !== DASH && isPunctuation(code))
      ) {
        break;
      } else {
        run.lastData = pos;
        pos++;
      }
    }
    run.end = pos;
    return run;
  }

  // A path from `start`: where it ends, before trailing punctuation and before a closing parenthesis that has no opening one.
  path(start: number): number {
    let opened = 0;
    let closed = 0;
    let pos = start;
    for (;;) {
      const code = this.code(pos);
      if (code === PAREN_OPEN) {
        opened++;
        pos++;
      } else if (code === PAREN_CLOSE && closed < opened) {
        closed++;
        pos++;
      } else if (PATH_PUNCTUATION.has(code)) {
        if (this.trail(pos)) return pos;
        if (code === PAREN_CLOSE) closed++;
        pos++;
      } else if (
        Number.isNaN(code) ||
        isLineEndingOrSpace(code) ||
        isWhitespace(code)
      ) {
        return pos;
      } else {
        pos++;
      }
    }
  }

  // `www.` and what follows it, from `start`: where the link ends, or -1.
  www(start: number): number {
    for (let offset = 0; offset < 3; offset++) {
      if ((this.code(start + offset) | 0x20) !== 0x77) return -1;
    }
    if (this.code(start + 3) !== DOT || start + 4 >= this.max) return -1;
    const end = this.domain(start);
    return end < 0 ? -1 : this.path(end);
  }

  // `http://` or `https://` and what follows it, from `start`: where the link ends, or -1.
  protocol(start: number): number {
    let pos = start;
    while (pos - start < 5 && isAsciiAlpha(this.code(pos))) pos++;
    const scheme = this.src.slice(start, pos).toLowerCase();
    if (
      (scheme !== `http` && scheme !== `https`) ||
      this.code(pos) !== COLON ||
      this.code(pos + 1) !== SLASH ||
      this.code(pos + 2) !== SLASH
    ) {
      return -1;
    }
    pos += 3;
    const code = this.code(pos);
    if (
      Number.isNaN(code) ||
      code < 0x20 ||
      code === 0x7f ||
      isWhitespace(code) ||
      isPunctuation(code)
    ) {
      return -1;
    }
    const end = this.domain(pos);
    return end < 0 ? -1 : this.path(end);
  }

  // An email address from `start`: where it ends, or -1. Its domain has a dot and ends in a letter; a dot after it is not part of it.
  email(start: number): number {
    let pos = start;
    while (isAtext(this.code(pos))) pos++;
    if (this.code(pos) !== AT) return -1;
    pos++;
    let dot = false;
    let data = false;
    for (;;) {
      const code = this.code(pos);
      if (code === DOT && isAsciiAlphanumeric(this.code(pos + 1))) {
        dot = true;
        pos++;
      } else if (
        code === DASH ||
        code === UNDERSCORE ||
        isAsciiAlphanumeric(code)
      ) {
        data = true;
        pos++;
      } else {
        break;
      }
    }
    return data && dot && isAsciiAlpha(this.code(pos - 1)) ? pos : -1;
  }
}

const previousWww = (code: number): boolean =>
  Number.isNaN(code) ||
  code === PAREN_OPEN ||
  code === 0x2a ||
  code === UNDERSCORE ||
  code === BRACKET_OPEN ||
  code === BRACKET_CLOSE ||
  code === 0x7e ||
  isLineEndingOrSpace(code);
const previousProtocol = (code: number): boolean => !isAsciiAlpha(code);
const previousEmail = (code: number): boolean =>
  !(code === SLASH || isAtext(code));

interface Literal {
  end: number;
  href: string;
}

// The link micromark would start at `pos`, if any: an address is tried first, then a `www.` or protocol URL.
const literalAt = (scanner: Scanner, pos: number): Literal | undefined => {
  const code = scanner.code(pos);
  const previous = pos > 0 ? scanner.src.charCodeAt(pos - 1) : Number.NaN;
  const text = (end: number): string => scanner.src.slice(pos, end);
  if (isAtext(code) && previousEmail(previous)) {
    const end = scanner.email(pos);
    if (end >= 0) return { end, href: `mailto:${text(end)}` };
  }
  const lower = code | 0x20;
  if (lower === 0x77 && previousWww(previous)) {
    const end = scanner.www(pos);
    if (end >= 0) return { end, href: `http://${text(end)}` };
  }
  if (lower === 0x68 && previousProtocol(previous)) {
    const end = scanner.protocol(pos);
    if (end >= 0) return { end, href: text(end) };
  }
  return undefined;
};

// Could a link start at this character, by its character alone?
const mayStart = (code: number): boolean => isAtext(code);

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

const OPENING_A = /^<a(?=[\s/>])/i;
const CLOSING_A = /^<\/a\s*>/i;

/** Per inline parse: brackets that may still open a link's text, and raw `<a>` tags still open. */
interface InlineContext {
  brackets: number;
  rawAnchors: number;
  scannedTokens: number;
  text: InlineRule;
  scanner: Scanner;
}

// ---------------------------------------------------------------------------
// The pass over text, as mdast-util-gfm-autolink-literal makes it.

interface Found {
  start: number;
  end: number;
  href: string;
  /** Where the link's own text ends, before trailing punctuation it leaves in a text node of its own. */
  textEnd: number;
}

const isWordCharacter = (code: number): boolean =>
  isAsciiAlphanumeric(code) || code === UNDERSCORE;
const isDomainCharacter = (code: number): boolean =>
  isWordCharacter(code) || code === DASH || code === DOT;
const isSpaceOrLineEnding = isLineEndingOrSpace;

// remark's `previous`: the start of the text, whitespace or punctuation before, read one UTF-16 unit at a time.
const previousOk = (value: string, index: number, email: boolean): boolean => {
  if (index === 0) return true;
  const code = value.charCodeAt(index - 1);
  return (
    (isWhitespace(code) || isPunctuation(code)) && !(email && code === SLASH)
  );
};

// What `[!"&'),.:;<>?\]}]+$` takes off the end of a URL, with closing parentheses given back while the URL has more opening ones.
const splitUrl = (url: string): number => {
  let end = url.length;
  while (end > 0 && `!"&'),.:;<>?]}`.includes(url.charAt(end - 1))) end--;
  if (end === url.length) return end;
  let opening = 0;
  let closing = 0;
  for (let index = 0; index < end; index++) {
    const char = url.charAt(index);
    if (char === `(`) opening++;
    else if (char === `)`) closing++;
  }
  while (opening > closing) {
    const paren = url.indexOf(`)`, end);
    if (paren === -1) break;
    end = paren + 1;
    closing++;
  }
  return end;
};

// The last two dot-separated segments of each domain, by where the domain ends, so that every URL starting inside one domain checks them once.
class Domains {
  #segments = new Map<number, { last: number; lastButOne: number }>();
  constructor(readonly value: string) {}

  // remark's `isCorrectDomain` for the domain `value[start, end)`.
  correct(start: number, end: number): boolean {
    let found = this.#segments.get(end);
    if (!found) {
      const last = this.value.lastIndexOf(`.`, end - 1);
      const lastButOne = last <= 0 ? -1 : this.value.lastIndexOf(`.`, last - 1);
      found = { last, lastButOne };
      this.#segments.set(end, found);
    }
    if (found.last < start) return false;
    const lastButOne = found.lastButOne < start ? start - 1 : found.lastButOne;
    const bad = (from: number, to: number): boolean => {
      if (from === to) return false;
      const segment = this.value.slice(from, to);
      return segment.includes(`_`) || !/[a-zA-Z\d]/.test(segment);
    };
    return !bad(found.last + 1, end) && !bad(lastButOne + 1, found.last);
  }
}

const isWww = (value: string, index: number): boolean =>
  (value.charCodeAt(index) | 0x20) === 0x77 &&
  (value.charCodeAt(index + 1) | 0x20) === 0x77 &&
  (value.charCodeAt(index + 2) | 0x20) === 0x77 &&
  value.charCodeAt(index + 3) === DOT;

// The length of `https://` or `http://` at `index`, or 0.
const schemeLength = (value: string, index: number): number => {
  if (value.slice(index, index + 4).toLowerCase() !== `http`) return 0;
  let at = index + 4;
  if ((value.charCodeAt(at) | 0x20) === 0x73) at++;
  return value.startsWith(`://`, at) ? at + 3 - index : 0;
};

// `(https?:\/\/|www(?=\.))([-.\w]+)([^ \t\r\n]*)`, matched case-insensitively from `from`, with remark's `findUrl` deciding each match: a refused match lets the search go on from the next character. Every match inside one domain ends where that domain ends, and every one in a word where the word ends, so both ends are kept for the next match to reuse.
const nextUrl = (
  value: string,
  from: number,
  domains: Domains
): Found | undefined => {
  let domainFrom = -1;
  let domainTo = -1;
  let wordTo = -1;
  for (let index = from; index < value.length; index++) {
    const www = isWww(value, index);
    const scheme = www ? 0 : schemeLength(value, index);
    if (!www && scheme === 0) continue;
    const domainStart = www ? index + 3 : index + scheme;
    if (!isDomainCharacter(value.charCodeAt(domainStart))) continue;
    if (!previousOk(value, index, false)) continue;
    if (domainStart < domainFrom || domainStart >= domainTo) {
      domainFrom = domainStart;
      domainTo = domainStart;
      while (
        domainTo < value.length &&
        isDomainCharacter(value.charCodeAt(domainTo))
      ) {
        domainTo++;
      }
    }
    const urlStart = www ? index : domainStart;
    if (!domains.correct(urlStart, domainTo)) continue;
    if (wordTo < domainTo) {
      wordTo = domainTo;
      while (
        wordTo < value.length &&
        !isSpaceOrLineEnding(value.charCodeAt(wordTo))
      ) {
        wordTo++;
      }
    }
    const kept = splitUrl(value.slice(urlStart, wordTo));
    if (kept === 0) continue;
    const textEnd = urlStart + kept;
    const href = `${www ? `http://` : value.slice(index, domainStart)}${value.slice(urlStart, textEnd)}`;
    return { start: index, end: wordTo, href, textEnd };
  }
  return undefined;
};

// The code point that ends just before `index`, whole.
const codePointBefore = (value: string, index: number): string => {
  const low = value.charCodeAt(index - 1);
  const high = value.charCodeAt(index - 2);
  return low >= 0xdc_00 && low <= 0xdf_ff && high >= 0xd8_00 && high <= 0xdb_ff
    ? value.slice(index - 2, index)
    : value.charAt(index - 1);
};

const LOOKBEHIND = /^[\s\p{P}\p{S}]$/u;

// `(?<=^|\s|\p{P}|\p{S})([-.\w+]+)@([-\w]+(?:\.[-\w]+)+)`, from `from`, with remark's `findEmail` deciding each match.
const nextEmail = (value: string, from: number): Found | undefined => {
  let at = value.indexOf(`@`, from);
  while (at !== -1) {
    // The label, `[-\w]+(\.[-\w]+)+`, as long as it goes.
    let end = at + 1;
    let dots = 0;
    while (end < value.length) {
      const code = value.charCodeAt(end);
      if (isWordCharacter(code) || code === DASH) {
        end++;
      } else if (
        code === DOT &&
        end > at + 1 &&
        (isWordCharacter(value.charCodeAt(end + 1)) ||
          value.charCodeAt(end + 1) === DASH)
      ) {
        dots++;
        end++;
      } else {
        break;
      }
    }
    // remark refuses an address whose label ends in a dash, a digit or an underscore, wherever it starts.
    if (dots > 0 && !/[-\d_]$/.test(value.slice(at + 1, end))) {
      let runStart = at;
      while (runStart > from) {
        const code = value.charCodeAt(runStart - 1);
        if (!isDomainCharacter(code) && code !== PLUS) break;
        runStart--;
      }
      for (let start = runStart; start < at; start++) {
        const lookbehind =
          start === 0 || LOOKBEHIND.test(codePointBefore(value, start));
        if (lookbehind && previousOk(value, start, true)) {
          return {
            start,
            end,
            href: `mailto:${value.slice(start, end)}`,
            textEnd: end
          };
        }
      }
    }
    at = value.indexOf(`@`, at + 1);
  }
  return undefined;
};
interface Segment {
  start: number;
  end: number;
  href?: string;
}

// The pieces of one text: plain text, and links, as remark's two passes leave them: URLs first, then addresses in the text between.
const segments = (value: string): Segment[] => {
  const result: Segment[] = [];
  const domains = new Domains(value);
  const emails = (start: number, end: number): void => {
    const part = value.slice(start, end);
    let from = 0;
    let found = nextEmail(part, from);
    while (found) {
      if (found.start > from) {
        result.push({ start: start + from, end: start + found.start });
      }
      result.push({
        start: start + found.start,
        end: start + found.end,
        href: found.href
      });
      from = found.end;
      found = nextEmail(part, from);
    }
    if (from < part.length) result.push({ start: start + from, end });
  };
  let from = 0;
  let found = nextUrl(value, from, domains);
  while (found) {
    if (found.start > from) emails(from, found.start);
    result.push({ start: found.start, end: found.textEnd, href: found.href });
    // What the URL leaves at its end is a text node of its own.
    if (found.textEnd < found.end) emails(found.textEnd, found.end);
    from = found.end;
    found = nextUrl(value, from, domains);
  }
  if (from < value.length) emails(from, value.length);
  return result;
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

// remark's pass over the text nodes, outside links (and raw `<a>` tags) and never in an image's description, which is not a text node there.
const transform = (state: StateCore): void => {
  for (const block of state.tokens) {
    if (block.type !== `inline` || !block.children) continue;
    const children: Token[] = [];
    let links = 0;
    let rawAnchors = 0;
    let run: Token[] = [];
    const flush = (): void => {
      if (run.length > 0) append(children, linkRun(state.Token, run));
      run = [];
    };
    for (const token of block.children) {
      if (isText(token) && links === 0 && rawAnchors === 0) {
        run.push(token);
        continue;
      }
      flush();
      children.push(token);
      if (token.type === `link_open`) links++;
      else if (token.type === `link_close` && links > 0) links--;
      else if (token.type === `html_inline`) {
        if (OPENING_A.test(token.content)) rawAnchors++;
        else if (CLOSING_A.test(token.content) && rawAnchors > 0) rawAnchors--;
      }
    }
    flush();
    block.children = children;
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
        brackets: 0,
        rawAnchors: 0,
        scannedTokens: 0,
        text: textRule(state.md),
        scanner: new Scanner(state.src, state.posMax)
      };
      contexts.set(state, found);
    }
    return found;
  };
  // Inside a raw `<a>`, a link would hold a link.
  const insideRawAnchor = (state: StateInline): boolean => {
    const found = context(state);
    for (; found.scannedTokens < state.tokens.length; found.scannedTokens++) {
      const token = state.tokens[found.scannedTokens];
      if (token?.type !== `html_inline`) continue;
      if (OPENING_A.test(token.content)) found.rawAnchors++;
      else if (CLOSING_A.test(token.content) && found.rawAnchors > 0) {
        found.rawAnchors--;
      }
    }
    return found.rawAnchors > 0;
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

  // First of the inline rules: a link starts on a character other rules start on too (`_`, `-`, `+`), and takes what it covers away from them (`*`, `~`, `` ` `` inside a URL).
  md.inline.ruler.before(`text`, `gfm_autolink_literal`, (state, silent) => {
    if (silent || state.linkLevel > 0 || depth > 1) return false;
    const found = context(state);
    // One scanner for the text, so what it learned at one place (where a domain ends, where trailing punctuation does not) holds at the next.
    if (found.scanner.max !== state.posMax) {
      found.scanner = new Scanner(state.src, state.posMax);
    }
    const scanner = found.scanner;
    const start = state.pos;
    // Where the text rule would stop reading from `from`, as it stands on this instance.
    const runEnd = (from: number): number => {
      state.pos = from;
      const end = found.text(state, true) ? state.pos : from;
      state.pos = start;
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
      if (found.brackets > 0 || insideRawAnchor(state)) return false;
      state.pending += state.src.slice(start, pos);
      pushLink(state, literal.href, state.src.slice(pos, literal.end));
      state.pos = literal.end;
      return true;
    }
    return false;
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
