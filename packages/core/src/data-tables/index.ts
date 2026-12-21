// Data tables, shared by the markdown-it, rehype and Sätteri plugins: an ordinary GFM table whose header holds a direction arrow gets its numbers color-coded. Everything the engines must decide alike lives here, as pure functions over the cells' text: which arrows there are, what counts as a number, the scale each scope takes and each cell's step. The engines only read the text out of their trees and write the annotations back.

/** Which way is better: an arrow's meaning. */
export type DataArrow = `up` | `down` | `neutral`;

/** The four kinds of scale a cell's step is on: a range (`sequential`) or two sides of a middle (`diverging`), each with a better end, or with none (`-neutral`, under `↕️`). */
export type DataScale =
  | `sequential`
  | `sequential-neutral`
  | `diverging`
  | `diverging-neutral`;

/** The class of the `<div>` a data table is wrapped in: the frame, holding the scroll region and the legend. */
export const DATA_TABLE_CLASS = `markdown-data-table`;

/** The class of the scroll region around the `<table>`. */
export const DATA_TABLE_SCROLL_CLASS = `markdown-data-table-scroll`;

/** The class of the legend after the scroll region. */
export const DATA_TABLE_LEGEND_CLASS = `markdown-data-table-legend`;

/** The class of each key in the legend. */
export const DATA_KEY_CLASS = `markdown-data-key`;

/** The class of a key's ramp, which the stylesheet draws. */
export const DATA_RAMP_CLASS = `markdown-data-ramp`;

/** The class of a key's swatch, which the stylesheet draws. */
export const DATA_SWATCH_CLASS = `markdown-data-swatch`;

/** The class of the `<span>` wrapped around an arrow that colored something. */
export const DATA_ARROW_CLASS = `markdown-data-arrow`;

/** The class of the visually hidden text ending a best cell. */
export const DATA_BEST_CLASS = `markdown-data-best`;

/** The words the plugins write: each arrow's label, the hidden text ending a best cell, the scroll region's label, and the legend's words. */
export interface DataTablesLabels {
  /** The label read out for `⬆️`. */
  up: string;
  /** The label read out for `⬇️`. */
  down: string;
  /** The label read out for `↕️`. */
  neutral: string;
  /** The visually hidden text ending a best cell, leading space included. */
  best: string;
  /** The label of the table's scroll region. */
  table: string;
  /** The legend's ends of a ramp with a better end. */
  better: string;
  worse: string;
  /** The legend's ends of a ramp of times where lower is better. */
  faster: string;
  slower: string;
  /** The legend's ends of a ramp with no better end. */
  lower: string;
  higher: string;
  /** The legend's word for the dashed middle of a diverging scale. */
  baseline: string;
  /** The legend's word for the outlined best value. */
  bestKey: string;
  /** The legend's word for a hatched missing value. */
  missing: string;
}

/** The default labels: `higher is better`, `lower is better`, `no better or worse`, ` (best)` (with its leading space), `Data table`, and the legend's `Better`, `Worse`, `Faster`, `Slower`, `Lower`, `Higher`, `baseline`, `best` and `no data`. */
export const DATA_TABLES_LABELS: Readonly<DataTablesLabels> = {
  up: `higher is better`,
  down: `lower is better`,
  neutral: `no better or worse`,
  best: ` (best)`,
  table: `Data table`,
  better: `Better`,
  worse: `Worse`,
  faster: `Faster`,
  slower: `Slower`,
  lower: `Lower`,
  higher: `Higher`,
  baseline: `baseline`,
  bestKey: `best`,
  missing: `no data`
};

/** Options shared by the data-tables plugins for every engine. */
export interface DataTablesOptions {
  /** The words the plugins write (see {@link DataTablesLabels}), for sites in another language. Each falls back to {@link DATA_TABLES_LABELS} on its own. */
  labels?: Partial<DataTablesLabels>;
}

