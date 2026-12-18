// Abbreviation rules shared by the remark and Sätteri plugins: which paragraphs define abbreviations, and how a text value splits around the defined terms.

import { trailingMarker } from "./block-ids.js";
import { startsBlock } from "./line-containers.js";

type Definitions = Array<[term: string, title: string]>;
type Line = [term: string | undefined, title: string | undefined];

// A definition line as the parser left it, in a text node.
const DEFINITION = /^\*\[(?<term>[^[\]]+)\]:(?<title>.+)$/;
// A definition line as written, by the rule markdown-it reads it with: a backslash takes the next character into the term, so the term can hold a bracket.
const SOURCE_DEFINITION = /^\*\[(?<term>(?:\\.|[^[\]\\])*)\]:(?<title>.+)$/;
const ESCAPE = /\\(?<escaped>.)/g;
// What the source of a paragraph holds before the content of a line: indentation and block quote markers.
const LINE_PREFIX = /^[\t >]+/;
const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/g;
// What smart punctuation writes, and the characters it writes them for.
const SMART: Record<string, string> = {
  "‘": `'`,
  "’": `'`,
  "“": `"`,
  "”": `"`,
  "–": `--`,
  "—": `---`,
  "…": `...`
};
const plain = (term: string): string =>
  term.replaceAll(/[‘’“”–—…]/g, (char) => SMART[char] ?? char);

const readLines = (
  lines: string,
  read: (line: string) => Line
): Definitions | undefined => {
  const definitions: Definitions = [];
  for (const line of lines.split(/\r\n|\r|\n/)) {
    const [term, title] = read(line);
    // A line with a blank term or a blank title is not a definition.
    if (!term || !title) return undefined;
    definitions.push([term, title]);
  }
  return definitions;
};

const readText = (line: string): Line => {
  const match = DEFINITION.exec(line);
  return [match?.groups?.term?.trim(), match?.groups?.title?.trim()];
};

const readSource = (line: string): Line => {
  const match = SOURCE_DEFINITION.exec(line.replace(LINE_PREFIX, ``));
  return [
    match?.groups?.term?.replaceAll(ESCAPE, `$<escaped>`).trim(),
    match?.groups?.title?.trim()
  ];
};

/**
 * The `[term, title]` pairs a paragraph defines, when every line of it is a `*[term]: title` definition; otherwise `undefined` (the paragraph is ordinary text). `text` is the value of the paragraph's only child, when that is a text node, and `source` is the source the paragraph was parsed from, when its position is known.
 *
 * The source decides where there is one, because that is what markdown-it reads: a title is the rest of the line as written, whatever inline syntax it holds, and a line whose `*` is escaped is not a definition. Without a source (a paragraph another plugin built) the text does.
 */
export const parseAbbreviations = (
  text: string | undefined,
  source?: string
): Definitions | undefined => {
  const parsed = text === undefined ? undefined : readLines(text, readText);
  if (source === undefined) return parsed;
  const definitions = readLines(source, readSource);
  if (!definitions || parsed?.length !== definitions.length) return definitions;
  // The same term as the parser left it. Smart punctuation rewrites the quotes and dashes of the whole document before a plugin runs, so `Int'l` stands in the text as `Int’l`, and markdown-it, which looks for terms before its typographer runs, finds it. A term the parser changed in any other way (a character reference it decoded) is not looked for: markdown-it keeps `A&amp;B` as written, which the text `A&B` does not match.
  for (const [index, [term]] of parsed.entries()) {
    const [written, title] = definitions[index] ?? [];
    if (
      title !== undefined &&
      written !== undefined &&
      term !== written &&
      plain(term) === plain(written)
    ) {
      definitions.push([term, title]);
    }
  }
  return definitions;
};

/** A piece of text: plain, or a defined term with its title. */
export type AbbreviationPart =
  | { text: string }
  | { term: string; title: string };

// What may stand on either side of a term, besides the edge of the text: Unicode punctuation, a Unicode space, or one of the ASCII symbols and line endings below. This is the set markdown-it-abbr uses, which `@mirrordown/mdit-abbr` keeps, so a term can start or end with any character (`C++`, `.NET`, `日本`), and a letter, digit or other symbol next to a term means it is part of a longer word.
const BOUNDARY = "\\p{P}|\\p{Z}|[ \\r\\n$+<=>^`|~]";

/**
 * Build the scan for a document's abbreviations. A term matches between two boundaries (see `BOUNDARY`), longest first; the scan returns the pieces of a text value, or `undefined` when it holds no term.
 */
