// markdown-it types the values in `env` and `meta` as unknown; the casts read the keys this module writes.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import type {
  MarkdownIt,
  RenderRule,
  RuleBlock,
  StateCore,
  StateInline,
  Token
} from "@mirrordown/core/markdown-it";
import { normalizeUri } from "./normalize-uri.js";

const OPEN = `gfm_footnote_definition_open`;
const CLOSE = `gfm_footnote_definition_close`;
const REF = `gfm_footnote_ref`;
const SECTION_OPEN = `gfm_footnotes_open`;
const SECTION_CLOSE = `gfm_footnotes_close`;

const BRACKET_OPEN = 0x5b;
const BRACKET_CLOSE = 0x5d;
const CARET = 0x5e;
const COLON = 0x3a;
const BACKSLASH = 0x5c;

// The labels a document defines, by the set of link reference definitions they were read beside: a plugin that gives part of the page definitions of its own (a prompt's preview, which is a document of its own in remark and Sätteri) gives it footnote labels of its own too, as micromark parses such a part apart from the page. Started afresh for each document.
const DEFINED = Symbol(`gfmFootnotesDefined`);
interface FootnoteEnv {
  [DEFINED]?: WeakMap<object, Set<string>>;
  references?: object;
}

// Each extends `Token.meta`'s record, so the record can be read as one.
interface DefinitionMeta extends Record<string, unknown> {
  key: string;
}

interface RefMeta extends Record<string, unknown> {
  key: string;
  label: string;
  /** The footnote's number, by its first reference. */
  number: number;
  /** Which reference to the footnote this is, from 1. */
  reuse: number;
}

// The labels in effect where the parser is now, created with the link reference definitions' object when there is none yet, so that the page's labels and a part's stay apart.
const definedHere = (
  env: FootnoteEnv,
  create: boolean
): Set<string> | undefined => {
  const scopes = env[DEFINED];
  if (!scopes) return undefined;
  if (!create) return env.references ? scopes.get(env.references) : undefined;
  env.references ??= {};
  const scope = env.references;
  let defined = scopes.get(scope);
  if (!defined) {
    defined = new Set();
    scopes.set(scope, defined);
  }
  return defined;
};

const isLineEndingOrSpace = (code: number): boolean =>
  code === 0x20 || code === 0x09 || code === 0x0a || code === 0x0d;

/**
 * Where a footnote label that starts at `start` (after `[^`) ends: the index of its `]`, or -1. As micromark-extension-gfm-footnote reads one: no whitespace and no unescaped `[` or `]` inside, `\` escaping either bracket or itself, at least one character, at most 999.
 */
const labelEnd = (src: string, start: number, max: number): number => {
  let size = 0;
  let pos = start;
  while (pos < max) {
    const code = src.charCodeAt(pos);
    if (
      size > 999 ||
      code === BRACKET_OPEN ||
      isLineEndingOrSpace(code) ||
      (code === BRACKET_CLOSE && size === 0)
    ) {
      return -1;
    }
    if (code === BRACKET_CLOSE) return pos;
    size++;
    pos++;
    if (code === BACKSLASH && pos < max) {
      const next = src.charCodeAt(pos);
      if (
        next === BRACKET_OPEN ||
        next === BACKSLASH ||
        next === BRACKET_CLOSE
      ) {
        size++;
        pos++;
      }
    }
  }
  return -1;
};

// micromark's `normalizeIdentifier`: labels hold no whitespace to collapse, so only the case is folded.
const identifier = (label: string): string => label.toLowerCase().toUpperCase();

// As mdast-util-to-hast writes it into the ids.
const safeId = (key: string): string => normalizeUri(key.toLowerCase());

