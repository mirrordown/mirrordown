import type { Properties } from "hast";
import {
  bareLinkText,
  linkPasses,
  segments,
  type LiteralPass
} from "./autolink-literals.js";
import type { ReadAttributes } from "./cut-attributes.js";
import {
  escapedIndices,
  maskEscaped,
  restoreText,
  textEscapes,
  unmaskEscaped,
  unmaskedIndices,
  type TextLikeNode
} from "./escapes.js";
import type { PhrasingLike } from "./github-alerts/index.js";
import {
  addProperties,
  claimTrailingAttributes,
  leadingAttributes
} from "./span-attributes.js";
import { someNode } from "./visit.js";

// The plumbing shared by core's inline span scans (`delimited.ts`, `kbd.ts`): tracking the nodes a scan builds, and masking escaped characters for engines whose nodes are read-only.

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
 * Gives `node`, which a span scan built from a stretch of its parent's children, the lines it is on, which the plugins that read syntax by lines need (steps, tabs, attrs): `from` is the child the stretch starts at the start of, `to` the child it ends at the end of, and `raw` its text. A point a child gives is exact; one it does not is placed by the line endings in `raw`, at the first column and without an offset. A text that starts with a line ending is placed on the line after it.
 */
export const placeByLines = (
  node: PhrasingLike,
  from: PhrasingLike | undefined,
  to: PhrasingLike | undefined,
  raw: string
): void => {
  const first = lineSpan(from);
  const last = lineSpan(to);
  const endings = raw.match(LINE_ENDINGS)?.length ?? 0;
  const leading = LEADING_LINE_ENDING.test(raw) ? 1 : 0;
  const start =
    first?.start ??
    (last && { line: last.end.line - endings + leading, column: 1 });
  // A start at the first column is already past a leading line ending: it was placed by its lines alone, as above, since a parser starts no text with a line ending there.
  const end =
    last?.end ??
    (first && {
      line:
        first.start.line + endings - (first.start.column === 1 ? leading : 0),
      column: 1
    });
  if (start && end) node.position = { start, end };
};

// Where each line ending in a text's value ends, read once per text: the scans place many nodes in one text.
const endingsCache = new WeakMap<object, number[]>();
const lineEndingEnds = (child: PhrasingLike, value: string): number[] => {
  let ends = endingsCache.get(child);
  if (!ends) {
    ends = Array.from(
      value.matchAll(LINE_ENDINGS),
      (m) => m.index + m[0].length
    );
    endingsCache.set(child, ends);
  }
  return ends;
};

// How many of the sorted `ends` are at most `index`.
const countUpTo = (ends: readonly number[], index: number): number => {
  let low = 0;
  let high = ends.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (ends[middle]! <= index) low = middle + 1;
    else high = middle;
  }
  return low;
};

// The offset each line of a source starts at, kept for the last source asked about: a document's nodes are placed one after another.
let indexed: { source: string; starts: number[] } | undefined;
export const lineStartsOf = (source: string): number[] => {
  if (indexed?.source !== source) {
    const starts = [0];
    for (const match of source.matchAll(LINE_ENDINGS)) {
      starts.push(match.index + match[0].length);
    }
    indexed = { source, starts };
  }
  // Two equal strings that are not one object are compared to their ends each time they are asked about, once for every node placed: the document given last is kept, so the next question about it is answered at once.
  indexed.source = source;
  return indexed.starts;
};

// How much of a text child's value the source shows as written, read once per child, since a scan places many nodes in one text: how far its first line runs from its start, and how far each line runs back from that line's end in the source (keyed by that offset).
interface Written {
  prefix?: number;
  suffixes: Map<number, number>;
}
const writtenCache = new WeakMap<object, Written>();

