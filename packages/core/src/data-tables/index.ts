// Data tables, shared by the markdown-it, rehype and Sätteri plugins: an ordinary GFM table whose header holds a direction arrow gets its numbers color-coded. Everything the engines must decide alike lives here, as pure functions over the cells' text: which arrows there are, what counts as a number, the scale each scope takes and each cell's step. The engines only read the text out of their trees and write the annotations back.

/** Which way is better: an arrow's meaning. */
export type DataArrow = `up` | `down` | `neutral`;

/** The two kinds of scale a cell's step is on. */
export type DataScale = `sequential` | `diverging`;

/** The table's class, added once a cell is colored. */
export const DATA_TABLE_CLASS = `markdown-data-table`;

/** The class of the `<span>` wrapped around an arrow that colored something. */
export const DATA_ARROW_CLASS = `markdown-data-arrow`;

/** The class of the visually hidden text ending a best cell. */
export const DATA_BEST_CLASS = `markdown-data-best`;

/** The text the plugins write for screen readers: each arrow's label, and the hidden text ending a best cell. */
export interface DataTablesLabels {
  up: string;
  down: string;
  neutral: string;
  best: string;
}

/** The default labels: `higher is better`, `lower is better`, `no better or worse`, and ` (best)`, written with its leading space. */
export const DATA_TABLES_LABELS: Readonly<DataTablesLabels> = {
  up: `higher is better`,
  down: `lower is better`,
  neutral: `no better or worse`,
  best: ` (best)`
};

/** Options shared by the data-tables plugins for every engine. */
export interface DataTablesOptions {
  /** The text read out for each arrow, and the hidden text ending a best cell (` (best)`, leading space included), for sites in another language. Each falls back to {@link DATA_TABLES_LABELS} on its own. */
  labels?: Partial<DataTablesLabels>;
}

/** The labels a plugin writes under its options. */
export const dataTablesLabels = (
  options: DataTablesOptions = {}
): DataTablesLabels => {
  const given = options.labels ?? {};
  return {
    up: given.up ?? DATA_TABLES_LABELS.up,
    down: given.down ?? DATA_TABLES_LABELS.down,
    neutral: given.neutral ?? DATA_TABLES_LABELS.neutral,
    best: given.best ?? DATA_TABLES_LABELS.best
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
  const code = match[0].charCodeAt(0);
  const arrow: DataArrow =
    code === 0x2b06 || code === 0x2191
      ? `up`
      : code === 0x2b07 || code === 0x2193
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
  [`µs`, [`time`, 1e-6]],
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
  /^(?<sign>[+\-−]?)\s*(?<digits>\d{1,3}(?:,\d{3})+|\d+)(?<fraction>\.\d+)?\s*(?<unit>×|x|%|ns|µs|us|ms|s|B|kB|KB|MB|GB|K|M)?$/u;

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

/** A colored cell: the scale it is on and its step (0 to 15 on a sequential scale, 0 to 14 on a diverging one), and whether it holds its scope's best value. */
export interface DataCell {
  scale: DataScale;
  step: number;
  best: boolean;
}

/** A table as an engine reads it: the arrow in each header cell (the first is the corner), and each body row's arrow (in its first cell) and the text of all its cells. */
export interface DataTableInput {
  head: readonly (DataArrow | undefined)[];
  body: readonly {
    arrow: DataArrow | undefined;
    cells: readonly string[];
  }[];
}

/** What to write back: whether each header cell's arrow is wrapped, and for each body row whether its arrow is wrapped and each cell's color, if it has one. */
export interface DataTableAnnotations {
  head: boolean[];
  body: { arrow: boolean; cells: (DataCell | undefined)[] }[];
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

// Steps on a diverging scale for the values given (already centred on 0), the largest magnitude at an end: 0 the worst, 14 the best, 7 the middle. A lopsided scope uses only part of one arm.
const diverging = (
  arrow: DataArrow,
  values: readonly (number | undefined)[]
): (DataCell | undefined)[] => {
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
      scale: `diverging`,
      step: Math.round(DIVERGING_MIDDLE + good * DIVERGING_MIDDLE),
      best: false
    };
  });
};