/** The labels a plugin writes under its options. */
export const dataTablesLabels = (
  options: DataTablesOptions = {}
): DataTablesLabels => {
  const given = options.labels ?? {};
  const defaults = DATA_TABLES_LABELS;
  return {
    up: given.up ?? defaults.up,
    down: given.down ?? defaults.down,
    neutral: given.neutral ?? defaults.neutral,
    best: given.best ?? defaults.best,
    table: given.table ?? defaults.table,
    better: given.better ?? defaults.better,
    worse: given.worse ?? defaults.worse,
    faster: given.faster ?? defaults.faster,
    slower: given.slower ?? defaults.slower,
    lower: given.lower ?? defaults.lower,
    higher: given.higher ?? defaults.higher,
    baseline: given.baseline ?? defaults.baseline,
    bestKey: given.bestKey ?? defaults.bestKey,
    missing: given.missing ?? defaults.missing
  };
};

/**
 * Whether a document's source could hold an arrow: one of the arrow code points, or a `&` that could start a character reference spelling one. A cheap test for an engine to skip a document before reading any table.
 */
export const MAYBE_DATA_ARROW = /[↑↓↕⬆⬇&]/u;

// ⬆ ⬇ ↕ ↑ ↓, each with its variation selector when it has one (⬆️ ⬇️ ↕️ are these with U+FE0F).
const ARROW = /[↑↓↕⬆⬇]️?/u;

/** An arrow found in a piece of text: where it stands, how long it is with its variation selector, and what it means. */
export interface DataArrowMatch {
  index: number;
  length: number;
  arrow: DataArrow;
}

/**
 * The first arrow in a piece of text: `⬆️` or `↑` (higher is better), `⬇️` or `↓` (lower is better), `↕️` or `↕` (no better or worse), each emoji with or without its variation selector U+FE0F, which is part of the match when present.
 */
export const findDataArrow = (text: string): DataArrowMatch | undefined => {
  const match = ARROW.exec(text);
  if (!match) return undefined;
  const [symbol = ``] = match[0];
  const arrow: DataArrow = `⬆↑`.includes(symbol)
    ? `up`
    : `⬇↓`.includes(symbol)
      ? `down`
      : `neutral`;
  return { index: match.index, length: match[0].length, arrow };
};

/** The families a number's unit belongs to: a scope colors only numbers of one family. */
export type DataFamily = `ratio` | `percent` | `time` | `size` | `number`;

/** A numeric cell, read: its value in the family's base unit, its family, and whether it was written with a sign. */
export interface DataNumber {
  value: number;
  family: DataFamily;
  signed: boolean;
}

// Each unit's family and multiplier. A Map, not an object: nothing a cell says can reach an inherited key.
const UNITS = new Map<string, readonly [DataFamily, number]>([
  [`x`, [`ratio`, 1]],
  [`×`, [`ratio`, 1]],
  [`%`, [`percent`, 1]],
  [`ns`, [`time`, 1e-9]],
  // The micro sign (U+00B5) and the Greek letter mu (U+03BC) look alike, and keyboards and text normalization produce either.
  [`\u00B5s`, [`time`, 1e-6]],
  [`\u03BCs`, [`time`, 1e-6]],
  [`us`, [`time`, 1e-6]],
  [`ms`, [`time`, 1e-3]],
  [`s`, [`time`, 1]],
  [`B`, [`size`, 1]],
  [`kB`, [`size`, 1e3]],
  [`KB`, [`size`, 1e3]],
  [`MB`, [`size`, 1e6]],
  [`GB`, [`size`, 1e9]],
  [`K`, [`number`, 1e3]],
  [`M`, [`number`, 1e6]]
]);

// An optional sign (+, - or the minus sign U+2212), digits with `,` between groups of three and an optional decimal part, and an optional unit, spaces allowed after the sign and before the unit. Units are case-sensitive.
const NUMBER =
  /^(?<sign>[+\-−]?)\s*(?<digits>\d{1,3}(?:,\d{3})+|\d+)(?<fraction>\.\d+)?\s*(?<unit>×|x|%|ns|\u00B5s|\u03BCs|us|ms|s|B|kB|KB|MB|GB|K|M)?$/u;

