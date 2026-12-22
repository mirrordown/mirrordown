import {
  ALERT_ALIASES,
  DEFAULT_TITLE,
  type AlertOptions,
  type AlertType
} from "./types.js";
import { ICONS } from "./icons.js";
import { carryEscapes, textEscapes, type TextLikeNode } from "../escapes.js";

export { ALERT_ALIASES, DEFAULT_TITLE, ICONS };
export type { AlertOptions, AlertType };

// Groups: the identifier, the metadata (after `|`) and the foldable marker (+/-). Neither the identifier nor the metadata crosses a line ending: markdown-it ends its text token there, so a marker that did would be one in remark and Sätteri only. After the marker comes whitespace or the end of the text: `[!NOTE]x` and `[!NOTE]-x` are no markers, and the quote stays a quote, as it does in Obsidian and on GitHub.
const MARKER_RE =
  /^\[!(?<keyword>[^\]|\r\n]+)(?:\|(?<metadata>[^\]\r\n]*))?\](?<fold>[+-])?(?=[ \t\r\n]|$)/;

/** An alert marker (`[!TYPE|metadata]+`) at the start of a text, split into its parts. */
export interface AlertMarker {
  /** The marker's length in characters, its fold marker included. */
  length: number;
  /** The identifier as written, before it is normalised and resolved. */
  keyword: string;
  /** The text after `|`, trimmed: `""` when there is none. */
  metadata: string;
  /** `+` (open) or `-` (closed) for a foldable alert, else `undefined`. */
  fold: `+` | `-` | undefined;
}

/** The alert marker at the very start of `text`, or `null` when it does not open with one. */
export const matchAlertMarker = (text: string): AlertMarker | null => {
  const match = MARKER_RE.exec(text);
  if (!match) return null;
  const [marker, keyword = ``, metadata = ``, fold] = match;
  return {
    length: marker.length,
    keyword,
    metadata: metadata.trim(),
    fold: fold === `+` || fold === `-` ? fold : undefined
  };
};

/** Whether a source line opens an alert (`> [!NOTE]`), after its `>` markers and indentation, whether or not the alerts plugin reads it: a block that takes the quote after it as more of its content (a step body) leaves an alert be. */
export const isAlertMarkerLine = (line: string): boolean =>
  MARKER_RE.test(line.replace(/^[ \t>]*/, ``));

const capitalize = (s: string): string =>
  s.charAt(0).toUpperCase() + s.slice(1);

// An identifier no type is registered for is still an alert when it is made only of letters, marks, numbers, `_` and `-`. It becomes the `data-alert` value, and this keeps the characters the engines escape differently out of that attribute.
const FALLBACK_TYPE = /^[\p{L}\p{M}\p{N}_-]+$/u;

/** How an alert keyword resolves under a plugin's options. */
export interface AlertResolver {
  /** The canonical type for a `[!KEYWORD]`, or `undefined` if it is not an alert. */
  resolve: (keyword: string) => string | undefined;
  /** The title shown when the alert has no custom title. */
  titleFor: (type: string) => string;
  /** The icon SVG for the title, or `""` when icons are off. */
  iconFor: (type: string) => string;
  /** The alert container's CSS class. */
  containerClass: string;
}

// Own properties only, wherever a keyword or type from the document is the key: `constructor` and `toString` are members of every object, and are not types anyone registered.
const own = <V>(map: Partial<Record<string, V>>, key: string): V | undefined =>
  Object.hasOwn(map, key) ? map[key] : undefined;

const isAlertType = (type: string): type is AlertType =>
  Object.hasOwn(DEFAULT_TITLE, type);

