import {
  bareLinkText,
  createAttributeReader,
  createDelimitedTransform,
  scanSpans
} from "@mirrordown/core";
import {
  defineMdastPlugin,
  markdownToMdast,
  type MdastPluginInstance,
  type MdastTarget,
  type PluginFactoryContext
} from "satteri";

type TextVisitor = NonNullable<MdastPluginInstance["text"]>;
type ImageVisitor = NonNullable<MdastPluginInstance["image"]>;
type ImageReferenceVisitor = NonNullable<MdastPluginInstance["imageReference"]>;

// A `||` in the source, or an escaped character of one or a character reference to it: those are literal, but a text node an earlier plugin wrote again no longer says so.
const MAYBE_SPOILER = /\|\||\\\||&(?:#0*124|#x0*7c|vert|verbar|verticalline);/i;

/**
 * The plugin's definition: only the keys it defines, with a synchronous visitor, so `markdownToHtml` returns its result directly.
 */
export interface SpoilerPlugin {
  name: string;
  options: { position: boolean };
  text: (...args: Parameters<TextVisitor>) => void;
  image: (...args: Parameters<ImageVisitor>) => void;
  imageReference: (...args: Parameters<ImageReferenceVisitor>) => void;
}

// Whether `node` is inside a table cell, however far up.
const inTableCell = (
  node: MdastTarget,
  ctx: Parameters<TextVisitor>[1]
): boolean => {
  for (
    let ancestor = ctx.parent(node);
    ancestor;
    ancestor = ctx.parent(ancestor)
  ) {
    if (ancestor.type === `tableCell`) return true;
  }
  return false;
};

// A spoiler nested deeper than this stays text, as in the markdown-it and remark plugins: Sätteri rejects a document whose content nests deeper than 128 levels, and a spoiler is two levels here (the label and the content span).
const MAX_DEPTH = 50;

/**
 * Sätteri plugin for Discord-style spoiler syntax (`||text||`), rendering a JavaScript-free click-to-reveal spoiler: a `<label>` wrapping a visually-hidden checkbox and the content `<span>`, which CSS reveals when the box is checked. The scan is shared with the remark plugin and markdown-it's pairing rules through `@mirrordown/core`, and the output is byte-identical to `@mirrordown/mdit-spoiler`.
 */
export const satteriSpoiler =
  (): ((ctx: PluginFactoryContext) => SpoilerPlugin | null) =>
  ({ source, features }) => {
    // A document without a marker has no node visited.
    if (!MAYBE_SPOILER.test(source)) return null;
    // Sätteri reads attribute blocks before plugins run, when the document's features turn them on: a block written right after a span is then the span's to take.
    const read =
      features.attributes === true
        ? createAttributeReader(markdownToMdast)
        : undefined;
    // Sätteri's `cjkFriendlyEmphasis` feature makes its own `*`, `_`, `~~`, `~` and `^` flank by the CJK-friendly amendment; this span's runs follow the same switch, as the remark plugins follow remd-cjk-friendly.
    const cjkFriendly = features.cjkFriendlyEmphasis === true;
    const transform = createDelimitedTransform<MdastTarget>(
      `|`,
      {
        text: (value) => ({ type: `text`, value }),
        // A link GFM would make of a bare URL.
        link: (url, children) => ({ type: `link`, url, children }),
        // Sätteri has no hast handler hook, so the label, checkbox and span are custom nodes rendering through `hName`. The checkbox precedes the span so CSS's `:checked ~ .content` combinator reaches it.
        // A block written right after a spoiler is read and dropped, as in the other engines, whose renderers build the label without the attributes their attrs plugins leave on the spoiler.
        attributes: () => {},
        wrap: (children) => ({
          type: `spoiler`,
          data: {
            hName: `label`,
            hProperties: { className: [`markdown-spoiler`] }
          },
          children: [
            {
              type: `spoilerToggle`,
              data: {
                hName: `input`,
                hProperties: {
                  type: `checkbox`,
                  className: [`markdown-spoiler-toggle`],
                  ariaLabel: `spoiler`
                }
              }
            },
            {
              type: `spoilerContent`,
              data: {
                hName: `span`,
                hProperties: { className: [`markdown-spoiler-content`] }
              },
              children
            }
          ]
        })
      },
      MAX_DEPTH,
      () => cjkFriendly
    );
    const seen = new WeakSet<object>();
    return defineMdastPlugin({
      name: `spoiler`,
      // Positions let the scan tell escaped markers (`\||`) from real ones.
      options: { position: true },
      // An image's alt is its description's text, which markdown-it writes without the spans' markers. In a table cell, however far up, `\|` is the table's way to write a pipe, and so a spoiler's there, not an escape.
      image(node, ctx) {
        const alt = transform.alt(node, source, inTableCell(node, ctx));
        if (alt !== undefined) ctx.setField(node, `alt`, alt);
      },
      imageReference(node, ctx) {
        const alt = transform.alt(node, source, inTableCell(node, ctx));
        if (alt !== undefined) ctx.setField(node, `alt`, alt);
      },
      text(node, ctx) {
        if (!node.value.includes(`||`)) return;
        // The text of a bare URL is read by its parent's scan, for a run at its edges.
        const holder = ctx.parent(node);
        const parent =
          bareLinkText(holder) === undefined ? holder : ctx.parent(holder);
        if (!parent || seen.has(parent)) return;
        seen.add(parent);
        // In a table cell `\|` is the table's way to write a pipe, the only way to write a spoiler there, and not an escape: `scanSpans` looks for the cell however far up it is (`| *\|\|x\|\|* |`).
        scanSpans(transform, parent, {
          source,
          read,
          // GFM, and with it its bare URLs, is on unless turned off.
          autolinks: features.gfm !== false,
          parent: (of) => ctx.parent(of),
          setChildren: (of, children) => {
            ctx.setProperty(of, `children`, children);
          },
          setData: (of, data) => {
            ctx.setProperty(of, `data`, data);
          }
        });
      }
    });
  };
