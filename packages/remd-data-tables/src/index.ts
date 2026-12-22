import type { Element, ElementContent, Root, Text } from "hast";
import type { Plugin } from "unified";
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
  SKIP,
  visit,
  type DataArrowMatch,
  type DataLegendKey,
  type DataTablesLabels,
  type DataTablesOptions
} from "@mirrordown/core";

export type { DataTablesLabels, DataTablesOptions };
export { DATA_TABLES_LABELS };

const elements = (node: Element): Element[] =>
  node.children.filter((child): child is Element => child.type === `element`);

const NEWLINE: Text = { type: `text`, value: `\n` };

// The frame around a data table: its scroll region, then its legend, with a line break between each, as markdown-it writes them.
const frame = (
  table: Element,
  keys: readonly DataLegendKey[],
  labels: DataTablesLabels
): Element => ({
  type: `element`,
  tagName: `div`,
  properties: { className: [DATA_TABLE_CLASS] },
  children: [
    { ...NEWLINE },
    {
      type: `element`,
      tagName: `div`,
      properties: {
        className: [DATA_TABLE_SCROLL_CLASS],
        role: `region`,
        tabIndex: 0,
        ariaLabel: labels.table
      },
      children: [{ ...NEWLINE }, table, { ...NEWLINE }]
    },
    { ...NEWLINE },
    {
      type: `element`,
      tagName: `div`,
      properties: { className: [DATA_TABLE_LEGEND_CLASS], ariaHidden: `true` },
      children: dataLegend(keys, labels).map((parts): Element => ({
        type: `element`,
        tagName: `span`,
        properties: { className: [DATA_KEY_CLASS] },
        children: parts.map((part): ElementContent =>
          `text` in part
            ? { type: `text`, value: part.text }
            : {
                type: `element`,
                tagName: `span`,
                properties:
                  `ramp` in part
                    ? { className: [DATA_RAMP_CLASS], dataRamp: part.ramp }
                    : {
                        className: [DATA_SWATCH_CLASS],
                        dataSwatch: part.swatch
                      },
                children: []
              }
        )
      }))
    },
    { ...NEWLINE }
  ]
});

// A cell's text, as hast-util-to-string reads it: its text nodes, code included.
const textOf = (node: ElementContent): string =>
  node.type === `text`
    ? node.value
    : node.type === `element`
      ? node.children.map(textOf).join(``)
      : ``;

// Whether the author aligned a header cell's column: remark-rehype writes it as `align`, and a style is how other tools write it.
const isAligned = (cell: Element): boolean => {
  const { align, style } = cell.properties;
  return (
    align !== undefined ||
    (typeof style === `string` && style.includes(`text-align`))
  );
};

interface FoundArrow extends DataArrowMatch {
  parent: Element;
  text: Text;
}

// The first arrow in a cell's text outside its code spans, with the text node it stands in.
const cellArrow = (cell: Element | undefined): FoundArrow | undefined => {
  if (!cell) return undefined;
  for (const child of cell.children) {
    if (child.type === `text`) {
      const match = findDataArrow(child.value);
      if (match) return { ...match, parent: cell, text: child };
    } else if (child.type === `element` && child.tagName !== `code`) {
      const found = cellArrow(child);
      if (found) return found;
    }
  }
  return undefined;
};

/**
 * rehype plugin that color-codes the numbers of a GFM table whose header holds a direction arrow: `⬆️` or `↑` (higher is better), `⬇️` or `↓` (lower is better), `↕️` or `↕` (no better or worse). Tables come from `remark-gfm`. In the first header cell the arrow covers the whole table but its first column, in another header cell its column, and in a body row's first cell the rest of that row. The cells' units decide the scale: ratios (`2.5x`) diverge around 1×, signed or negative values around 0, a whole table of times or sizes is compared with each row's first value, and anything else is sequential. A colored cell gets `data-scale` (`sequential`, `diverging`, or either with `-neutral` under `↕️`) and `data-step` attributes, which the stylesheet maps to colors; the best value of a sequential scope with a direction gets `data-best` and a visually hidden ` (best)`. Numbers get `data-value`, the columns of numbers `data-numeric`, and a missing value in one `data-missing`. The arrow is wrapped in a `<span role="img">` with its meaning as its label. The table is wrapped in a `<div class="markdown-data-table">` holding a scroll region and a legend of the scales it uses. A table without an arrow, or whose arrows color nothing, is left as it was. Options set the labels. The optional client script (`@mirrordown/remd-data-tables/client`) makes the headers sort their columns. The reading is shared with the markdown-it and Sätteri plugins through `@mirrordown/core`.
 */