const definition: RuleBlock = (state, startLine, endLine, silent) => {
  if (state.sCount[startLine]! - state.blkIndent >= 4) return false;
  const src = state.src;
  const start = state.bMarks[startLine]! + state.tShift[startLine]!;
  const max = state.eMarks[startLine]!;
  if (
    src.charCodeAt(start) !== BRACKET_OPEN ||
    src.charCodeAt(start + 1) !== CARET
  ) {
    return false;
  }
  const end = labelEnd(src, start + 2, max);
  if (end < 0 || src.charCodeAt(end + 1) !== COLON) return false;
  if (silent) return true;

  const key = identifier(src.slice(start + 2, end));
  definedHere(state.env, true)?.add(key);

  // The whitespace after the colon is the marker's, however much there is: the first line's content starts right after it.
  let contentStart = end + 2;
  while (
    contentStart < max &&
    (src.charCodeAt(contentStart) === 0x20 ||
      src.charCodeAt(contentStart) === 0x09)
  ) {
    contentStart++;
  }

  const open = state.push(OPEN, ``, 1);
  open.block = true;
  open.meta = { key } satisfies DefinitionMeta;
  open.map = [startLine, 0];

  const oldBMark = state.bMarks[startLine]!;
  const oldTShift = state.tShift[startLine]!;
  const oldSCount = state.sCount[startLine]!;
  const oldBsCount = state.bsCount[startLine]!;
  // The column the content starts at, which a tab after a marker in it (`[^a]: -\tcode`) is measured from.
  let column = oldBsCount;
  for (let pos = oldBMark; pos < contentStart; pos++) {
    column += src.charCodeAt(pos) === 0x09 ? 4 - (column % 4) : 1;
  }
  const oldParentType = state.parentType;
  // The content goes on with lines indented four columns past the definition's container, or lazily, as a list item's does.
  state.blkIndent += 4;
  state.bMarks[startLine] = contentStart;
  state.tShift[startLine] = 0;
  state.sCount[startLine] = state.blkIndent;
  // The line counts as indented `blkIndent` columns, wherever its content starts. The rules that read a marker on it add `bsCount` to that to find a tab's stop, so it holds what is left of the real column.
  state.bsCount[startLine] = (((column - state.blkIndent) % 4) + 4) % 4;
  state.parentType = `footnote`;

  state.md.block.tokenize(state, startLine, endLine);

  state.parentType = oldParentType;
  state.blkIndent -= 4;
  state.bMarks[startLine] = oldBMark;
  state.tShift[startLine] = oldTShift;
  state.sCount[startLine] = oldSCount;
  state.bsCount[startLine] = oldBsCount;

  open.map[1] = state.line;
  const close = state.push(CLOSE, ``, -1);
  close.block = true;
  return true;
};

const reference = (state: StateInline, silent: boolean): boolean => {
  const src = state.src;
  const start = state.pos;
  if (
    src.charCodeAt(start) !== BRACKET_OPEN ||
    src.charCodeAt(start + 1) !== CARET
  ) {
    return false;
  }
  const defined = definedHere(state.env, false);
  if (!defined?.size) return false;
  const end = labelEnd(src, start + 2, state.posMax);
  if (end < 0) return false;
  const label = src.slice(start + 2, end);
  const key = identifier(label);
  if (!defined.has(key)) return false;
  if (!silent) {
    const token = state.push(REF, `sup`, 0);
    token.meta = { key, label, number: 0, reuse: 0 } satisfies RefMeta;
  }
  state.pos = end + 1;
  return true;
};

// One at a time: a spread passes every token as an argument, and a footnote referenced thousands of times has more back-links than a call takes.
const append = (target: Token[], tokens: readonly Token[]): void => {
  for (const token of tokens) target.push(token);
};

interface Definition {
  open: Token;
  tokens: Token[];
}