/**
 * A cell's text read as a number, or nothing when it is text: `1,234`, `−12%`, `0.39s`, `4.2 MB`, `2.5x`, `11.7M`. The text is trimmed first. Missing-value marks (`—`, `–`, `-`, `n/a`, an empty cell) are text.
 */
export const readDataNumber = (text: string): DataNumber | undefined => {
  const groups = NUMBER.exec(text.trim())?.groups;
  if (!groups) return undefined;
  const { sign = ``, digits = ``, fraction = ``, unit = `` } = groups;
  const [family, multiplier] = UNITS.get(unit) ?? [`number`, 1];
  const magnitude = Number(digits.replaceAll(`,`, ``) + fraction) * multiplier;
  return {
    value: sign === `-` || sign === `−` ? -magnitude : magnitude,
    family,
    signed: sign !== ``
  };
};

/** Whether a cell's text, trimmed, marks a missing value: `—`, `–`, `-`, `n/a` (in any case), or nothing. */
const isDataMissing = (text: string): boolean => {
  const trimmed = text.trim();
  return (
    trimmed === `` ||
    trimmed === `—` ||
    trimmed === `–` ||
    trimmed === `-` ||
    trimmed.toLowerCase() === `n/a`
  );
};

/** A colored cell: the scale it is on and its step (0 to 15 on a sequential scale, 0 to 14 on a diverging one), and whether it holds its scope's best value. */
export interface DataCell {
  scale: DataScale;
  step: number;
  best: boolean;
}

/** A table as an engine reads it: the arrow in each header cell (the first is the corner), each body row's arrow (in its first cell) and the text of all its cells, and which columns the author aligned (`:---`, `:-:`, `---:`), read from the header cells. */
export interface DataTableInput {
  head: ReadonlyArray<DataArrow | undefined>;
  body: ReadonlyArray<{
    arrow: DataArrow | undefined;
    cells: readonly string[];
  }>;
  aligned?: readonly boolean[];
}

/** The keys a legend can hold, in the order it lists them: a diverging ramp with a direction (of times where lower is better, or of anything else), a diverging ramp with none, the same two for sequential ramps, then the swatches. */
export type DataLegendKey =
  | `diverging-time`
  | `diverging`
  | `diverging-neutral`
  | `sequential`
  | `sequential-neutral`
  | `baseline`
  | `best`
  | `missing`;

const LEGEND_ORDER: readonly DataLegendKey[] = [
  `diverging-time`,
  `diverging`,
  `diverging-neutral`,
  `sequential`,
  `sequential-neutral`,
  `baseline`,
  `best`,
  `missing`
];

/** What to write back: whether each header cell's arrow is wrapped; which columns are numeric (`data-numeric` on their header and body cells); for each body row whether its arrow is wrapped, each cell's color if it has one, each cell's value if it is a number (`data-value`), and whether it marks a missing value in a numeric column (`data-missing`); and the legend's keys, in order. */
export interface DataTableAnnotations {
  head: boolean[];
  numeric: boolean[];
  body: Array<{
    arrow: boolean;
    cells: Array<DataCell | undefined>;
    values: Array<number | undefined>;
    missing: boolean[];
  }>;
  legend: DataLegendKey[];
}

const SEQUENTIAL_STEPS = 15;
const DIVERGING_MIDDLE = 7;

interface ScopeCell {
  row: number;
  column: number;
  number: DataNumber | undefined;
}

interface Scope {
  arrow: DataArrow;
  // The whole table's scope compares times and sizes with the first number of each row.
  table: boolean;
  cells: ScopeCell[];
}

// Steps on a diverging scale for the values given (already centred on 0), the largest magnitude at an end: 0 the worst, 14 the best, 7 the middle. A lopsided scope uses only part of one arm. With ↕️ there is no worst or best: 0 is the lowest end.
const diverging = (
  arrow: DataArrow,
  values: ReadonlyArray<number | undefined>
): Array<DataCell | undefined> => {
  let largest = 0;
  for (const value of values) {
    if (value !== undefined) largest = Math.max(largest, Math.abs(value));
  }
  const scale = largest === 0 ? 1 : largest;
  return values.map((value) => {
    if (value === undefined) return undefined;
    const share = value / scale;
    const good = arrow === `down` ? -share : share;
    return {
      scale: arrow === `neutral` ? `diverging-neutral` : `diverging`,
      step: Math.round(DIVERGING_MIDDLE + good * DIVERGING_MIDDLE),
      best: false
    };
  });
};

