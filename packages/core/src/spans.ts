import type { Properties } from "hast";
import type { ReadAttributes } from "./cut-attributes.js";
import {
  escapedIndices,
  maskEscaped,
  restoreText,
  textEscapes,
  unmaskEscaped,
  type TextLikeNode
} from "./escapes.js";
import type { PhrasingLike } from "./github-alerts/index.js";
import {
  addProperties,
  claimTrailingAttributes,
  leadingAttributes
} from "./span-attributes.js";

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

// The point at `index` in a positioned text child, as a node `placeByLines` reads: exact on a one-line child whose source is as long as its value (nothing in it written escaped or as a reference), and otherwise by its lines, at the first column and without an offset. A child placed past a leading line ending (see `placeByLines`) counts its lines from after it.
const pointIn = (
  child: PhrasingLike | undefined,
  index: number
): PhrasingLike | undefined => {
  const span = lineSpan(child);
  const value = child?.value;
  if (!child || !span || value === undefined) return undefined;
  const { start, end } = span;
  const ends = lineEndingEnds(child, value);
  const point =
    ends.length === 0 &&
    start.offset !== undefined &&
    end.offset !== undefined &&
    end.offset - start.offset === value.length
      ? {
          line: start.line,
          column: start.column + index,
          offset: start.offset + index
        }
      : {
          line:
            start.line +
            countUpTo(ends, index) -
            (start.column === 1 &&
            LEADING_LINE_ENDING.test(value) &&
            ends[0]! <= index
              ? 1
              : 0),
          column: 1
        };
  return { type: `text`, position: { start: point, end: point } };
};

/**
 * Places `node`, built by a span scan from `raw`, the characters of `children` from offset `from` in child `first.child` to offset `to` in child `last.child` (see `placeByLines`). A side that falls inside a text child is placed by the child's lines, so a node built in the middle of one text, as the scans build most, still has the lines recognition reads.
 */
export const placeInChildren = (
  node: PhrasingLike,
  children: readonly PhrasingLike[],
  first: { child: number; from: number } | undefined,
  last: { child: number; to: number } | undefined,
  raw: string
): void => {
  const from = first && children[first.child];
  const to = last && children[last.child];
  placeByLines(
    node,
    first && first.from > 0
      ? pointIn(
          from,
          first.from + (LEADING_LINE_ENDING.exec(raw)?.[0].length ?? 0)
        )
      : from,
    last && to?.value !== undefined
      ? last.to === to.value.length
        ? to
        : pointIn(to, last.to)
      : undefined,
    raw
  );
};

/** How a scanned span becomes nodes. */
export interface SpanNodes<N extends PhrasingLike> {
  /** A text node with the given value. */
  text: (value: string) => N;
  /** The node a span's content is wrapped in (e.g. an mdast `mark`). */
  wrap: (children: N[]) => N;
  /** Gives a wrapper the attributes of the blocks written right after it (see `withSource`). By default they join its `data.hProperties`. */
  attributes?: (wrapper: N, properties: Properties) => void;
}

/** A node's source range, as unist positions carry it, and the `data` a rebuilt text node keeps its literal characters in. */
export type Positioned = Pick<TextLikeNode, `position` | `data`>;

/** A scan over one parent's children, and the nodes it created. */
export interface SpanTransform<N extends PhrasingLike> {
  /** Scan `children`, the children of a node of type `parentType`. Returns `children` itself when no span forms. Pass the document as `source` when the nodes' positions refer to it: a scan reads there what the tree does not keep, such as how a hard break was written. */
  (children: readonly N[], parentType?: string, source?: string): readonly N[];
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
    read?: ReadAttributes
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
  { source, read, parent: parentOf, setChildren, setData }: SpanHost<N, P>
): void => {
  let inTableCell = false;
  for (
    let ancestor: P | undefined = parent;
    ancestor && !inTableCell;
    ancestor = parentOf(ancestor)
  ) {
    inTableCell = ancestor.type === `tableCell`;
  }
  const children = transform.withSource(
    parent.children,
    parent.type,
    source,
    inTableCell,
    read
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

/** A scan, given node builders that record what they build. */
export type SpanScan<N extends PhrasingLike> = (
  children: readonly N[],
  parentType: string,
  nodes: SpanNodes<N>,
  source?: string
) => readonly N[];

/** Wrap a scan with built-node tracking and source-based escape masking. */
export const createSpanTransform = <N extends PhrasingLike>(
  nodes: SpanNodes<N>,
  scan: SpanScan<N>
): SpanTransform<N> => {
  const built = new WeakSet<object>();
  const attributes = nodes.attributes ?? addProperties;
  // Each wrapper's content, kept typed for restoring masked escapes.
  const contents = new WeakMap<object, N[]>();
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
    }
  };

  const transform = (
    children: readonly N[],
    parentType = ``,
    source?: string
  ): readonly N[] => scan(children, parentType, tracked, source);

  const restore = (list: readonly N[]): void => {
    for (const node of list) {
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
    read?: ReadAttributes
  ): N[] | undefined => {
    const masked = children.map((node): N => {
      if (node.type !== `text` || node.value === undefined) return node;
      const value = maskEscaped(
        node.value,
        textEscapes(
          node,
          source,
          parentType,
          children.length === 1,
          inTableCell
        )
      );
      return value === node.value ? node : tracked.text(value);
    });
    const next = transform(masked, parentType, source);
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