// The back-links a footnote ends with, one for each reference to it, as mdast-util-to-hast writes them.
const backReferences = (
  TokenClass: StateCore["Token"],
  id: string,
  index: number,
  count: number,
  separator: string
): Token[] => {
  const tokens: Token[] = [];
  const text = (content: string): void => {
    const token = new TokenClass(`text`, ``, 0);
    token.content = content;
    tokens.push(token);
  };
  for (let reuse = 1; reuse <= count; reuse++) {
    if (reuse > 1) text(separator);
    const suffix = reuse > 1 ? `-${reuse}` : ``;
    const open = new TokenClass(`link_open`, `a`, 1);
    open.attrs = [
      [`href`, `#user-content-fnref-${id}${suffix}`],
      [`data-footnote-backref`, ``],
      [`aria-label`, `Back to reference ${index + 1}${suffix}`],
      [`class`, `data-footnote-backref`]
    ];
    tokens.push(open);
    text(`↩`);
    if (reuse > 1) {
      tokens.push(new TokenClass(`gfm_footnote_backref_sup_open`, `sup`, 1));
      text(String(reuse));
      tokens.push(new TokenClass(`gfm_footnote_backref_sup_close`, `sup`, -1));
    }
    tokens.push(new TokenClass(`link_close`, `a`, -1));
  }
  return tokens;
};

const blockToken = (
  TokenClass: StateCore["Token"],
  type: string,
  tag: string,
  nesting: 1 | -1,
  level: number
): Token => {
  const token = new TokenClass(type, tag, nesting);
  token.block = true;
  token.level = level;
  return token;
};

// Takes the definitions out of the document, numbers the references in the order remark-gfm numbers them (the page first, then each footnote's text in turn), and writes the footnotes at the end of the document, as mdast-util-to-hast writes them.
const footer = (state: StateCore): void => {
  const TokenClass = state.Token;
  const definitions = new Map<string, Definition>();
  const body: Token[] = [];
  // A definition nested in another is taken out of it too, and the first of a label's definitions in the document is its footnote.
  const outer: Token[][] = [];
  let out = body;
  for (const token of state.tokens) {
    if (token.type === OPEN) {
      const found: Definition = { open: token, tokens: [] };
      const { key } = token.meta as DefinitionMeta;
      if (!definitions.has(key)) definitions.set(key, found);
      outer.push(out);
      out = found.tokens;
    } else if (token.type === CLOSE) {
      out = outer.pop() ?? body;
    } else {
      out.push(token);
    }
  }
  if (definitions.size === 0) return;

  const order: string[] = [];
  const numbers = new Map<string, number>();
  const counts = new Map<string, number>();
  const number = (tokens: Token[]): void => {
    for (const token of tokens) {
      if (token.type !== `inline` || !token.children) continue;
      for (const child of token.children) {
        if (child.type !== REF) continue;
        const meta = child.meta as RefMeta;
        if (!definitions.has(meta.key)) {
          // A label defined only where the document's definitions are not (a part a plugin removed): it reads as written.
          child.type = `text`;
          child.content = `[^${meta.label}]`;
          continue;
        }
        let index = numbers.get(meta.key);
        if (index === undefined) {
          index = order.length;
          order.push(meta.key);
          numbers.set(meta.key, index);
        }
        const reuse = (counts.get(meta.key) ?? 0) + 1;
        counts.set(meta.key, reuse);
        meta.number = index + 1;
        meta.reuse = reuse;
        // What the reference reads as, for plugins that read a heading's text (slug).
        child.content = String(index + 1);
      }
    }
  };
  number(body);
  // References inside a footnote count once the page's have, footnote by footnote, including footnotes that only a footnote references.
  // The array's iterator reads the keys added while it runs.
  for (const key of order) number(definitions.get(key)!.tokens);

  if (order.length === 0) {
    state.tokens = body;
    return;
  }

  const section: Token[] = [
    blockToken(TokenClass, SECTION_OPEN, `section`, 1, 0)
  ];
  const heading = blockToken(TokenClass, `heading_open`, `h2`, 1, 1);
  heading.markup = `##`;
  heading.attrs = [
    [`class`, `sr-only`],
    [`id`, `footnote-label`]
  ];
  const title = new TokenClass(`inline`, ``, 0);
  title.level = 2;
  title.content = `Footnotes`;
  const text = new TokenClass(`text`, ``, 0);
  text.content = `Footnotes`;
  title.children = [text];
  section.push(
    heading,
    title,
    blockToken(TokenClass, `heading_close`, `h2`, -1, 1),
    blockToken(TokenClass, `gfm_footnotes_list_open`, `ol`, 1, 1)
  );

  for (const [index, key] of order.entries()) {
    const { open, tokens } = definitions.get(key)!;
    const id = safeId(key);
    const item = blockToken(TokenClass, `gfm_footnote_item_open`, `li`, 1, 2);
    item.attrs = [[`id`, `user-content-fn-${id}`]];
    section.push(item);
    // The content keeps its nesting, under the list item.
    const shift = 3 - (open.level + 1);
    for (const token of tokens) token.level += shift;
    append(section, tokens);

    const count = counts.get(key) ?? 0;
    const last = tokens.at(-1);
    const paragraph = tokens.at(-2);
    if (
      last?.type === `paragraph_close` &&
      last.tag === `p` &&
      paragraph?.type === `inline`
    ) {
      // The back-links close the last paragraph, after a space.
      const separator = new TokenClass(`text`, ``, 0);
      separator.content = ` `;
      paragraph.children ??= [];
      paragraph.children.push(separator);
      append(
        paragraph.children,
        backReferences(TokenClass, id, index, count, ` `)
      );
    } else {
      // Otherwise they follow the content, each on a line of its own as hast's line breaks put them.
      const links = new TokenClass(`inline`, ``, 0);
      links.level = 3;
      links.children = backReferences(TokenClass, id, index, count, `\n`);
      section.push(links);
    }
    section.push(
      blockToken(TokenClass, `gfm_footnote_item_close`, `li`, -1, 2)
    );
  }
  section.push(
    blockToken(TokenClass, `gfm_footnotes_list_close`, `ol`, -1, 1),
    blockToken(TokenClass, SECTION_CLOSE, `section`, -1, 0)
  );
  state.tokens = [...body, ...section];
};