/** Resolve alert keywords, titles and icons the same way in every engine. */
export const createAlertResolver = (
  options: AlertOptions = {}
): AlertResolver => {
  const {
    types: extraTypes = {},
    titles = {},
    matchCaseInsensitive = true,
    icons = true,
    containerClass = `markdown-alert`,
    fallback = true
  } = options;
  // As Obsidian reads a type: `[! My type ]` is `my-type`.
  const normalise = (keyword: string): string => {
    const id = keyword.trim().replaceAll(/\s+/g, `-`);
    return matchCaseInsensitive ? id.toLowerCase() : id;
  };
  // A keyword is normalised before the lookup, so the keys of `options.types` are too.
  const aliasMap: Record<string, string> = {
    ...ALERT_ALIASES,
    ...Object.fromEntries(
      Object.entries(extraTypes).map(([key, type]) => [normalise(key), type])
    )
  };
  // A type that `options.types` adds keeps the title and the lack of an icon it had before undefined types fell back, and a fallback identifier that names such a type is that type, rendered the same.
  const registered = new Set(Object.values(extraTypes));
  // Titles may name user-defined types from `options.types` too.
  const customTitles: Partial<Record<string, string>> = titles;
  return {
    resolve: (keyword) => {
      const id = normalise(keyword);
      if (id === ``) return undefined;
      return (
        own(aliasMap, id) ??
        (fallback && FALLBACK_TYPE.test(id) ? id : undefined)
      );
    },
    // A user-defined type may have no default title; capitalize the type as a last resort, and a fallback type reads as words (`custom-type` is "Custom type").
    titleFor: (type) =>
      own(customTitles, type) ??
      (isAlertType(type) ? DEFAULT_TITLE[type] : undefined) ??
      capitalize(registered.has(type) ? type : type.replaceAll(`-`, ` `)),
    // A fallback type looks like a note until a stylesheet says otherwise.
    iconFor: (type) =>
      icons
        ? isAlertType(type)
          ? ICONS[type]
          : registered.has(type)
            ? ``
            : ICONS.note
        : ``,
    containerClass
  };
};

/** The shape of an mdast phrasing node this module reads and builds. */
export interface PhrasingLike {
  type: string;
  value?: string;
  alt?: string | null | undefined;
  children?: readonly PhrasingLike[];
  position?: TextLikeNode[`position`];
  data?: object | undefined;
}

/** A paragraph that opens with an alert marker, split into its parts. */
export interface AlertParagraph<N extends PhrasingLike> {
  /** The `[!KEYWORD]` text, before alias resolution. */
  keyword: string;
  /** The text after `|` in the marker (`[!KEYWORD|metadata]`), trimmed: `""` when there is none. */
  metadata: string;
  /** `+` (open) or `-` (closed) for a foldable alert, else `undefined`. */
  fold: `+` | `-` | undefined;
  /** The first line after the marker: the custom title, formatting included. */
  titleNodes: N[];
  /** The title's plain text (text, inline code and image alt), for `aria-label`. */
  titleText: string;
  /** Everything after the first line break (soft or hard): the paragraph's body. */
  bodyNodes: N[];
}

/** Plain text of inline content: text, inline code and image alt count; raw HTML does not. */
export const plainText = (nodes: readonly PhrasingLike[]): string =>
  nodes
    .map((n) =>
      n.type === `text` || n.type === `inlineCode`
        ? (n.value ?? ``)
        : n.type === `image`
          ? (n.alt ?? ``)
          : n.children
            ? plainText(n.children)
            : ``
    )
    .join(``);

// A copy of text node `node` holding its characters from `from` up to `to`. Given the document's `source`, the copy records which of its characters were escaped and has no position, as the node's no longer describes it: a span plugin that runs later reads `\==` in the copy as it would in the node. Without `source` there is nothing to tell an escape by, and the copy keeps the node's position.
const slice = <N extends PhrasingLike>(
  node: N,
  source: string | undefined,
  from: number,
  to?: number
): N => {
  const copy = { ...node, value: (node.value ?? ``).slice(from, to) };
  if (source === undefined) return copy;
  delete copy.position;
  carryEscapes(copy, textEscapes(node, source), from);
  return copy;
};

// A text node without the whitespace at its `start`, its `end` or both.
const trim = <N extends PhrasingLike>(
  node: N,
  source: string | undefined,
  start: boolean,
  end: boolean
): N => {
  const value = node.value ?? ``;
  return slice(
    node,
    source,
    start ? value.length - value.trimStart().length : 0,
    end ? value.trimEnd().length : value.length
  );
};

const LINE_ENDING = /\r\n?|\n/;
const SOURCE_LINE_ENDING = /\r\n?|\n/g;
const LINE_PREFIX = /[\t >]*/y;