// How a table's scopes are read so that they share one ramp: `sequential` reads every scope over its own range, and `neutral` gives every scope's steps from low to high, with no better end.
interface Plain {
  sequential: boolean;
  neutral: boolean;
}

// Each cell's color from its scope alone, in the order of the scope's cells, and the family of the numbers read; a scope that colors nothing gives none.
const readScope = (
  scope: Scope,
  plain: Plain
): { colors: Array<DataCell | undefined>; family?: DataFamily } => {
  // The arrow the steps follow. The best value still follows the scope's own.
  const arrow = plain.neutral ? `neutral` : scope.arrow;
  const numbers = scope.cells.flatMap((cell) =>
    cell.number ? [cell.number] : []
  );
  const [first] = numbers;
  if (!first || numbers.some((number) => number.family !== first.family)) {
    return { colors: scope.cells.map(() => undefined) };
  }
  const { family } = first;
  const values = scope.cells.map((cell) => cell.number?.value);

  // Ratios above zero diverge around 1×, on a log scale.
  if (
    !plain.sequential &&
    family === `ratio` &&
    numbers.every((number) => number.value > 0)
  ) {
    return {
      colors: diverging(
        arrow,
        values.map((value) =>
          value === undefined ? undefined : Math.log(value)
        )
      ),
      family
    };
  }

  // A sign or a negative value: diverging around 0.
  if (
    !plain.sequential &&
    numbers.some((number) => number.signed || number.value < 0)
  ) {
    return { colors: diverging(arrow, values), family };
  }

  // A benchmark table: each time or size against the first number of its own row.
  if (
    !plain.sequential &&
    scope.table &&
    arrow !== `neutral` &&
    (family === `time` || family === `size`)
  ) {
    const references = new Map<number, number>();
    for (const cell of scope.cells) {
      if (cell.number && !references.has(cell.row)) {
        references.set(cell.row, cell.number.value);
      }
    }
    return {
      colors: diverging(
        arrow,
        scope.cells.map((cell) => {
          const reference = references.get(cell.row);
          const value = cell.number?.value;
          return value === undefined ||
            reference === undefined ||
            value === 0 ||
            reference === 0
            ? undefined
            : Math.log(value / reference);
        })
      ),
      family
    };
  }

  // Sequential, over the scope's own range, or 0 to 100 for percentages.
  let low = Infinity;
  let high = -Infinity;
  for (const number of numbers) {
    low = Math.min(low, number.value);
    high = Math.max(high, number.value);
  }
  const percent = family === `percent`;
  if (!percent && low === high) {
    return { colors: scope.cells.map(() => undefined) };
  }
  const [from, to] = percent ? [0, 100] : [low, high];
  const best =
    scope.arrow !== `neutral` && numbers.length >= 2 && low !== high
      ? scope.arrow === `up`
        ? high
        : low
      : undefined;
  return {
    colors: values.map((value) => {
      if (value === undefined) return undefined;
      const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
      const step = Math.round(share * SEQUENTIAL_STEPS);
      return {
        scale: arrow === `neutral` ? `sequential-neutral` : `sequential`,
        step: arrow === `down` ? SEQUENTIAL_STEPS - step : step,
        best: value === best
      };
    }),
    family
  };
};

// The legend's key for a scope's ramp: a diverging scope of times where lower is better reads as faster and slower.
const rampKey = (
  scale: DataScale,
  arrow: DataArrow,
  family: DataFamily | undefined
): DataLegendKey =>
  scale === `diverging` && arrow === `down` && family === `time`
    ? `diverging-time`
    : scale;