export const rehypeDataTables: Plugin<[DataTablesOptions?], Root> = (
  options = {}
) => {
  const labels = dataTablesLabels(options);

  // The arrow's text node becomes the text before it, the wrapped arrow, and the text after it, without leaving an empty text node on either side.
  const wrapArrow = ({
    parent,
    text,
    index,
    length,
    arrow
  }: FoundArrow): void => {
    const before = text.value.slice(0, index);
    const after = text.value.slice(index + length);
    const span: Element = {
      type: `element`,
      tagName: `span`,
      properties: {
        className: [DATA_ARROW_CLASS],
        dataArrow: arrow,
        role: `img`,
        ariaLabel: labels[arrow]
      },
      children: [
        { type: `text`, value: text.value.slice(index, index + length) }
      ]
    };
    parent.children.splice(
      parent.children.indexOf(text),
      1,
      ...(before === `` ? [] : [{ type: `text` as const, value: before }]),
      span,
      ...(after === `` ? [] : [{ type: `text` as const, value: after }])
    );
  };

  // Colors a table's cells and wraps its arrows, returning the legend's keys; nothing when it colors nothing and the table is left as it was.
  const annotate = (table: Element): DataLegendKey[] | undefined => {
    const rows = elements(table).flatMap((section) =>
      elements(section).map((row) => ({
        head: section.tagName === `thead`,
        cells: elements(row)
      }))
    );
    const head = rows.find((row) => row.head)?.cells ?? [];
    const body = rows.filter((row) => !row.head).map((row) => row.cells);
    const headArrows = head.map(cellArrow);
    const bodyArrows = body.map((row) => cellArrow(row[0]));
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
        cells: row.map((cell) => textOf(cell))
      })),
      aligned: head.map(isAligned)
    });
    if (!read) return undefined;

    read.head.forEach((wrapped, index) => {
      const found = headArrows[index];
      if (wrapped && found) wrapArrow(found);
      const cell = head[index];
      if (read.numeric[index] && cell) cell.properties.dataNumeric = ``;
    });
    read.body.forEach((annotations, rowIndex) => {
      const row = body[rowIndex] ?? [];
      const found = bodyArrows[rowIndex];
      if (annotations.arrow && found) wrapArrow(found);
      row.forEach((cell, column) => {
        if (read.numeric[column]) cell.properties.dataNumeric = ``;
        const value = annotations.values[column];
        if (value !== undefined) cell.properties.dataValue = String(value);
        if (annotations.missing[column]) cell.properties.dataMissing = ``;
        const color = annotations.cells[column];
        if (!color) return;
        cell.properties.dataScale = color.scale;
        cell.properties.dataStep = String(color.step);
        if (!color.best) return;
        cell.properties.dataBest = ``;
        cell.children.push({
          type: `element`,
          tagName: `span`,
          properties: { className: [DATA_BEST_CLASS] },
          children: [{ type: `text`, value: labels.best }]
        });
      });
    });
    return read.legend;
  };

  return (tree) => {
    visit(
      tree,
      `element`,
      (node: Element, index, parent: Element | Root | undefined) => {
        if (node.tagName !== `table`) return undefined;
        const keys = annotate(node);
        if (keys && parent && index !== undefined) {
          parent.children[index] = frame(node, keys, labels);
        }
        return SKIP;
      }
    );
  };
};