// The body's first text node, a copy of the rest of `original` after its first line ending, with the position it has in the source: the start of the next line's content, after its `>` markers. A plugin that reads the body's lines from the source (abbr's definition lines) needs it; the copy's record of escaped characters stays what a span scan reads.
const bodyStart = <N extends PhrasingLike>(
  copy: N,
  original: N,
  source: string | undefined
): N => {
  const from = original.position?.start;
  const to = original.position?.end;
  const startLine =
    from && `line` in from && typeof from.line === `number`
      ? from.line
      : undefined;
  if (
    source === undefined ||
    from?.offset === undefined ||
    startLine === undefined ||
    to === undefined
  ) {
    return copy;
  }
  SOURCE_LINE_ENDING.lastIndex = from.offset;
  const ending = SOURCE_LINE_ENDING.exec(source);
  if (!ending) return copy;
  const lineStart = ending.index + ending[0].length;
  LINE_PREFIX.lastIndex = lineStart;
  const offset = lineStart + (LINE_PREFIX.exec(source)?.[0].length ?? 0);
  // A text a span plugin rebuilt may end where only its line is known (see `placeByLines`).
  const endLine = `line` in to && typeof to.line === `number` ? to.line : 0;
  if (to.offset === undefined ? endLine <= startLine : offset > to.offset) {
    return copy;
  }
  return {
    ...copy,
    position: {
      start: { line: startLine + 1, column: offset - lineStart + 1, offset },
      end: to
    }
  };
};

/**
 * Split an alert's first paragraph (an mdast `paragraph`'s children) into its marker, title and body, or return `null` when it does not open with a `[!KEYWORD]` marker in plain text. The first line is the marker plus an optional title; everything after the first line break — a line ending inside a text node (soft) or a `break` node (hard) — is the body. Nothing is dropped. Text nodes are copied; other nodes are reused as they are.
 *
 * Pass the document's `source` when the nodes have positions: a marker with an escaped character (`\[!NOTE]`) is then text, as it is in markdown-it, and the copies of text nodes keep which of their characters were escaped.
 */
export const splitAlertParagraph = <N extends PhrasingLike>(
  children: readonly N[],
  source?: string
): AlertParagraph<N> | null => {
  const [first, ...rest] = children;
  if (first?.type !== `text` || first.value === undefined) return null;
  const opening = first.value.trimStart();
  const marker = matchAlertMarker(opening);
  if (!marker) return null;
  const { keyword, metadata, fold } = marker;
  // A title needs whitespace before it. When the marker ends its text node, what follows on the line (`[!NOTE]*title*`) is written straight against the bracket.
  if (
    marker.length === opening.length &&
    rest[0] !== undefined &&
    rest[0].type !== `break`
  ) {
    return null;
  }
  const start = first.value.length - opening.length;
  const escaped =
    source === undefined ? new Set<number>() : textEscapes(first, source);
  // An escaped character in the marker makes it text. So does an escaped `+` or `-` after it, and whitespace after it written as a character reference: each is text straight against the bracket, as markdown-it reads it.
  for (let i = 0; i <= marker.length; i++) {
    if (escaped.has(start + i)) return null;
  }
  // A parser that reads attribute blocks itself (Sätteri) has taken a block that ends the paragraph out of the text, so a marker that ends the paragraph is checked against the source: `[!NOTE]{.k}` is written straight against the bracket, and is no marker. The marker has no escaped character, so it is written as it reads, after nothing but whitespace.
  const from = first.position?.start.offset;
  const at =
    source === undefined ||
    from === undefined ||
    marker.length < opening.length ||
    rest.length > 0
      ? -1
      : source.indexOf(opening.slice(0, marker.length), from);
  const after = at === -1 ? undefined : source?.[at + marker.length];
  if (after !== undefined && !/[ \t\r\n]/.test(after)) return null;

  const line: N[] = [];
  const body: N[] = [];
  const pieces: Array<[N, N]> = [
    [slice(first, source, start + marker.length), first],
    ...rest.map((node): [N, N] => [node, node])
  ];
  for (const [child, original] of pieces) {
    const ending =
      child.type === `text` ? LINE_ENDING.exec(child.value ?? ``) : null;
    if (body.length > 0 || line.at(-1)?.type === `break`) {
      body.push(child);
    } else if (ending) {
      line.push(slice(child, source, 0, ending.index));
      body.push(
        bodyStart(
          slice(child, source, ending.index + ending[0].length),
          original,
          source
        )
      );
    } else {
      line.push(child);
    }
  }
  if (line.at(-1)?.type === `break`) line.pop();

  const titleNodes = line
    .map((n, i) =>
      n.type === `text` ? trim(n, source, i === 0, i === line.length - 1) : n
    )
    .filter((n) => n.type !== `text` || n.value !== ``);
  const lastTitle = titleNodes.at(-1);
  if (lastTitle?.type === `text`) {
    titleNodes[titleNodes.length - 1] = trim(lastTitle, source, false, true);
  }

  return {
    keyword,
    metadata,
    fold,
    titleNodes,
    titleText: plainText(titleNodes).trim(),
    bodyNodes: body.filter((n) => n.type !== `text` || n.value !== ``)
  };
};
