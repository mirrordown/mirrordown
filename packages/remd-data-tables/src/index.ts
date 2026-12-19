import type { Element, ElementContent, Root, Text } from "hast";
import type { Plugin } from "unified";
import { SKIP, visit } from "unist-util-visit";
import {
  DATA_ARROW_CLASS,
  DATA_BEST_CLASS,
  DATA_TABLE_CLASS,
  DATA_TABLES_LABELS,
  dataTablesLabels,
  findDataArrow,
  readDataTable,
  type DataArrowMatch,
  type DataTablesLabels,
  type DataTablesOptions
} from "@mirrordown/core";

export type { DataTablesLabels, DataTablesOptions };
export { DATA_TABLES_LABELS };

const elements = (node: Element): Element[] =>
  node.children.filter((child): child is Element => child.type === `element`);

// A cell's text, as hast-util-to-string reads it: its text nodes, code included.
const textOf = (node: ElementContent): string =>
  node.type === `text`
    ? node.value
    : node.type === `element`
      ? node.children.map(textOf).join(``)
      : ``;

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
 * rehype plugin that color-codes the numbers of a GFM table whose header holds a direction arrow: `⬆️` or `↑` (higher is better), `⬇️` or `↓` (lower is better), `↕️` or `↕` (no better or worse). Tables come from `remark-gfm`. In the first header cell the arrow covers the whole table but its first column, in another header cell its column, and in a body row's first cell the rest of that row. The cells' units decide the scale: ratios (`2.5x`) diverge around 1×, signed or negative values around 0, a whole table of times or sizes is compared with each row's first value, and anything else is sequential. A colored cell gets `data-scale` and `data-step` attributes, which the stylesheet maps to colors; the best value of a sequential scope with a direction gets `data-best` and a visually hidden ` (best)`. The arrow is wrapped in a `<span role="img">` with its meaning as its label, and the table gets the class `markdown-data-table`. A table without an arrow, or whose arrows color nothing, is left as it was. Options set the labels. The reading is shared with the markdown-it and Sätteri plugins through `@mirrordown/core`.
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

  const annotate = (table: Element): void => {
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
      return;
    }
    const read = readDataTable({
      head: headArrows.map((found) => found?.arrow),
      body: body.map((row, index) => ({
        arrow: bodyArrows[index]?.arrow,
        cells: row.map((cell) => textOf(cell))
      }))
    });
    if (!read) return;

    read.head.forEach((wrapped, index) => {
      const found = headArrows[index];
      if (wrapped && found) wrapArrow(found);
    });
    read.body.forEach((annotations, rowIndex) => {
      const row = body[rowIndex] ?? [];
      const found = bodyArrows[rowIndex];
      if (annotations.arrow && found) wrapArrow(found);
      annotations.cells.forEach((color, column) => {
        const cell = row[column];
        if (!color || !cell) return;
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
    // After the table's own classes, where they are: hast's `className` list, or the `class` string remark's attrs plugin writes, which stays one attribute in its place.
    const { className, class: written } = table.properties;
    if (className === undefined && typeof written === `string`) {
      table.properties.class = `${written} ${DATA_TABLE_CLASS}`;
    } else {
      table.properties.className = [
        ...(Array.isArray(className) ? className : []),
        DATA_TABLE_CLASS
      ];
    }
  };

  return (tree) => {
    visit(tree, `element`, (node) => {
      if (node.tagName !== `table`) return undefined;
      annotate(node);
      return SKIP;
    });
  };
};
