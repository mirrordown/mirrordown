import {
  DATA_ARROW_CLASS,
  DATA_BEST_CLASS,
  DATA_TABLE_CLASS,
  DATA_TABLES_LABELS,
  MAYBE_DATA_ARROW,
  dataTablesLabels,
  findDataArrow,
  readDataTable,
  type DataArrowMatch,
  type DataTablesLabels,
  type DataTablesOptions
} from "@mirrordown/core";
import {
  defineHastPlugin,
  type HastVisitorContext,
  type HastNode,
  type HastVisitorInstance,
  type PluginFactoryContext
} from "satteri";

export type { DataTablesLabels, DataTablesOptions };
export { DATA_TABLES_LABELS };

type ElementVisitor = Extract<
  NonNullable<HastVisitorInstance["element"]>,
  { filter: string[] }
>;
// hast's element and text, as Sätteri types them.
type Element = Parameters<ElementVisitor["visit"]>[0];
type Text = Extract<HastNode, { type: "text" }>;

/**
 * The plugin's definition: only the keys it defines, with a synchronous visitor, so `markdownToHtml` returns its result directly.
 */
export interface DataTablesPlugin {
  name: string;
  element: {
    filter: string[];
    visit: (...args: Parameters<ElementVisitor["visit"]>) => void;
  };
}

const elements = (node: Element): Element[] =>
  node.children.filter((child): child is Element => child.type === `element`);

interface FoundArrow extends DataArrowMatch {
  text: Text;
}

// The first arrow in a cell's text outside its code spans, with the text node it stands in.
const cellArrow = (cell: Element | undefined): FoundArrow | undefined => {
  if (!cell) return undefined;
  for (const child of cell.children) {
    if (child.type === `text`) {
      const match = findDataArrow(child.value);
      if (match) return { ...match, text: child };
    } else if (child.type === `element` && child.tagName !== `code`) {
      const found = cellArrow(child);
      if (found) return found;
    }
  }
  return undefined;
};

/**
 * Sätteri plugin that color-codes the numbers of a GFM table whose header holds a direction arrow: `⬆️` or `↑` (higher is better), `⬇️` or `↓` (lower is better), `↕️` or `↕` (no better or worse). Tables come from the `gfm` feature. In the first header cell the arrow covers the whole table but its first column, in another header cell its column, and in a body row's first cell the rest of that row. The cells' units decide the scale: ratios (`2.5x`) diverge around 1×, signed or negative values around 0, a whole table of times or sizes is compared with each row's first value, and anything else is sequential. A colored cell gets `data-scale` and `data-step` attributes, which the stylesheet maps to colors; the best value of a sequential scope with a direction gets `data-best` and a visually hidden ` (best)`. The arrow is wrapped in a `<span role="img">` with its meaning as its label, and the table gets the class `markdown-data-table`. A table without an arrow, or whose arrows color nothing, is left as it was. Options set the labels. A document whose source holds no arrow (and no `&`, which could spell one) gets no visitor at all, so its tables are never read from JavaScript. The reading is shared with the markdown-it and rehype plugins through `@mirrordown/core`.
 */
export const satteriDataTables = (
  options: DataTablesOptions = {}
): ((ctx: PluginFactoryContext) => DataTablesPlugin | null) => {
  const labels = dataTablesLabels(options);

  // The arrow's text node becomes the text before it, the wrapped arrow, and the text after it, without leaving an empty text node on either side.
  const wrapArrow = (
    { text, index, length, arrow }: FoundArrow,
    ctx: HastVisitorContext
  ): void => {
    const before = text.value.slice(0, index);
    const after = text.value.slice(index + length);
    ctx.replaceNode(text, [
      ...(before === `` ? [] : [{ type: `text` as const, value: before }]),
      {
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
      },
      ...(after === `` ? [] : [{ type: `text` as const, value: after }])
    ]);
  };

  const plugin = defineHastPlugin({
    name: `data-tables`,
    element: {
      filter: [`table`],
      visit(table, ctx) {
        // One native call, before any of the table is built in JavaScript: a table whose text holds no arrow has none to find. The document's `&` or another table's arrow is what brought the visitor here.
        if (!findDataArrow(ctx.textContent(table))) return;
        const rows = elements(table).flatMap((section) =>
          elements(section).map((row) => ({
            head: section.tagName === `thead`,
            cells: elements(row)
          }))
        );
        const head = rows.find((row) => row.head)?.cells ?? [];
        const body = rows.filter((row) => !row.head).map((row) => row.cells);
        const headArrows = head.map(cellArrow);
        // A row's first cell is built only when its text holds an arrow, which most rows' names do not.
        const bodyArrows = body.map(([first]) =>
          first && findDataArrow(ctx.textContent(first))
            ? cellArrow(first)
            : undefined
        );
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
            cells: row.map((cell) => ctx.textContent(cell))
          }))
        });
        if (!read) return;

        read.head.forEach((wrapped, index) => {
          const found = headArrows[index];
          if (wrapped && found) wrapArrow(found, ctx);
        });
        read.body.forEach((annotations, rowIndex) => {
          const row = body[rowIndex] ?? [];
          const found = bodyArrows[rowIndex];
          if (annotations.arrow && found) wrapArrow(found, ctx);
          annotations.cells.forEach((color, column) => {
            const cell = row[column];
            if (!color || !cell) return;
            ctx.setProperty(cell, `dataScale`, color.scale);
            ctx.setProperty(cell, `dataStep`, String(color.step));
            if (!color.best) return;
            ctx.setProperty(cell, `dataBest`, ``);
            ctx.appendChild(cell, {
              type: `element`,
              tagName: `span`,
              properties: { className: [DATA_BEST_CLASS] },
              children: [{ type: `text`, value: labels.best }]
            });
          });
        });
        const className = table.properties.className;
        ctx.setProperty(table, `className`, [
          ...(Array.isArray(className) ? className : []),
          DATA_TABLE_CLASS
        ]);
      }
    }
  });

  // Reading a node's children from JavaScript builds them, so a document that can hold no arrow gets no visitor.
  return ({ source }) => (MAYBE_DATA_ARROW.test(source) ? plugin : null);
};