/**
 * Reads a table's arrows and numbers and decides each cell's color, or returns nothing when no cell is colored (the table is then left as it was).
 *
 * An arrow in the corner covers the whole table but its first column, one in another header cell its column, and one in a body row's first cell the rest of that row. A cell covered by several arrows belongs to the narrowest scope alone (a column's, then a row's, then the table's), and a scope is read from the cells that belong to it: a column with its own arrow takes no part in its row's or the table's scale, whatever its unit. A scope colors its cells only when it has a number and all its numbers are of one family, then by the first rule that fits: ratios all above zero diverge around 1× on a log scale; a sign or a negative value diverges around 0; a whole-table scope with ⬆️ or ⬇️ of times or sizes compares each with the first number of its row, on a log scale; anything else is sequential, over the scope's range or 0 to 100 for percentages. Under ↕️ the scale is the neutral kind of its scale. A sequential scope with ⬆️ or ⬇️ and at least two different numbers marks its best value. An arrow is wrapped when its scope colors a cell.
 *
 * For a table it colors, it also reads what the stylesheet and the sort script need: each body cell's value when it is a number; the numeric columns (after the first, at least one number in the body and nothing else but missing-value marks), whose cells get `data-numeric` unless the author aligned the column; the missing-value marks in a numeric column; and the legend's keys, each once, for the table's ramp, a cell in the middle of a diverging scale (the baseline), a best value, and a missing value.
 *
 * A table has one ramp. When its scopes would take different kinds of scale, all of them take the plainest one any of them needs: sequential when only some would diverge, and the neutral kind when only some have a better end, where a best value keeps its mark.
 */
export const readDataTable = (
  input: DataTableInput
): DataTableAnnotations | undefined => {
  const numbers = input.body.map((row) => row.cells.map(readDataNumber));
  const cells = input.body.map((row, rowIndex) =>
    row.cells.map((_, column): ScopeCell => ({
      row: rowIndex,
      column,
      // The first column holds the rows' names, and no scope covers it.
      number: column === 0 ? undefined : numbers[rowIndex]?.[column]
    }))
  );

  // Each cell goes to one scope: its column's, else its row's, else the table's.
  const columns = new Map<number, Scope>();
  input.head.forEach((arrow, column) => {
    if (arrow === undefined || column === 0) return;
    columns.set(column, { arrow, table: false, cells: [] });
  });
  const rows = new Map<number, Scope>();
  input.body.forEach(({ arrow }, row) => {
    if (arrow !== undefined) rows.set(row, { arrow, table: false, cells: [] });
  });
  const [corner] = input.head;
  const table: Scope | undefined =
    corner === undefined
      ? undefined
      : { arrow: corner, table: true, cells: [] };
  if (columns.size === 0 && rows.size === 0 && !table) return undefined;
  for (const cell of cells.flat()) {
    if (cell.column === 0) continue;
    (columns.get(cell.column) ?? rows.get(cell.row) ?? table)?.cells.push(cell);
  }

  // One ramp to a table, so one legend explains every color in it. Each scope is first read as its own numbers ask. Where the scopes then disagree, all of them take the plainer reading: over their own range when only some diverge around a middle, and from low to high when only some have a better end.
  const scopes = [...columns.values(), ...rows.values(), table].flatMap(
    (scope) => (scope ? [scope] : [])
  );
  const plain: Plain = { sequential: false, neutral: false };
  let read = scopes.map((scope) => readScope(scope, plain));
  for (;;) {
    const scales = new Set(
      read.flatMap(({ colors: scopeColors }) =>
        scopeColors.flatMap((color) => (color ? [color.scale] : []))
      )
    );
    const ranged = scales.has(`sequential`) || scales.has(`sequential-neutral`);
    const centred = scales.has(`diverging`) || scales.has(`diverging-neutral`);
    const directed = scales.has(`sequential`) || scales.has(`diverging`);
    const undirected =
      scales.has(`sequential-neutral`) || scales.has(`diverging-neutral`);
    if (!plain.sequential && ranged && centred) {
      plain.sequential = true;
    } else if (!plain.neutral && directed && undirected) {
      plain.neutral = true;
    } else {
      break;
    }
    read = scopes.map((scope) => readScope(scope, plain));
  }

  const colors = new Map<ScopeCell, DataCell>();
  const used = new Set<Scope>();
  const keys = new Set<DataLegendKey>();
  for (const [scopeIndex, scope] of scopes.entries()) {
    const { colors: scopeColors = [], family } = read[scopeIndex] ?? {};
    scopeColors.forEach((color, index) => {
      const cell = scope.cells[index];
      if (!color || !cell) return;
      colors.set(cell, color);
      used.add(scope);
      keys.add(rampKey(color.scale, scope.arrow, family));
      if (color.scale.startsWith(`diverging`) && color.step === 7) {
        keys.add(`baseline`);
      }
      if (color.best) keys.add(`best`);
    });
  }
  if (used.size === 0) return undefined;
  // Times beside other numbers on the one diverging ramp: its ends read as better and worse for all of them.
  if (keys.has(`diverging`)) keys.delete(`diverging-time`);

  // A column after the first is numeric when its body holds a number and nothing else but missing-value marks; a row too short to reach it counts as missing.
  let width = input.head.length;
  for (const row of input.body) width = Math.max(width, row.cells.length);
  const numericColumns = Array.from({ length: width }, (_, column) => {
    if (column === 0) return false;
    let found = false;
    for (const [rowIndex, row] of input.body.entries()) {
      if (numbers[rowIndex]?.[column]) found = true;
      else if (!isDataMissing(row.cells[column] ?? ``)) return false;
    }
    return found;
  });

  const body = cells.map((row, rowIndex) => {
    const scope = rows.get(rowIndex);
    const texts = input.body[rowIndex]?.cells ?? [];
    const missing = row.map(
      (cell) =>
        (numericColumns[cell.column] ?? false) &&
        isDataMissing(texts[cell.column] ?? ``)
    );
    if (missing.includes(true)) keys.add(`missing`);
    return {
      arrow: scope !== undefined && used.has(scope),
      cells: row.map((cell) => colors.get(cell)),
      values: (numbers[rowIndex] ?? []).map((number) => number?.value),
      missing
    };
  });

  return {
    head: input.head.map((_, column) => {
      const scope = column === 0 ? table : columns.get(column);
      return scope !== undefined && used.has(scope);
    }),
    // The author's alignment wins over the stylesheet's.
    numeric: numericColumns.map(
      (numeric, column) => numeric && input.aligned?.[column] !== true
    ),
    body,
    legend: LEGEND_ORDER.filter((key) => keys.has(key))
  };
};