/**
 * GFM's footnotes: `[^label]` references a `[^label]:` definition written anywhere in the document, and the footnotes are written at its end, numbered by their first reference, with the markup remark-gfm and Sätteri write.
 */
export const footnotes = (md: MarkdownIt): void => {
  md.core.ruler.before(`block`, `gfm_footnote_start`, (state) => {
    (state.env as FootnoteEnv)[DEFINED] = new WeakMap();
  });
  // Before link reference definitions, which would read `[^1]: x` as one. A definition starts a container, so it ends a paragraph or a quote's lazy line.
  md.block.ruler.before(`reference`, `gfm_footnote_definition`, definition, {
    alt: [`paragraph`, `reference`, `blockquote`]
  });
  // Before links: a reference is never a link's label, and a link whose text holds one is no link (markdown-it gives up on a label that holds a token starting with `[`), as Sätteri reads it.
  md.inline.ruler.before(`link`, `gfm_footnote_ref`, reference);
  // Late, once every rule that reads a block's text has read the footnotes where they are written: the plugins that change the page's markup afterwards (sectionize, slug, lightbox…) see the footnotes where remark's rehype plugins do.
  md.core.ruler.push(`gfm_footnote_tail`, footer);

  const escape = md.utils.escapeHtml;
  const renderReference: RenderRule = (tokens, index): string => {
    const meta = tokens[index]?.meta as RefMeta;
    const id = escape(safeId(meta.key));
    const suffix = meta.reuse > 1 ? `-${meta.reuse}` : ``;
    return `<sup><a href="#user-content-fn-${id}" id="user-content-fnref-${id}${suffix}" data-footnote-ref aria-describedby="footnote-label">${meta.number}</a></sup>`;
  };
  md.renderer.rules[REF] = renderReference;
  md.renderer.rules[SECTION_OPEN] = (): string =>
    `<section data-footnotes class="footnotes">`;
  md.renderer.rules[SECTION_CLOSE] = (): string => `</section>\n`;
};