export const createAbbreviationScan = (
  abbreviations: ReadonlyMap<string, string>
): ((value: string) => AbbreviationPart[] | undefined) => {
  const terms = [...abbreviations.keys()]
    .filter((term) => term.length > 0)
    .toSorted((a, b) => b.length - a.length)
    .map((term) => term.replaceAll(REGEX_SPECIAL, `\\$&`));
  // Without a term the pattern would match the empty string at every boundary.
  if (terms.length === 0) return () => undefined;
  const pattern = new RegExp(
    `(^|${BOUNDARY})(${terms.join(`|`)})(?:$|${BOUNDARY})`,
    `gu`
  );
  return (value) => {
    const parts: AbbreviationPart[] = [];
    let last = 0;
    pattern.lastIndex = 0;
    for (let match = pattern.exec(value); match; match = pattern.exec(value)) {
      const term = match[2] ?? ``;
      const start = match.index + (match[1] ?? ``).length;
      if (start > last) parts.push({ text: value.slice(last, start) });
      parts.push({ term, title: abbreviations.get(term) ?? `` });
      last = start + term.length;
      // The boundary after a term is not consumed: it can be the boundary before the next one. As in markdown-it, the next term needs a boundary character of its own, so a term can't start where the last one ended.
      pattern.lastIndex = last;
    }
    if (parts.length === 0) return undefined;
    if (last < value.length) parts.push({ text: value.slice(last) });
    return parts;
  };
};

/** A point in the source, as mdast gives one. */
export interface Point {
  line: number;
  column: number;
  offset?: number | undefined;
}

/** The part of an inline node the line cut reads. */
export interface LineNode {
  type: string;
  value?: string;
  children?: readonly LineNode[];
  position?: { start: Point; end: Point } | undefined;
}

const LINE_ENDINGS = /(?<ending>\r\n|\r|\n)/;
const TRAILING_SPACE = /[\t ]*$/;
const CONTINUATION_PREFIX = /^[\t >]*/;

// How wide the indentation after the last `>` of a prefix is: a tab reaches the next multiple of 4, any other character counts one.
const indentAfterQuotes = (prefix: string): number => {
  let width = 0;
  for (const char of prefix.slice(prefix.lastIndexOf(`>`) + 1)) {
    width = char === `\t` ? width + 4 - (width % 4) : width + 1;
  }
  return width;
};
const quoteMarkers = (prefix: string): number => prefix.split(`>`).length - 1;

const LEADING_LINE_ENDING = /^(?:\r\n|\r|\n)/;

// How many line endings the text inside a node holds.
const lineEndings = (node: LineNode): number =>
  typeof node.value === `string`
    ? (node.value.split(LINE_ENDINGS).length - 1) / 2
    : (node.children ?? []).reduce((sum, child) => sum + lineEndings(child), 0);

// The offset each line of a source starts at, kept for the last source asked about: a document's paragraphs are read one after another.
let indexed: { source: string; starts: number[] } | undefined;
const lineStartsOf = (source: string): number[] => {
  if (indexed?.source !== source) {
    const starts = [0];
    const ending = /\r\n|\r|\n/g;
    for (let match = ending.exec(source); match; match = ending.exec(source)) {
      starts.push(match.index + match[0].length);
    }
    indexed = { source, starts };
  }
  return indexed.starts;
};

/**
 * The points a paragraph's lines run between in `source`, for {@link cutDefinitionLines}: its own, or its first and last positioned nodes' (a paragraph another plugin built, such as an alert's body, may have none of its own). A point that carries only its line and column (a paragraph a plugin rebuilt from lines, such as the one after a step's header) gets its offset from them, and an end without one is the end of its line. `undefined` when the paragraph has no position or `source` does not hold it (a tree transformed without its file).
 */
export const paragraphRange = (
  node: LineNode,
  source: string
): { start: Point; end: Point } | undefined => {
  const children = node.children ?? [];
  // Its own start first: an alert's body starts on the marker's line, whose `>` markers tell a lazy line from the body's own. Its end is the later of the two: a paragraph a plugin rebuilt from lines may end at the first column of its last line, where its text ends where it was written (Sätteri gives every point an offset, so the paragraph's own would read as exact), and the paragraph's own end runs past its text over an attribute block Sätteri's parser took.
  const starts = [
    node.position?.start,
    children.find((child) => child.position)?.position?.start
  ];
  const ends = [
    children.findLast((child) => child.position)?.position?.end,
    node.position?.end
  ];
  const start =
    starts.find((point) => point?.offset !== undefined) ?? starts.find(Boolean);
  const end =
    ends.reduce<Point | undefined>(
      (later, point) =>
        point?.offset !== undefined &&
        (later?.offset === undefined || point.offset > later.offset)
          ? point
          : later,
      undefined
    ) ?? ends.find(Boolean);
  if (!start || !end) return undefined;
  const lines = lineStartsOf(source);
  const startOffset =
    start.offset ?? (lines[start.line - 1] ?? Infinity) + start.column - 1;
  const endOffset =
    end.offset ??
    (end.line < lines.length
      ? lines[end.line]! -
        (source.startsWith(`\r\n`, lines[end.line]! - 2) ? 2 : 1)
      : source.length);
  if (endOffset > source.length || startOffset > endOffset) return undefined;
  return {
    start: { ...start, offset: startOffset },
    end: { ...end, offset: endOffset }
  };
};