/** A piece of a legend key: its text, a ramp of one kind of scale, or a swatch. */
export type DataLegendPart =
  | { text: string }
  | { ramp: DataScale }
  | { swatch: `baseline` | `best` | `missing` };

// A ramp key: the ramp between the words for its two ends.
const rampParts = (
  scale: DataScale,
  before: string,
  after: string
): DataLegendPart[] => [
  { text: `${before} ` },
  { ramp: scale },
  { text: ` ${after}` }
];

/** Each legend key as the engines write it, from the labels: a ramp between its two ends' words, or a swatch before its word. */
export const dataLegend = (
  keys: readonly DataLegendKey[],
  labels: DataTablesLabels
): DataLegendPart[][] =>
  keys.map((key): DataLegendPart[] => {
    switch (key) {
      case `diverging-time`: {
        return rampParts(`diverging`, labels.faster, labels.slower);
      }
      case `diverging`: {
        return rampParts(`diverging`, labels.better, labels.worse);
      }
      case `sequential`: {
        return rampParts(`sequential`, labels.worse, labels.better);
      }
      case `diverging-neutral`:
      case `sequential-neutral`: {
        return rampParts(key, labels.lower, labels.higher);
      }
      case `baseline`: {
        return [{ swatch: `baseline` }, { text: ` ${labels.baseline}` }];
      }
      case `best`: {
        return [{ swatch: `best` }, { text: ` ${labels.bestKey}` }];
      }
      case `missing`: {
        return [{ swatch: `missing` }, { text: ` ${labels.missing}` }];
      }
      default: {
        return [];
      }
    }
  });
