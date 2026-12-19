import type { PluginWithOptions } from "markdown-it";
import type StateCore from "markdown-it/lib/rules_core/state_core.mjs";
import type Token from "markdown-it/lib/token.mjs";
import {
  DATA_ARROW_CLASS,
  DATA_BEST_CLASS,
  DATA_TABLE_CLASS,
  DATA_TABLES_LABELS,
  dataTablesLabels,
  findDataArrow,
  readDataTable,
  type DataArrow,
  type DataArrowMatch,
  type DataTablesLabels,
  type DataTablesOptions
} from "@mirrordown/core";

export type { DataTablesLabels, DataTablesOptions };
export { DATA_TABLES_LABELS };

interface Cell {
  open: Token;
  inline: Token | undefined;
}

// A cell's text as hast's `toString` reads it: its text and code spans, not an image's description (which markdown-it keeps on the image token's own children), and no raw HTML.
const cellText = (inline: Token | undefined): string => {
  let text = ``;
  for (const child of inline?.children ?? []) {
    if (child.type === `text` || child.type === `code_inline`) {
      text += child.content;
    }
  }
  return text;
};

// The first arrow in a cell's text outside its code spans, with the text token it stands in.
const cellArrow = (
  inline: Token | undefined
): (DataArrowMatch & { token: Token }) | undefined => {
  for (const token of inline?.children ?? []) {
    if (token.type !== `text`) continue;
    const match = findDataArrow(token.content);
    if (match) return { ...match, token };
  }
  return undefined;
};

/**
 * markdown-it plugin that color-codes the numbers of a GFM table whose header holds a direction arrow: `⬆️` or `↑` (higher is better), `⬇️` or `↓` (lower is better), `↕️` or `↕` (no better or worse). In the first header cell the arrow covers the whole table but its first column, in another header cell its column, and in a body row's first cell the rest of that row. The cells' units decide the scale: ratios (`2.5x`) diverge around 1×, signed or negative values around 0, a whole table of times or sizes is compared with each row's first value, and anything else is sequential. A colored cell gets `data-scale` and `data-step` attributes, which the stylesheet maps to colors; the best value of a sequential scope with a direction gets `data-best` and a visually hidden ` (best)`. The arrow is wrapped in a `<span role="img">` with its meaning as its label, and the table gets the class `markdown-data-table`. A table without an arrow, or whose arrows color nothing, is left as it was. Options set the labels. The reading is shared with the rehype and Sätteri plugins through `@mirrordown/core`.
 */
export const dataTables: PluginWithOptions<DataTablesOptions> = (
  md,
  options = {}
) => {
  const labels = dataTablesLabels(options);

  // The arrow's text token becomes the text before it, the wrapped arrow, and the text after it, without leaving an empty text token on either side.
  const wrapArrow = (
    inline: Token,
    found: DataArrowMatch & { token: Token },
    state: StateCore
  ): void => {
    const { token, index, length, arrow } = found;
    const text = (content: string): Token => {
      const piece = new state.Token(`text`, ``, 0);
      piece.content = content;
      return piece;
    };
    const open = new state.Token(`data_tables_arrow_open`, `span`, 1);
    open.attrs = [
      [`class`, DATA_ARROW_CLASS],
      [`role`, `img`],
      [`aria-label`, labels[arrow]]
    ];
    const before = token.content.slice(0, index);
    const after = token.content.slice(index + length);
    const pieces = [
      ...(before === `` ? [] : [text(before)]),
      open,
      text(token.content.slice(index, index + length)),
      new state.Token(`data_tables_arrow_close`, `span`, -1),
      ...(after === `` ? [] : [text(after)])
    ];
    const children = inline.children ?? [];
    children.splice(children.indexOf(token), 1, ...pieces);
  };

  // Colors a table's cells and wraps its arrows; false when it colors nothing and the table is left as it was.
  const annotate = (
    head: Cell[],
    body: Cell[][],
    state: StateCore
  ): boolean => {
    const headArrows = head.map((cell) => cellArrow(cell.inline));
    const bodyArrows = body.map((row) => cellArrow(row[0]?.inline));
    if (
      !headArrows.some((found) => found !== undefined) &&
      !bodyArrows.some((found) => found !== undefined)
    ) {
      return false;
    }
    const direction = (
      found: DataArrowMatch | undefined
    ): DataArrow | undefined => found?.arrow;
    const read = readDataTable({
      head: headArrows.map(direction),
      body: body.map((row, index) => ({
        arrow: direction(bodyArrows[index]),
        cells: row.map((cell) => cellText(cell.inline))
      }))
    });
    if (!read) return false;

    read.head.forEach((wrapped, index) => {
      const found = headArrows[index];
      const inline = head[index]?.inline;
      if (wrapped && found && inline) wrapArrow(inline, found, state);
    });
    read.body.forEach((annotations, rowIndex) => {
      const row = body[rowIndex] ?? [];
      const found = bodyArrows[rowIndex];
      const first = row[0]?.inline;
      if (annotations.arrow && found && first) wrapArrow(first, found, state);
      annotations.cells.forEach((color, column) => {
        const cell = row[column];
        if (!color || !cell) return;
        cell.open.attrSet(`data-scale`, color.scale);
        cell.open.attrSet(`data-step`, String(color.step));
        if (!color.best) return;
        cell.open.attrSet(`data-best`, ``);
        const hidden = new state.Token(`data_tables_best_open`, `span`, 1);
        hidden.attrs = [[`class`, DATA_BEST_CLASS]];
        const text = new state.Token(`text`, ``, 0);
        text.content = labels.best;
        // A cell with no content has an inline token with no children to add to.
        if (cell.inline) {
          cell.inline.children ??= [];
          cell.inline.children.push(
            hidden,
            text,
            new state.Token(`data_tables_best_close`, `span`, -1)
          );
        }
      });
    });
    return true;
  };

  // At the end of the core chain: after attrs, whose blocks leave a cell's text and put their classes on the table first, and after the inline plugins, whose text the cells are read from.
  md.core.ruler.push(`data_tables`, (state) => {
    let table: Token | undefined;
    let head: Cell[] = [];
    let body: Cell[][] = [];
    let row: Cell[] | undefined;
    let cell: Cell | undefined;
    for (const token of state.tokens) {
      switch (token.type) {
        case `table_open`:
          table = token;
          head = [];
          body = [];
          break;
        case `tr_open`:
          row = [];
          break;
        case `th_open`:
        case `td_open`:
          cell = { open: token, inline: undefined };
          break;
        case `inline`:
          if (cell) cell.inline = token;
          break;
        case `th_close`:
        case `td_close`:
          if (cell) row?.push(cell);
          cell = undefined;
          break;
        case `tr_close`:
          if (row && table) {
            if (row.some((each) => each.open.type === `th_open`)) head = row;
            else body.push(row);
          }
          row = undefined;
          break;
        case `table_close`:
          if (table && annotate(head, body, state)) {
            table.attrJoin(`class`, DATA_TABLE_CLASS);
          }
          table = undefined;
          break;
        default:
      }
    }
  });
};
