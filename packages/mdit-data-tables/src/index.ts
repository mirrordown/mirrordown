import type { PluginWithOptions } from "markdown-it";
import type StateCore from "markdown-it/lib/rules_core/state_core.mjs";
import type Token from "markdown-it/lib/token.mjs";
import {
  DATA_ARROW_CLASS,
  DATA_BEST_CLASS,
  DATA_KEY_CLASS,
  DATA_RAMP_CLASS,
  DATA_SWATCH_CLASS,
  DATA_TABLE_CLASS,
  DATA_TABLE_LEGEND_CLASS,
  DATA_TABLE_SCROLL_CLASS,
  DATA_TABLES_LABELS,
  dataLegend,
  dataTablesLabels,
  findDataArrow,
  readDataTable,
  type DataArrowMatch,
  type DataLegendKey,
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
 * markdown-it plugin that color-codes the numbers of a GFM table whose header holds a direction arrow: `⬆️` or `↑` (higher is better), `⬇️` or `↓` (lower is better), `↕️` or `↕` (no better or worse). In the first header cell the arrow covers the whole table but its first column, in another header cell its column, and in a body row's first cell the rest of that row. The cells' units decide the scale: ratios (`2.5x`) diverge around 1×, signed or negative values around 0, a whole table of times or sizes is compared with each row's first value, and anything else is sequential. A colored cell gets `data-scale` (`sequential`, `diverging`, or either with `-neutral` under `↕️`) and `data-step` attributes, which the stylesheet maps to colors; the best value of a sequential scope with a direction gets `data-best` and a visually hidden ` (best)`. Numbers get `data-value`, the columns of numbers `data-numeric`, and a missing value in one `data-missing`. The arrow is wrapped in a `<span role="img">` with its meaning as its label. The table is wrapped in a `<div class="markdown-data-table">` holding a scroll region and a legend of the scales it uses. A table without an arrow, or whose arrows color nothing, is left as it was. Options set the labels. The optional client script (`@mirrordown/mdit-data-tables/client`) makes the headers sort their columns. The reading is shared with the rehype and Sätteri plugins through `@mirrordown/core`.
 */
export const dataTables: PluginWithOptions<DataTablesOptions> = (
  md,
  options = {}
) => {
  const labels = dataTablesLabels(options);
  const { escapeHtml } = md.utils;

  // The legend's HTML: each key as a span of its words and its ramp or swatch.
  const legendHtml = (keys: readonly DataLegendKey[]): string =>
    dataLegend(keys, labels)
      .map(
        (parts) =>
          `<span class="${DATA_KEY_CLASS}">${parts
            .map((part) =>
              `text` in part
                ? escapeHtml(part.text)
                : `ramp` in part
                  ? `<span class="${DATA_RAMP_CLASS}" data-ramp="${part.ramp}"></span>`
                  : `<span class="${DATA_SWATCH_CLASS}" data-swatch="${part.swatch}"></span>`
            )
            .join(``)}</span>`
      )
      .join(``);

  // The frame and the scroll region open before the table; the scroll region closes after it, then the legend, which the closing token holds as its content, and the frame.
  md.renderer.rules[`data_tables_open`] = (): string =>
    `<div class="${DATA_TABLE_CLASS}">\n<div class="${DATA_TABLE_SCROLL_CLASS}" role="region" tabindex="0" aria-label="${escapeHtml(labels.table)}">\n`;
  md.renderer.rules[`data_tables_close`] = (tokens, index): string =>
    `</div>\n<div class="${DATA_TABLE_LEGEND_CLASS}" aria-hidden="true">${tokens[index]?.content ?? ``}</div>\n</div>\n`;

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
      [`data-arrow`, arrow],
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

  // Colors a table's cells and wraps its arrows, returning the legend's keys; nothing when it colors nothing and the table is left as it was.
  const annotate = (
    head: Cell[],
    body: Cell[][],
    state: StateCore
  ): DataLegendKey[] | undefined => {
    const headArrows = head.map((cell) => cellArrow(cell.inline));
    const bodyArrows = body.map((row) => cellArrow(row[0]?.inline));
    if (
      !headArrows.some((found) => found !== undefined) &&
      !bodyArrows.some((found) => found !== undefined)
    ) {
      return undefined;
    }
    const read = readDataTable({
      head: headArrows.map((found) => found?.arrow),
      body: body.map((row, index) => ({
        arrow: bodyArrows[index]?.arrow,
        cells: row.map((cell) => cellText(cell.inline))
      })),
      // markdown-it writes a column's alignment as each cell's style.
      aligned: head.map((cell) =>
        (cell.open.attrGet(`style`) ?? ``).includes(`text-align`)
      )
    });
    if (!read) return undefined;

    read.head.forEach((wrapped, index) => {
      const found = headArrows[index];
      const inline = head[index]?.inline;
      if (wrapped && found && inline) wrapArrow(inline, found, state);
      if (read.numeric[index]) head[index]?.open.attrSet(`data-numeric`, ``);
    });
    read.body.forEach((annotations, rowIndex) => {
      const row = body[rowIndex] ?? [];
      const found = bodyArrows[rowIndex];
      const first = row[0]?.inline;
      if (annotations.arrow && found && first) wrapArrow(first, found, state);
      row.forEach((cell, column) => {
        if (read.numeric[column]) cell.open.attrSet(`data-numeric`, ``);
        const value = annotations.values[column];
        if (value !== undefined) cell.open.attrSet(`data-value`, String(value));
        if (annotations.missing[column]) {
          cell.open.attrSet(`data-missing`, ``);
        }
        const color = annotations.cells[column];
        if (!color) return;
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
    return read.legend;
  };

  // At the end of the core chain: after attrs, whose blocks leave a cell's text and put their classes on the table first, and after the inline plugins, whose text the cells are read from.
  md.core.ruler.push(`data_tables`, (state) => {
    let table: number | undefined;
    let head: Cell[] = [];
    let body: Cell[][] = [];
    let row: Cell[] | undefined;
    let cell: Cell | undefined;
    // Each data table's opening and closing token, and its legend's keys, wrapped once the walk is done.
    const wrapped: Array<[number, number, DataLegendKey[]]> = [];
    for (const [index, token] of state.tokens.entries()) {
      switch (token.type) {
        case `table_open`: {
          table = index;
          head = [];
          body = [];
          break;
        }
        case `tr_open`: {
          row = [];
          break;
        }
        case `th_open`:
        case `td_open`: {
          cell = { open: token, inline: undefined };
          break;
        }
        case `inline`: {
          if (cell) cell.inline = token;
          break;
        }
        case `th_close`:
        case `td_close`: {
          if (cell) row?.push(cell);
          cell = undefined;
          break;
        }
        case `tr_close`: {
          if (row && table !== undefined) {
            if (row.some((each) => each.open.type === `th_open`)) head = row;
            else body.push(row);
          }
          row = undefined;
          break;
        }
        case `table_close`: {
          const keys =
            table === undefined ? undefined : annotate(head, body, state);
          if (table !== undefined && keys) wrapped.push([table, index, keys]);
          table = undefined;
          break;
        }
        default:
      }
    }
    if (wrapped.length === 0) return;
    // One pass that rebuilds the list, so a document of many tables costs no more than its tokens.
    const tokens: Token[] = [];
    let next = 0;
    for (const [index, token] of state.tokens.entries()) {
      const [open, close, keys] = wrapped[next] ?? [];
      if (index === open) {
        const opening = new state.Token(`data_tables_open`, `div`, 1);
        opening.block = true;
        opening.level = token.level;
        tokens.push(opening);
      }
      tokens.push(token);
      if (index === close) {
        const closing = new state.Token(`data_tables_close`, `div`, -1);
        closing.block = true;
        closing.level = token.level;
        closing.content = legendHtml(keys ?? []);
        tokens.push(closing);
        next += 1;
      }
    }
    state.tokens = tokens;
  });
};