// The source offset of `index` in a positioned text child, where the source shows it: read forward from the child's start on its first line, or back from the end of the line `index` is on (the child's end, or the line's last character, as a parser drops the spaces before a line ending). A reading counts only as far as the value and the source agree, so a line holding an escape or a reference, which the value writes differently, gives `undefined` before it.
const offsetIn = (
  child: PhrasingLike,
  value: string,
  index: number,
  source: string,
  line: number
): number | undefined => {
  const span = lineSpan(child);
  if (!span) return undefined;
  const { start, end } = span;
  let written = writtenCache.get(child);
  if (!written) {
    written = { suffixes: new Map() };
    writtenCache.set(child, written);
  }
  const ends = lineEndingEnds(child, value);
  const k = countUpTo(ends, index);
  const lineFrom = k === 0 ? 0 : ends[k - 1]!;
  const next = ends[k];
  const lineTo =
    next === undefined
      ? value.length
      : next - (value.slice(next - 2, next) === `\r\n` ? 2 : 1);
  const past = start.column === 1 && LEADING_LINE_ENDING.test(value);
  if (k === 0 && !past && start.offset !== undefined) {
    const from = start.offset;
    if (written.prefix === undefined) {
      let n = 0;
      while (
        n < value.length &&
        value.charCodeAt(n) === source.charCodeAt(from + n)
      ) {
        n++;
      }
      written.prefix = n;
    }
    if (index <= written.prefix) return from + index;
  }
  const starts = lineStartsOf(source);
  const lineStart = starts[line - 1];
  if (lineStart === undefined) return undefined;
  const backFrom = (lineEnd: number): number | undefined => {
    let same = written.suffixes.get(lineEnd);
    if (same === undefined) {
      same = 0;
      while (
        lineTo - same > lineFrom &&
        lineEnd - same > 0 &&
        value.charCodeAt(lineTo - same - 1) ===
          source.charCodeAt(lineEnd - same - 1)
      ) {
        same++;
      }
      written.suffixes.set(lineEnd, same);
    }
    return lineTo - index <= same && lineEnd - (lineTo - lineFrom) >= lineStart
      ? lineEnd - (lineTo - index)
      : undefined;
  };
  if (next === undefined && end.offset !== undefined && end.line === line) {
    const at = backFrom(end.offset);
    if (at !== undefined) return at;
  }
  if (next === undefined) return undefined;
  let lineEnd = (starts[line] ?? source.length + 1) - 1;
  while (/[\r\n \t]/.test(source.charAt(lineEnd - 1)) && lineEnd > lineStart) {
    lineEnd--;
  }
  return backFrom(lineEnd);
};

// The point at `index` in a positioned text child, as a node `placeByLines` reads: exact where the source shows it (see `offsetIn`), and otherwise by its lines, at the first column and without an offset. A child placed past a leading line ending (see `placeByLines`) counts its lines from after it. `skip`, the length of a line ending at `index` that the node being placed starts with, moves a point placed by its lines past it, as `placeByLines` places such a text.
const pointIn = (
  child: PhrasingLike | undefined,
  index: number,
  source: string | undefined,
  skip = 0
): PhrasingLike | undefined => {
  const span = lineSpan(child);
  const value = child?.value;
  if (!child || !span || value === undefined) return undefined;
  const ends = lineEndingEnds(child, value);
  const lineOf = (at: number): number =>
    span.start.line +
    countUpTo(ends, at) -
    (span.start.column === 1 &&
    LEADING_LINE_ENDING.test(value) &&
    ends[0]! <= at
      ? 1
      : 0);
  const line = lineOf(index);
  const offset =
    source === undefined
      ? undefined
      : offsetIn(child, value, index, source, line);
  const lineStart =
    source === undefined ? undefined : lineStartsOf(source)[line - 1];
  const point =
    offset !== undefined && lineStart !== undefined
      ? { line, column: offset - lineStart + 1, offset }
      : { line: lineOf(index + skip), column: 1 };
  return { type: `text`, position: { start: point, end: point } };
};

// The node a stretch of a child's characters is placed in: a run read at the edge of a bare URL is in the link's text.
const placedIn = (child: PhrasingLike | undefined): PhrasingLike | undefined =>
  child && bareLinkText(child) !== undefined ? child.children?.[0] : child;

/**
 * Places `node`, built by a span scan from `raw`, the characters of `children` from offset `from` in child `first.child` to offset `to` in child `last.child` (see `placeByLines`). A side that falls inside a text child is placed from the child, exactly where `source` shows it and otherwise by the child's lines, so a node built in the middle of one text, as the scans build most, still has the lines recognition reads, and a plugin that reads its source range reads the right one.
 */
export const placeInChildren = (
  node: PhrasingLike,
  children: readonly PhrasingLike[],
  first: { child: number; from: number } | undefined,
  last: { child: number; to: number } | undefined,
  raw: string,
  source?: string
): void => {
  const from = first && placedIn(children[first.child]);
  const to = last && placedIn(children[last.child]);
  placeByLines(
    node,
    first && first.from > 0
      ? pointIn(
          from,
          first.from,
          source,
          LEADING_LINE_ENDING.exec(raw)?.[0].length ?? 0
        )
      : from,
    last && to?.value !== undefined
      ? last.to === to.value.length
        ? to
        : pointIn(to, last.to, source)
      : undefined,
    raw
  );
};

