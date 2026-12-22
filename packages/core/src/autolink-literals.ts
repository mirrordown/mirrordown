// GFM's bare URLs as remark-gfm finds them, which Sätteri follows: micromark links a literal while it tokenizes the text (pass 1, `literalAt`), and a later pass over the text nodes (pass 2, `segments`) links what it left. The two read different rules, so both are here. markdown-it's GFM plugin runs both; the span plugins of remark and Sätteri read them again where a span cuts a bare URL or the text around one.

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

export class Scanner {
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

export interface Literal {
  end: number;
  href: string;
}

// The link micromark would start at `pos`, if any: an address is tried first, then a `www.` or protocol URL. `previous` is the character before `pos` as the tokenizer saw it, where that is not the one in the scanner's text.
export const literalAt = (
  scanner: Scanner,
  pos: number,
  previous = pos > 0 ? scanner.src.charCodeAt(pos - 1) : Number.NaN
): Literal | undefined => {
  const code = scanner.code(pos);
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
export const mayStart = (code: number): boolean => isAtext(code);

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

// Where a URL may start: what `isWww` and `schemeLength` accept. Without the `u` flag, case-insensitive matching maps no other character to these ASCII letters, as `| 0x20` and `toLowerCase` on them do not either.
const URL_START = /www\.|https?:\/\//gi;

// `(https?:\/\/|www(?=\.))([-.\w]+)([^ \t\r\n]*)`, matched case-insensitively from `from`, with remark's `findUrl` deciding each match: a refused match lets the search go on from the next character. The search jumps from one place a URL may start to the next, as most text has none. Every match inside one domain ends where that domain ends, and every one in a word where the word ends, so both ends are kept for the next match to reuse.
const nextUrl = (
  value: string,
  from: number,
  domains: Domains
): Found | undefined => {
  let domainFrom = -1;
  let domainTo = -1;
  let wordTo = -1;
  for (let index = from; index < value.length; index++) {
    URL_START.lastIndex = index;
    const start = URL_START.exec(value);
    if (!start) return undefined;
    index = start.index;
    const www = isWww(value, index);
    const scheme = www ? 0 : schemeLength(value, index);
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
export interface Segment {
  start: number;
  end: number;
  href?: string;
}

// The pieces of one text: plain text, and links, as remark's two passes leave them: URLs first, then addresses in the text between.
export const segments = (value: string): Segment[] => {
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

// ---------------------------------------------------------------------------
// A span's delimiters at the edges of a bare URL. GFM reads `=`, `+`, `-` and `|` as part of a URL, so a span that ends in one (`==see www.a.com==`) or an email that starts in one (`++a@b.co++`) would lose its delimiter to the link: each engine offers that run to its span rules, and shortens the link when a span takes it.

/** Which of GFM's two passes made a bare URL's link: the literal read while the text was tokenized, or the link made in the text left over. Each has its own rule for what may trail a URL. */
export type LiteralPass = 1 | 2;

/** A run of one of the span markers at an edge of a bare URL's text: `[start, end)`, and its character. */
export interface UrlRun {
  start: number;
  end: number;
  marker: string;
}

const RUN_MARKERS = `=+-|`;
const BRACE_OPEN = `{`;
const BRACE_CLOSE = `}`;

/**
 * The run of `=`, `+`, `-` or `|` that a bare URL's `text` ends in, if any. One attribute block may stand between the run and the end (`www.a.com=={.k}`): it ends the text, or, with `braceAfter`, it ends at the `}` right after the text, which pass 2 leaves outside a URL.
 */
export const closingRun = (
  text: string,
  braceAfter = false
): UrlRun | undefined => {
  let end = text.length;
  const closed = text.endsWith(BRACE_CLOSE);
  if (closed || braceAfter) {
    const open = text.lastIndexOf(BRACE_OPEN);
    const inner = text.slice(open + 1, closed ? -1 : undefined);
    if (open > 0 && inner && !inner.includes(BRACE_CLOSE)) end = open;
    else if (closed) return undefined;
  }
  const marker = text.charAt(end - 1);
  if (!marker || !RUN_MARKERS.includes(marker)) return undefined;
  let start = end - 1;
  while (start > 0 && text.charAt(start - 1) === marker) start--;
  return { start, end, marker };
};

/** The run of `+` or `-` a bare email's `text` starts with, if any: an address may hold both before its `@`. */
export const openingRun = (text: string): UrlRun | undefined => {
  const marker = text.charAt(0);
  if (marker !== `+` && marker !== `-`) return undefined;
  let end = 1;
  while (text.charAt(end) === marker) end++;
  return { start: 0, end, marker };
};

/**
 * The link a bare URL's text `text` still makes when only `[0, cut)` of it is read, by the rule of the pass that made it: where its text ends, leaving what that pass lets trail a URL, and its `href`. `undefined` when what is left is no URL.
 */
export const cutLiteral = (
  text: string,
  cut: number,
  pass: LiteralPass
): Literal | undefined => {
  if (pass === 1) return literalAt(new Scanner(text, cut), 0);
  const [first] = segments(text.slice(0, cut));
  return first?.href !== undefined && first.start === 0
    ? { end: first.end, href: first.href }
    : undefined;
};

/** The address a bare email's text `text` makes from `from` to its end, by the rule of the pass that made it, or `undefined` when that is not a whole address. */
export const restAddress = (
  text: string,
  from: number,
  pass: LiteralPass
): Literal | undefined => {
  const rest = text.slice(from);
  const literal =
    pass === 1
      ? literalAt(new Scanner(rest, rest.length), 0)
      : cutLiteral(rest, rest.length, 2);
  return literal?.end === rest.length && literal.href.startsWith(`mailto:`)
    ? literal
    : undefined;
};

/** Which pass made a link a span scan built, which the tree no longer tells: a link cut from one keeps its pass, and a link of text read again is pass 2's. */
export const linkPasses = new WeakMap<object, LiteralPass>();

/** The shape of a node {@link bareLinkText} reads. */
interface LinkLike {
  type: string;
  url?: unknown;
  value?: unknown;
  children?: readonly LinkLike[] | undefined;
  position?:
    | {
        start: { offset?: number | undefined };
        end: { offset?: number | undefined };
      }
    | undefined;
}

/**
 * The text of `node` when it is a link GFM made of a bare URL, or `undefined`. Such a link holds one text, its URL is that text (after `http://` for a `www.` URL, `mailto:` for an address), and the text is all of it: a link pass 1 made has its text's position, one pass 2 made has none, where a written link's text (`[text](url)`, `<url>`) starts after its bracket.
 */
export const bareLinkText = (
  node: LinkLike | undefined
): string | undefined => {
  if (node?.type !== `link` || node.children?.length !== 1) return undefined;
  const [text] = node.children;
  const { url } = node;
  const value = text?.value;
  if (text?.type !== `text` || typeof value !== `string` || !value) {
    return undefined;
  }
  if (url !== value && url !== `http://${value}` && url !== `mailto:${value}`) {
    return undefined;
  }
  const at = node.position;
  if (!at) return value;
  return text.position?.start.offset === at.start.offset &&
    text.position?.end.offset === at.end.offset
    ? value
    : undefined;
};

/**
 * Which pass made a positioned bare URL's link `[start, end)` of `source`, read as markdown-it reads it: pass 1 when a literal starts there with `previous` before it and ends where the link does.
 */
export const passAt = (
  source: string,
  start: number,
  end: number,
  previous: number
): LiteralPass =>
  literalAt(new Scanner(source, end), start, previous)?.end === end ? 1 : 2;

// remark-gfm's mdast extension for bare URLs, as the processor's data lists it: the one that makes their links.
const makesLiterals = (entry: unknown): boolean =>
  Array.isArray(entry)
    ? entry.some(makesLiterals)
    : typeof entry === `object` &&
      entry !== null &&
      `enter` in entry &&
      typeof entry.enter === `object` &&
      entry.enter !== null &&
      `literalAutolink` in entry.enter;

/** Whether a unified processor's `data` has remark-gfm's bare URLs. Read it when the tree is transformed, so the plugins may be listed in any order. */
export const gfmAutolinksEnabled = (data: object): boolean =>
  makesLiterals(Reflect.get(data, `fromMarkdownExtensions`));

/** The nodes of `tree` that are links or inside one, where GFM links no bare URL. */
export const insideLinks = (tree: LinkLike): WeakSet<object> => {
  const inside = new WeakSet<object>();
  const stack: Array<{ node: LinkLike; linked: boolean }> = [
    { node: tree, linked: false }
  ];
  for (let next = stack.pop(); next; next = stack.pop()) {
    const linked =
      next.linked ||
      next.node.type === `link` ||
      next.node.type === `linkReference`;
    if (linked) inside.add(next.node);
    for (const child of next.node.children ?? []) {
      stack.push({ node: child, linked });
    }
  }
  return inside;
};