/** What {@link cutDefinitionLines} found in a paragraph. */
export interface DefinitionCut<N> {
  /** The `[term, title]` pairs the paragraph's definition lines define, in order. */
  definitions: Definitions;
  /** The inline content of the paragraphs left around the definition lines, none of them empty. */
  parts: N[][];
  /** Whether what the paragraph's end gave it is the last part's: the part ends the paragraph, with no definition line after it, or only a block identifier (`^id`) follows the last definition line, which markdown-it, where the definition ends the paragraph, reads as a marker standing alone after the part. */
  keepsEnd: boolean;
}

/** A piece of a text node that {@link cutDefinitionLines} cut: its value, the node it comes from and where in that node's value it starts, and its place in the source when the node had one. */
export interface TextPiece<N> {
  value: string;
  node: N;
  from: number;
  position?: { start: Point; end: Point };
}

/**
 * Cut the lines of a paragraph that define abbreviations out of it, as markdown-it reads them: a `*[term]: title` line is a definition wherever it starts a line of the paragraph, and it ends the paragraph before it, so what stands between definition lines becomes paragraphs of their own. A line is not one where markdown-it would not try it as a block: a block quote's lazy line (fewer `>` than the paragraph's first line has), a line indented four or more columns past the paragraph's first, and a first line after a task box. A line that an inline node other than text runs across (a code span or emphasis going on to the next line) stays text: the engine parsed it as one, where markdown-it would have split it.
 *
 * `children` are the paragraph's inline nodes, and `start` and `end` its place in `source`. A node another plugin built may have no position: it is placed on the line the nodes before it end on. `text` makes a text node for a piece of a text node that is cut. Returns `undefined` when no line is a definition.
 */