/**
 * The pieces of `node`, a text a scan built from (masked) `value`, once it is read for GFM's bare URLs again, as markdown-it's pass over the text runs after its spans are read: the text itself when it has none, or its text and links, each placed in it.
 */
export const relinkText = <N extends PhrasingLike>(
  node: N,
  value: string,
  {
    text,
    link
  }: { text: (value: string) => N; link: (url: string, children: N[]) => N },
  source?: string
): N[] => {
  const { plain, at } = unmaskedIndices(value);
  const pieces = segments(plain);
  if (!pieces.some(({ href }) => href !== undefined)) return [node];
  return pieces.map((piece) => {
    const from = at(piece.start);
    const to = at(piece.end);
    const part = value.slice(from, to);
    const content = text(part);
    const place = { child: 0, from, to };
    placeInChildren(content, [node], place, place, part, source);
    if (piece.href === undefined) return content;
    const made = link(piece.href, [content]);
    placeInChildren(made, [node], place, place, part, source);
    linkPasses.set(made, 2);
    return made;
  });
};

/** How a scanned span becomes nodes. */
export interface SpanNodes<N extends PhrasingLike> {
  /** A text node with the given value. */
  text: (value: string) => N;
  /** The node a span's content is wrapped in (e.g. an mdast `mark`). */
  wrap: (children: N[]) => N;
  /** Gives a wrapper the attributes of the blocks written right after it (see `withSource`). By default they join its `data.hProperties`. */
  attributes?: (wrapper: N, properties: Properties) => void;
  /** A link to `url` holding `children`. With it, a scan reads GFM's bare URLs as markdown-it reads them before its own pass over the text: a span's run at the edge of one is offered to the scan, and the text a span cuts is read for bare URLs again (see `ScanContext`). */
  link?: (url: string, children: N[]) => N;
  /** Which of GFM's passes made a bare URL's `link`, where the tree tells it; otherwise the scan reads it from the source. */
  pass?: (link: N) => LiteralPass | undefined;
}

/** What a scan needs to know of where it runs. */
export interface ScanContext {
  /** Whether the text the scan cuts is read for GFM's bare URLs again: the document has them, and the parent is not inside a link. */
  autolinks?: boolean;
}

/** A node's source range, as unist positions carry it, and the `data` a rebuilt text node keeps its literal characters in. */
export type Positioned = Pick<TextLikeNode, `position` | `data`>;

/** A scan over one parent's children, and the nodes it created. */
export interface SpanTransform<N extends PhrasingLike> {
  /** Scan `children`, the children of a node of type `parentType`. Returns `children` itself when no span forms. Pass the document as `source` when the nodes' positions refer to it: a scan reads there what the tree does not keep, such as how a hard break was written. */
  (
    children: readonly N[],
    parentType?: string,
    source?: string,
    context?: ScanContext
  ): readonly N[];
  /** Whether `node` was built by this transform (a wrapper or a text node). */
  built: (node: object) => boolean;
  /** Gives a wrapper this transform built the attributes of a block written right after it. */
  attributes: (wrapper: N, properties: Properties) => void;
  /**
   * The transform for engines whose text values have escapes resolved and whose nodes are read-only, such as Sätteri: escaped characters are masked by aligning each positioned text node with `source`, using copies, and restored in the result. The text nodes of the result record their escaped characters in `data.escaped`, so the next plugin's scan still finds them. Returns the new children, or `undefined` when no span forms. Pass `inTableCell` when the children are inside a table cell that is not their parent, where `\|` is the table's pipe and not an escape. Pass `read` when the parser read the document's attribute blocks before the spans existed: each span then takes the blocks written right after it, which the parser left as text.
   */
  withSource: (
    children: ReadonlyArray<N & Positioned>,
    parentType: string,
    source: string,
    inTableCell?: boolean,
    read?: ReadAttributes,
    context?: ScanContext
  ) => N[] | undefined;
  /**
   * The alt of `image` once the spans this transform makes are taken out of it, or `undefined` when none forms. An image's alt is its description's plain text, and markdown-it writes no span's markers there (`![--a--](x)` has the alt `a`), where remark and Sätteri keep the description's text as it was written. A marker written escaped or as a character reference stays text: which ones were is read from `source`, from the image's `[` on. Pass `inTableCell` for an image inside a table cell, where `\|` is the table's pipe and not an escape.
   */
  alt: (
    image: PhrasingLike,
    source: string,
    inTableCell?: boolean
  ) => string | undefined;
}

