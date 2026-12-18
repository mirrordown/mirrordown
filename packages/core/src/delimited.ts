import { isMasked } from "./escapes.js";
import { delimiterFlanking, type Neighbour } from "./flanking.js";
import type { PhrasingLike } from "./github-alerts/index.js";
import {
  createSpanTransform,
  type SpanNodes,
  type SpanTransform
} from "./spans.js";

// The scan behind `==mark==`, `++ins++`, `--del--` and `||spoiler||`, shared by the remark and Sätteri plugins. It ports markdown-it's delimiter algorithm (the one markdown-it-mark and markdown-it-ins use), so all three engines pair delimiters the same way: runs of the marker split into two-character delimiters that open or close by emphasis-style flanking, each closer pairs with the nearest open opener, pairs nest, and the odd marker of an odd-length run stays outside the tag. It works on one parent's children: text is scanned, other nodes are opaque. It is pure; remark runs it on mutable nodes, Sätteri on read-only ones (it builds new nodes and reuses the rest).

/** A marker whose doubled form delimits a span: `==`, `++`, `--` or `||`. */
export type DelimiterMarker = `=` | `+` | `-` | `|`;

// What markdown-it sees beside a run at the edge of a text node: inside an inline parent, that parent's own delimiter (`*`, `[`, `~`…), which is punctuation; at the edge of a block's inline content, the space markdown-it assumes there.
const INLINE_PARENTS = new Set([
  `delete`,
  `emphasis`,
  `insert`,
  `link`,
  `linkReference`,
  `mark`,
  `spoiler`,
  `spoilerContent`,
  `strong`,
  `subscript`,
  `superscript`
]);

// markdown-it's `maxNesting`, which `kbd.ts` stops nested keys at too: a pair nested deeper than this stays text. Sätteri rejects a whole document whose content nests deeper than 128 levels, so the bound is what lets all three engines render the same thing there.
const MAX_DEPTH = 100;

// markdown-it's isWhiteSpace, and isMdAsciiPunct || isPunctChar (Unicode P and S). A masked character is punctuation, and no character of the text: where the source has an escape or a character reference, markdown-it reads the escaped character or the `;` before a run, and the `\` or the `&` after it, all of them ASCII.
const WHITESPACE =
  /^[\t\n\v\f\r \u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]$/u;
const PUNCTUATION = /^[\p{P}\p{S}]$/u;
const classify = (char: string): Neighbour =>
  isMasked(char)
    ? { kind: `punctuation` }
    : {
        kind: WHITESPACE.test(char)
          ? `whitespace`
          : PUNCTUATION.test(char)
            ? `punctuation`
            : `other`,
        codePoint: char.codePointAt(0)
      };

// The whole character that ends before `index`, or starts at it: markdown-it joins a surrogate pair before it classifies the character.
const charBefore = (value: string, index: number): string => {
  const pair = value.slice(Math.max(index - 2, 0), index);
  return pair.codePointAt(0)! > 0xff_ff ? pair : pair.slice(-1);
};
const charAt = (value: string, index: number): string =>
  String.fromCodePoint(value.codePointAt(index)!);

interface Delimiter {
  open: boolean;
  close: boolean;
  /** Index of the paired closer in the delimiter list, or -1. */
  end: number;
  /** Index among the items; consecutive values are delimiters of one run. */
  item: number;
}

// Where an item's characters are in the text node they were read from: the child's index, and the range of its value.
interface At {
  child: number;
  from: number;
  to: number;
}

type Item<N> = (
  | { kind: `text`; value: string }
  | { kind: `node`; node: N }
  | { kind: `delimiter` }
  | { kind: `opening` }
  | { kind: `closing` }
) & { at?: At };

interface LinePoint {
  line: number;
  column: number;
  offset?: number | undefined;
}