export const cutDefinitionLines = <N extends LineNode>(
  children: readonly N[],
  source: string,
  start: Point,
  end: Point,
  text: (piece: TextPiece<N>) => N
): DefinitionCut<N> | undefined => {
  if (start.offset === undefined || end.offset === undefined) return undefined;
  // The source lines of the paragraph: where each starts, where its content starts and where its content ends.
  const firstLineStart =
    Math.max(
      source.lastIndexOf(`\n`, start.offset - 1),
      source.lastIndexOf(`\r`, start.offset - 1)
    ) + 1;
  const firstPrefix = source.slice(firstLineStart, start.offset);
  const raw = source.slice(firstLineStart, end.offset).split(LINE_ENDINGS);
  const lineStarts: number[] = [];
  const contentStarts: number[] = [];
  const contentEnds: number[] = [];
  const lineSources: string[] = [];
  const definitionAt = new Map<number, Definitions>();
  let offset = firstLineStart;
  for (let index = 0; index * 2 < raw.length; index++) {
    const line = raw[index * 2] ?? ``;
    const prefix =
      index === 0 ? firstPrefix : (CONTINUATION_PREFIX.exec(line)?.[0] ?? ``);
    lineStarts.push(offset);
    contentStarts.push(offset + prefix.length);
    contentEnds.push(
      offset + line.length - (TRAILING_SPACE.exec(line)?.[0].length ?? 0)
    );
    lineSources.push(line.slice(prefix.length));
    const isBlockLine =
      index === 0
        ? startsBlock(prefix)
        : quoteMarkers(prefix) >= quoteMarkers(firstPrefix) &&
          indentAfterQuotes(prefix) - indentAfterQuotes(firstPrefix) < 4;
    const definitions = isBlockLine
      ? parseAbbreviations(undefined, line.slice(prefix.length))
      : undefined;
    if (definitions) definitionAt.set(start.line + index, definitions);
    offset += line.length + (raw[index * 2 + 1]?.length ?? 0);
  }
  if (definitionAt.size === 0) return undefined;

  // The lines each child is on. A hard break ends its line, though its position runs into the next one; a node without a position starts where the one before it ended. A text a plugin rebuilt that starts with a line ending is placed at the first column of the line after it (see `placeByLines`), so its first piece is on the line before.
  let cursor = start.line;
  const lines = children.map((child): [number, number] => {
    const at = child.position;
    const placedPast =
      at?.start.column === 1 && LEADING_LINE_ENDING.test(child.value ?? ``);
    const first = at ? at.start.line - (placedPast ? 1 : 0) : cursor;
    const last =
      child.type === `break`
        ? first
        : at
          ? at.end.line
          : first + lineEndings(child);
    cursor = child.type === `break` ? first + 1 : last;
    return [first, last];
  });
  for (const [index, child] of children.entries()) {
    const [first, last] = lines[index]!;
    if (child.type === `text` || first === last) continue;
    for (let line = first; line <= last; line++) definitionAt.delete(line);
  }
  if (definitionAt.size === 0) return undefined;
  const isCut = (line: number): boolean => definitionAt.has(line);

  const point = (at: number, line: number): Point => ({
    line,
    column: at - (lineStarts[line - start.line] ?? at) + 1,
    offset: at
  });
  const definitions: Definitions = [];
  const parts: N[][] = [[]];
  const read = new Set<number>();
  // Whether a definition line was cut since the last node kept, so the next one starts a new part.
  let cutSince = false;
  let lastCut = start.line;
  // `value` is the line as the parser left it, when one text node holds all of it: the terms smart punctuation rewrote are read from it.
  const readLine = (line: number, value?: string): void => {
    cutSince = true;
    lastCut = Math.max(lastCut, line);
    if (read.has(line)) return;
    read.add(line);
    definitions.push(
      ...(parseAbbreviations(value, lineSources[line - start.line]) ??
        definitionAt.get(line)!)
    );
  };
  const keep = (node: N): void => {
    if (cutSince && parts.at(-1)!.length > 0) parts.push([]);
    cutSince = false;
    parts.at(-1)!.push(node);
  };
  for (const [index, child] of children.entries()) {
    const [first, last] = lines[index]!;
    let touched = false;
    for (let line = first; line <= last && !touched; line++) {
      touched = isCut(line);
    }
    if (!touched) {
      keep(child);
      continue;
    }
    if (child.type !== `text`) {
      // A node on a definition line goes with the line.
      readLine(first);
      continue;
    }
    // A text node across definition lines: each run of lines that are not is kept, joined by its own line endings.
    const pieces = (child.value ?? ``).split(LINE_ENDINGS);
    const at = child.position;
    let run = ``;
    let runFrom = -1;
    let runIndex = 0;
    let valueIndex = 0;
    const flush = (line: number): void => {
      if (runFrom >= 0 && run !== ``) {
        const from =
          runFrom === first
            ? at?.start.offset
            : contentStarts[runFrom - start.line];
        const to =
          line === last ? at?.end.offset : contentEnds[line - start.line];
        keep(
          text({
            value: run,
            node: child,
            from: runIndex,
            ...(at && from !== undefined && to !== undefined
              ? {
                  position: {
                    start: point(from, runFrom),
                    end: point(to, line)
                  }
                }
              : {})
          })
        );
      }
      run = ``;
      runFrom = -1;
    };
    for (let k = 0; k * 2 < pieces.length; k++) {
      const line = first + k;
      const piece = pieces[k * 2] ?? ``;
      if (isCut(line)) {
        flush(line - 1);
        const whole =
          (k > 0 || at?.start.offset === contentStarts[line - start.line]) &&
          (k * 2 < pieces.length - 1 ||
            at?.end.offset === contentEnds[line - start.line]);
        readLine(line, whole ? piece : undefined);
      } else {
        if (runFrom < 0) {
          runFrom = line;
          runIndex = valueIndex;
        } else run += pieces[k * 2 - 1];
        run += piece;
      }
      valueIndex += piece.length + (pieces[k * 2 + 1]?.length ?? 0);
    }
    flush(last);
  }
  // A part a definition line ends ends its paragraph there, as markdown-it ends it: a hard break before the line is no break. Written with spaces, they are dropped as trailing space; written with a backslash, the backslash is text.
  for (const part of parts) {
    const last = part.at(-1);
    if (last?.type !== `break`) continue;
    part.pop();
    const at = last.position?.start;
    if (at?.offset !== undefined && source.charAt(at.offset) === `\\`) {
      part.push(
        text({
          value: `\\`,
          node: last,
          from: 0,
          position: {
            start: point(at.offset, at.line),
            end: point(at.offset + 1, at.line)
          }
        })
      );
    }
  }
  // Read once the lines are cut: see `keepsEnd`.
  const keepsEnd = (): boolean =>
    !cutSince ||
    (lastCut < end.line &&
      lineSources
        .slice(lastCut + 1 - start.line)
        .every((line) => trailingMarker(line.trim(), true)?.start === 0));
  return {
    definitions,
    parts: parts.filter((part) => part.length > 0),
    keepsEnd: keepsEnd()
  };
};