/** A node whose children a span transform scans, in a tree whose nodes are read-only. */
export type SpanParent<N extends PhrasingLike> = Positioned & {
  type: string;
  children: ReadonlyArray<N & Positioned>;
};

/** What {@link scanSpans} needs of the tree a parent is in. */
export interface SpanHost<N extends PhrasingLike, P extends SpanParent<N>> {
  /** The document the nodes' positions refer to. */
  source: string;
  /** Reads an attribute block as the parser does, when the document has attribute blocks turned on (see `createAttributeReader`). */
  read?: ReadAttributes | undefined;
  /** Whether the document has GFM's bare URLs (see `ScanContext`). */
  autolinks?: boolean | undefined;
  /** The parent of a node, or `undefined` at the root. */
  parent: (node: P) => P | undefined;
  /** Replaces a node's children. */
  setChildren: (node: P, children: N[]) => void;
  /** Replaces a node's `data`. */
  setData: (node: P, data: Record<string, unknown>) => void;
}

/**
 * Runs `transform` over the children of `parent`, a node of a read-only tree (Sätteri's), and writes the result back through `host`. In a table cell, however far up, `\|` is the table's way to write a pipe and not an escape. With `host.read`, a span takes the attribute blocks written right after it: those in the middle of the content, which the parser left as text, and the one that ends it, which the parser gave to the parent or to the block that holds it (see `claimTrailingAttributes`).
 */
export const scanSpans = <N extends PhrasingLike, P extends SpanParent<N>>(
  transform: SpanTransform<N>,
  parent: P,
  {
    source,
    read,
    autolinks = false,
    parent: parentOf,
    setChildren,
    setData
  }: SpanHost<N, P>
): void => {
  // A bare URL is one piece of text, as markdown-it reads it: no span starts inside one.
  if (bareLinkText(parent) !== undefined) return;
  let inTableCell = false;
  let inLink = false;
  for (
    let ancestor: P | undefined = parent;
    ancestor;
    ancestor = parentOf(ancestor)
  ) {
    inTableCell ||= ancestor.type === `tableCell`;
    inLink ||= ancestor.type === `link` || ancestor.type === `linkReference`;
  }
  const children = transform.withSource(
    parent.children,
    parent.type,
    source,
    inTableCell,
    read,
    { autolinks: autolinks && !inLink }
  );
  if (!children) return;
  const last = children.at(-1);
  const start = parent.position?.start.offset;
  const end = parent.position?.end.offset;
  if (
    read &&
    last &&
    last.type !== `text` &&
    transform.built(last) &&
    start !== undefined &&
    end !== undefined
  ) {
    const claimed = claimTrailingAttributes(
      source.slice(start, end),
      parent.type,
      [parent, parentOf(parent)],
      read
    );
    if (claimed) {
      setData(claimed.holder, claimed.data);
      transform.attributes(last, claimed.properties);
    }
  }
  setChildren(parent, children);
};

/** Whether a text of `tree` or an image's alt holds `opener`, a string no span forms without: when none does, a plugin has nothing to mask, scan or restore. The test reads the values with their escapes resolved, so an escaped opener passes it, and the scan then turns it down. */
export const mayHoldSpans = (tree: PhrasingLike, opener: string): boolean =>
  someNode(
    tree,
    ({ type, value, alt }) =>
      (type === `text` && Boolean(value?.includes(opener))) ||
      Boolean(alt?.includes(opener))
  );

/** A scan, given node builders that record what they build. */
export type SpanScan<N extends PhrasingLike> = (
  children: readonly N[],
  parentType: string,
  nodes: SpanNodes<N>,
  source?: string,
  context?: ScanContext
) => readonly N[];