// Each cell's color from its scope alone, in the order of the scope's cells; a scope that colors nothing gives none.
const readScope = (scope: Scope): (DataCell | undefined)[] => {
  const numbers = scope.cells.flatMap((cell) =>
    cell.number ? [cell.number] : []
  );
  const [first] = numbers;
  if (!first || numbers.some((number) => number.family !== first.family)) {
    return scope.cells.map(() => undefined);
  }
  const { family } = first;
  const values = scope.cells.map((cell) => cell.number?.value);

  // Ratios above zero diverge around 1×, on a log scale.
  if (family === `ratio` && numbers.every((number) => number.value > 0)) {
    return diverging(
      scope.arrow,
      values.map((value) => (value === undefined ? undefined : Math.log(value)))
    );
  }

  // A sign or a negative value: diverging around 0.
  if (numbers.some((number) => number.signed || number.value < 0)) {
    return diverging(scope.arrow, values);
  }

  // A benchmark table: each time or size against the first number of its own row.
  if (
    scope.table &&
    scope.arrow !== `neutral` &&
    (family === `time` || family === `size`)
  ) {
    const references = new Map<number, number>();
    for (const cell of scope.cells) {
      if (cell.number && !references.has(cell.row)) {
        references.set(cell.row, cell.number.value);
      }
    }
    return diverging(
      scope.arrow,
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
    );
  }

  // Sequential, over the scope's own range, or 0 to 100 for percentages.
  let low = Infinity;
  let high = -Infinity;
  for (const number of numbers) {
    low = Math.min(low, number.value);
    high = Math.max(high, number.value);
  }
  const percent = family === `percent`;
  if (!percent && low === high) return scope.cells.map(() => undefined);
  const [from, to] = percent ? [0, 100] : [low, high];
  const best =
    scope.arrow !== `neutral` && numbers.length >= 2 && low !== high
      ? scope.arrow === `up`
        ? high
        : low
      : undefined;
  return values.map((value) => {
    if (value === undefined) return undefined;
    const share = Math.min(1, Math.max(0, (value - from) / (to - from)));
    const step = Math.round(share * SEQUENTIAL_STEPS);
    return {
      scale: `sequential`,
      step: scope.arrow === `down` ? SEQUENTIAL_STEPS - step : step,
      best: value === best
    };
  });
};

/**
 * Reads a table's arrows and numbers and decides each cell's color, or returns nothing when no cell is colored (the table is then left as it was).
 *
 * An arrow in the corner covers the whole table but its first column, one in another header cell its column, and one in a body row's first cell the rest of that row. A cell in several scopes takes the narrowest (a column's, then a row's, then the table's), even when that scope colors nothing; each scope reads all of its own cells. A scope colors its cells only when it has a number and all its numbers are of one family, then by the first rule that fits: ratios all above zero diverge around 1× on a log scale; a sign or a negative value diverges around 0; a whole-table scope with ⬆️ or ⬇️ of times or sizes compares each with the first number of its row, on a log scale; anything else is sequential, over the scope's range or 0 to 100 for percentages. A sequential scope with ⬆️ or ⬇️ and at least two different numbers marks its best value. An arrow is wrapped when a cell takes its color from that arrow's scope.
 */
export const readDataTable = (
  input: DataTableInput
): DataTableAnnotations | undefined => {
  const cells = input.body.map((row, rowIndex) =>
    row.cells.map((text, column): ScopeCell => ({
      row: rowIndex,
      column,
      // The first column holds the rows' names, and no scope covers it.
      number: column === 0 ? undefined : readDataNumber(text)
    }))
  );
  const inScope = (cell: ScopeCell): boolean => cell.column > 0;

  const columns = new Map<number, Scope>();
  input.head.forEach((arrow, column) => {
    if (arrow === undefined || column === 0) return;
    columns.set(column, {
      arrow,
      table: false,
      cells: cells.flatMap((row) => {
        const cell = row[column];
        return cell ? [cell] : [];
      })
    });
  });
  const rows = new Map<number, Scope>();
  input.body.forEach(({ arrow }, row) => {
    if (arrow === undefined) return;
    rows.set(row, {
      arrow,
      table: false,
      cells: (cells[row] ?? []).filter(inScope)
    });
  });
  const [corner] = input.head;
  const table: Scope | undefined =
    corner === undefined
      ? undefined
      : { arrow: corner, table: true, cells: cells.flat().filter(inScope) };
  if (columns.size === 0 && rows.size === 0 && !table) return undefined;

  // Each scope's colors, by cell.
  const colors = new Map<Scope, Map<ScopeCell, DataCell>>();
  for (const scope of [...columns.values(), ...rows.values(), table]) {
    if (!scope) continue;
    const read = readScope(scope);
    const byCell = new Map<ScopeCell, DataCell>();
    scope.cells.forEach((cell, index) => {
      const color = read[index];
      if (color) byCell.set(cell, color);
    });
    colors.set(scope, byCell);
  }

  // Each cell takes its narrowest scope's color; a scope's arrow is wrapped once a cell takes it.
  const used = new Set<Scope>();
  const body = cells.map((row, rowIndex) => ({
    arrow: false,
    cells: row.map((cell) => {
      if (!inScope(cell)) return undefined;
      const scope = columns.get(cell.column) ?? rows.get(rowIndex) ?? table;
      const color = scope && colors.get(scope)?.get(cell);
      if (!scope || !color) return undefined;
      used.add(scope);
      return color;
    })
  }));
  if (used.size === 0) return undefined;

  for (const [row, scope] of rows) {
    const annotations = body[row];
    if (annotations) annotations.arrow = used.has(scope);
  }
  return {
    head: input.head.map((_, column) => {
      const scope = column === 0 ? table : columns.get(column);
      return scope !== undefined && used.has(scope);
    }),
    body
  };
};