// A point, where it carries its line (unist's always do).
const linePoint = (point: object | undefined): LinePoint | undefined =>
  point &&
  `line` in point &&
  typeof point.line === `number` &&
  `column` in point &&
  typeof point.column === `number`
    ? {
        line: point.line,
        column: point.column,
        offset:
          `offset` in point && typeof point.offset === `number`
            ? point.offset
            : undefined
      }
    : undefined;

// A node's position, where its points carry their lines.
const lineSpan = (
  node: PhrasingLike | undefined
): { start: LinePoint; end: LinePoint } | undefined => {
  const start = linePoint(node?.position?.start);
  const end = linePoint(node?.position?.end);
  return start && end ? { start, end } : undefined;
};

const LINE_ENDINGS = /\r\n|\r|\n/g;
const LEADING_LINE_ENDING = /^(?:\r\n|\r|\n)/;

/**
 * markdown-it's `balance_pairs` for a single marker. Every delimiter has `length: 0`, as in markdown-it-mark, so the emphasis "rule of 3" never applies.
 */
const balancePairs = (delimiters: Delimiter[]): void => {
  const jumps: number[] = [];
  const openersBottom = [-1, -1, -1, -1, -1, -1];
  let headerIdx = 0;
  let lastItem = -2;
  delimiters.forEach((closer, closerIdx) => {
    jumps.push(0);
    if (lastItem !== closer.item - 1) headerIdx = closerIdx;
    lastItem = closer.item;
    if (!closer.close) return;
    const bottom = closer.open ? 3 : 0;
    const minOpenerIdx = openersBottom[bottom] ?? -1;
    let openerIdx = headerIdx - (jumps[headerIdx] ?? 0) - 1;
    let newMinOpenerIdx = openerIdx;
    for (; openerIdx > minOpenerIdx; openerIdx -= (jumps[openerIdx] ?? 0) + 1) {
      const opener = delimiters[openerIdx];
      if (!opener?.open || opener.end >= 0) continue;
      const lastJump =
        openerIdx > 0 && delimiters[openerIdx - 1]?.open === false
          ? (jumps[openerIdx - 1] ?? 0) + 1
          : 0;
      jumps[closerIdx] = closerIdx - openerIdx + lastJump;
      jumps[openerIdx] = lastJump;
      closer.open = false;
      opener.end = closerIdx;
      opener.close = false;
      newMinOpenerIdx = -1;
      lastItem = -2;
      break;
    }
    if (newMinOpenerIdx !== -1) openersBottom[bottom] = newMinOpenerIdx;
  });
};

const withAt = (at: At | undefined): { at?: At } => (at ? { at } : {});

const PUNCTUATION_MARKUP: Neighbour = { kind: `punctuation` };
const WHITESPACE_EDGE: Neighbour = { kind: `whitespace` };
const off = (): boolean => false;

/**
 * Build the delimiter scan for one marker: `=` (mark), `+` (ins), `-` (del) or `|` (spoiler). Pairs nested deeper than `maxDepth` stay text; pass a lower bound when a wrapper is more than one node deep (a spoiler is two), so the nodes stay within what Sätteri accepts. `cjkFriendly` says, each time the scan runs, whether runs flank by the CJK-friendly amendment (see `delimiterFlanking`); by default they flank as in CommonMark.
 */