/** Wrap a scan with built-node tracking and source-based escape masking. */
export const createSpanTransform = <N extends PhrasingLike>(
  nodes: SpanNodes<N>,
  scan: SpanScan<N>
): SpanTransform<N> => {
  const built = new WeakSet<object>();
  // The links a scan built of bare URLs, which are not spans: no attribute block is theirs.
  const links = new WeakSet<object>();
  const attributes = nodes.attributes ?? addProperties;
  // Each wrapper's content, kept typed for restoring masked escapes.
  const contents = new WeakMap<object, N[]>();
  const { link } = nodes;
  const tracked: SpanNodes<N> = {
    text: (value) => {
      const node = nodes.text(value);
      built.add(node);
      return node;
    },
    wrap: (children) => {
      const node = nodes.wrap(children);
      built.add(node);
      contents.set(node, children);
      return node;
    },
    ...(link && {
      link: (url, children) => {
        const node = link(url, children);
        links.add(node);
        contents.set(node, children);
        return node;
      }
    }),
    ...(nodes.pass && { pass: nodes.pass })
  };

  const transform = (
    children: readonly N[],
    parentType = ``,
    source?: string,
    context?: ScanContext
  ): readonly N[] => scan(children, parentType, tracked, source, context);

  const restore = (list: readonly N[]): void => {
    for (const node of list) {
      if (links.has(node)) restore(contents.get(node) ?? []);
      if (!built.has(node)) continue;
      if (node.type === `text`) {
        restoreText(node);
      } else {
        restore(contents.get(node) ?? []);
      }
    }
  };

  // Each span built in `list` takes the attribute blocks that open the text after it, while that text is still masked: an escaped `{` opens nothing.
  const takeAttributes = (list: N[], read: ReadAttributes): void => {
    for (const [index, node] of list.entries()) {
      if (node.type === `text` || !built.has(node)) continue;
      takeAttributes(contents.get(node) ?? [], read);
      const after = list[index + 1];
      if (after?.type !== `text` || after.value === undefined) continue;
      const taken = leadingAttributes(after.value, read);
      if (!taken) continue;
      attributes(node, taken.properties);
      list.splice(
        index + 1,
        1,
        ...(taken.rest ? [tracked.text(taken.rest)] : [])
      );
    }
  };

  const withSource = (
    children: ReadonlyArray<N & Positioned>,
    parentType: string,
    source: string,
    inTableCell = parentType === `tableCell`,
    read?: ReadAttributes,
    context?: ScanContext
  ): N[] | undefined => {
    const mask = (node: N & Positioned, type: string, only: boolean): N => {
      if (node.type !== `text` || node.value === undefined) return node;
      const value = maskEscaped(
        node.value,
        textEscapes(node, source, type, only, inTableCell)
      );
      return value === node.value ? node : tracked.text(value);
    };
    const masked = children.map((node): N => {
      // The text of a bare URL is read for a run at its edges. It is not an autolink's, which is literal throughout, even where a `<` and a `>` stand around it.
      const [inner] = node.children ?? [];
      if (link && inner && bareLinkText(node) !== undefined) {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a link's child is phrasing content, like the link
        const text = mask(inner as N & Positioned, `bare`, true);
        if (text === inner) return node;
        const copy = { ...node, children: [text] };
        contents.set(copy, [text]);
        links.add(copy);
        return copy;
      }
      return mask(node, parentType, children.length === 1);
    });
    const next = transform(masked, parentType, source, context);
    if (next === masked) return undefined;
    const result = [...next];
    if (read) takeAttributes(result, read);
    restore(result);
    return result;
  };

  // The text of `list` as a reader sees it: the value of each text node, and the content of each span.
  const textOf = (list: readonly N[]): string =>
    list
      .map((node) =>
        node.type === `text`
          ? (node.value ?? ``)
          : textOf(contents.get(node) ?? [])
      )
      .join(``);

  const alt = (
    image: PhrasingLike,
    source: string,
    inTableCell = false
  ): string | undefined => {
    const value = image.alt;
    if (!value) return undefined;
    const start = image.position?.start.offset;
    const end = image.position?.end.offset;
    // The description starts after the image's `![`.
    const escaped =
      start === undefined || end === undefined
        ? new Set<number>()
        : escapedIndices(value, source, start + 2, end, inTableCell);
    const text = tracked.text(maskEscaped(value, escaped));
    const next = transform([text], `image`);
    if (next.length === 1 && next[0] === text) return undefined;
    return unmaskEscaped(textOf(next));
  };

  return Object.assign(transform, {
    built: (node: object) => built.has(node),
    attributes,
    withSource,
    alt
  });
};