export const createDelimitedTransform = <N extends PhrasingLike>(
  marker: DelimiterMarker,
  nodes: SpanNodes<N>,
  maxDepth = MAX_DEPTH,
  cjkFriendly: () => boolean = off
): SpanTransform<N> =>
  createSpanTransform(nodes, (children, parentType, { text, wrap }, source) => {
    const edge = INLINE_PARENTS.has(parentType)
      ? PUNCTUATION_MARKUP
      : WHITESPACE_EDGE;
    const amended = cjkFriendly();
    // The text a sibling shows beside this one: an abbreviation is the plain text markdown-it still sees there (it applies abbreviations after inline parsing).
    const textOf = (
      sibling: N | undefined,
      side: `before` | `after`
    ): string | undefined => {
      const node =
        sibling?.type === `abbr`
          ? sibling.children?.at(side === `before` ? -1 : 0)
          : sibling;
      return node?.type === `text` && node.value ? node.value : undefined;
    };
    // The character beside a text node, from its sibling: a break is a line ending, unless it follows the run and was written as a backslash, which is then the character markdown-it reads there; any other node ends in its own delimiter or markup.
    const beside = (
      sibling: N | undefined,
      side: `before` | `after`
    ): Neighbour => {
      if (!sibling) return edge;
      const value = textOf(sibling, side);
      if (value !== undefined) {
        return classify(
          side === `before` ? charBefore(value, value.length) : charAt(value, 0)
        );
      }
      if (sibling.type !== `break`) return PUNCTUATION_MARKUP;
      // Only the source tells a backslash break from one written as trailing spaces.
      const start = sibling.position?.start.offset;
      return side === `after` &&
        start !== undefined &&
        source?.charAt(start) === `\\`
        ? PUNCTUATION_MARKUP
        : WHITESPACE_EDGE;
    };
    // The character before the one that ends at `i` in the text of child `index`: what a variation selector there belongs to, under the amendment. A selector that ends a sibling's text is read in that text; one that is a sibling's whole text is taken to follow nothing.
    const twoBefore =
      (value: string, i: number, index: number) => (): Neighbour => {
        if (i > 1) return classify(charBefore(value, i - 1));
        if (i === 1) return beside(children[index - 1], `before`);
        const sibling = textOf(children[index - 1], `before`);
        return sibling !== undefined && sibling.length > 1
          ? classify(charBefore(sibling, sibling.length - 1))
          : WHITESPACE_EDGE;
      };

    // markdown-it-mark's tokenizer: text between runs is one item, as markdown-it's pending text becomes one token.
    const items: Array<Item<N>> = [];
    const delimiters: Delimiter[] = [];
    children.forEach((child, index) => {
      const value = child.type === `text` ? child.value : undefined;
      if (value === undefined) {
        items.push({ kind: `node`, node: child });
        return;
      }
      let pending = ``;
      let pendingFrom = 0;
      const at = (from: number, to: number): At => ({ child: index, from, to });
      const flush = (): void => {
        if (pending) {
          items.push({
            kind: `text`,
            value: pending,
            at: at(pendingFrom, pendingFrom + pending.length)
          });
        }
        pending = ``;
      };
      let i = 0;
      while (i < value.length) {
        let end = i;
        while (value.charAt(end) === marker) end++;
        if (end - i < 2) {
          if (!pending) pendingFrom = i;
          pending += value.slice(i, Math.max(end, i + 1));
          i = Math.max(end, i + 1);
          continue;
        }
        const last =
          i > 0
            ? classify(charBefore(value, i))
            : beside(children[index - 1], `before`);
        const next =
          end < value.length
            ? classify(charAt(value, end))
            : beside(children[index + 1], `after`);
        const { left: open, right: close } = delimiterFlanking(
          last,
          next,
          amended,
          twoBefore(value, i, index)
        );
        flush();
        let length = end - i;
        let from = i;
        if (length % 2) {
          items.push({ kind: `text`, value: marker, at: at(from, from + 1) });
          from++;
          length--;
        }
        for (let pair = 0; pair < length; pair += 2, from += 2) {
          if (open || close) {
            delimiters.push({ open, close, end: -1, item: items.length });
            items.push({ kind: `delimiter`, at: at(from, from + 2) });
          } else {
            items.push({
              kind: `text`,
              value: marker + marker,
              at: at(from, from + 2)
            });
          }
        }
        i = end;
      }
      flush();
    });

    balancePairs(delimiters);
    if (!delimiters.some(({ end }) => end >= 0)) return children;

    // markdown-it-mark's postProcess: paired delimiters become tags, and the odd marker of an odd-length closing run moves after the closing tags.
    const lone: number[] = [];
    // The closers of the pairs around the current delimiter, innermost last. Pairs never cross, so a pair is left behind once the scan passes its closer.
    const around: number[] = [];
    for (const [index, delimiter] of delimiters.entries()) {
      const closer = delimiters[delimiter.end];
      if (!closer) continue;
      while ((around.at(-1) ?? Infinity) < index) around.pop();
      // A pair nested too deep stays the markers it was written as (see `MAX_DEPTH`).
      if (around.length >= maxDepth) continue;
      around.push(delimiter.end);
      items[delimiter.item] = {
        kind: `opening`,
        ...withAt(items[delimiter.item]?.at)
      };
      items[closer.item] = {
        kind: `closing`,
        ...withAt(items[closer.item]?.at)
      };
      const previous = items[closer.item - 1];
      if (previous?.kind === `text` && previous.value === marker) {
        lone.push(closer.item - 1);
      }
    }
    for (const i of lone.toReversed()) {
      let j = i + 1;
      while (items[j]?.kind === `closing`) j++;
      j--;
      const moved = items[i];
      const target = items[j];
      if (i !== j && moved && target) {
        items[i] = target;
        items[j] = moved;
      }
    }

    // A built node's place, read from the text nodes its first and last characters came from: exact where it starts or ends with one of them, and otherwise by its lines, which is what recognition after this reads (the steps and tabs that end at a line written without their `>`). Text that starts with a line ending is placed on the line after it, as a rebuilt paragraph's is.
    const place = (
      node: N,
      first: At | undefined,
      last: At | undefined,
      raw: string
    ): void => {
      const from =
        first?.from === 0 ? lineSpan(children[first.child]) : undefined;
      const lastChild = last ? children[last.child] : undefined;
      const to =
        last && last.to === lastChild?.value?.length
          ? lineSpan(lastChild)
          : undefined;
      const endings = raw.match(LINE_ENDINGS)?.length ?? 0;
      const start =
        from?.start ??
        (to && {
          line: to.end.line - endings + (LEADING_LINE_ENDING.test(raw) ? 1 : 0),
          column: 1
        });
      const end =
        to?.end ?? (from && { line: from.start.line + endings, column: 1 });
      if (start && end) node.position = { start, end };
    };

    // Fold the flat items into nested wrappers, merging adjacent text.
    const root: N[] = [];
    const stack: Array<{ nodes: N[]; first: At | undefined; raw: string }> = [
      { nodes: root, first: undefined, raw: `` }
    ];
    let buffer = ``;
    let bufferFirst: At | undefined;
    let bufferLast: At | undefined;
    const append = (node: N): void => {
      (stack.at(-1)?.nodes ?? root).push(node);
    };
    const raw = (value: string): void => {
      for (const level of stack) level.raw += value;
    };
    const flushText = (): void => {
      if (!buffer) return;
      const node = text(buffer);
      place(node, bufferFirst, bufferLast, buffer);
      append(node);
      buffer = ``;
      bufferFirst = undefined;
    };
    for (const item of items) {
      if (item.kind === `text` || item.kind === `delimiter`) {
        const value = item.kind === `text` ? item.value : marker + marker;
        if (!buffer) bufferFirst = item.at;
        bufferLast = item.at;
        buffer += value;
        raw(value);
      } else if (item.kind === `node`) {
        flushText();
        append(item.node);
      } else if (item.kind === `opening`) {
        flushText();
        raw(marker + marker);
        stack.push({ nodes: [], first: item.at, raw: marker + marker });
      } else {
        flushText();
        raw(marker + marker);
        const level = stack.pop();
        const node = wrap(level?.nodes ?? []);
        place(node, level?.first, item.at, level?.raw ?? ``);
        append(node);
      }
    }
    flushText();
    return root;
  });
