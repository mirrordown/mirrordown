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

// A `++` in the source, or an escaped character of one or a character reference to it: those are literal, but a text node an earlier plugin wrote again no longer says so.
const MAYBE_INS = /\+\+|\\\+|&(?:#0*43|#x0*2b|plus);/i;

/**
 * The plugin's definition: only the keys it defines, with a synchronous visitor, so `markdownToHtml` returns its result directly.
 */
export interface InsPlugin {
  name: string;
  options: { position: boolean };
  text: (...args: Parameters<TextVisitor>) => void;
  image: (...args: Parameters<ImageVisitor>) => void;
  imageReference: (...args: Parameters<ImageReferenceVisitor>) => void;
}

/**
 * Sätteri plugin for insertion syntax (`++text++`), wrapping each match in a custom `insert` node that renders as an `<ins>` element. The scan is shared with the remark plugin and markdown-it's pairing rules through `@mirrordown/core`; it runs once per parent, the first time one of the parent's text nodes is visited.
 */
export const satteriIns =
  (): ((ctx: PluginFactoryContext) => InsPlugin | null) =>
  ({ source, features }) => {
    // A document without a marker has no node visited.
    if (!MAYBE_INS.test(source)) return null;
    // Sätteri reads attribute blocks before plugins run, when the document's features turn them on: a block written right after a span is then the span's to take.
    const read =
      features.attributes === true
        ? createAttributeReader(markdownToMdast)
        : undefined;
    // Sätteri's `cjkFriendlyEmphasis` feature makes its own `*`, `_`, `~~`, `~` and `^` flank by the CJK-friendly amendment; this span's runs follow the same switch, as the remark plugins follow remd-cjk-friendly.
    const cjkFriendly = features.cjkFriendlyEmphasis === true;
    const transform = createDelimitedTransform<MdastTarget>(
      `+`,
      {
        text: (value) => ({ type: `text`, value }),
        // A link GFM would make of a bare URL.
        link: (url, children) => ({ type: `link`, url, children }),
        wrap: (children) => ({
          type: `insert`,
          data: { hName: `ins` },
          children
        })
      },
      undefined,
      () => cjkFriendly
    );
    const seen = new WeakSet<object>();
    return defineMdastPlugin({
      name: `ins`,
      // Positions let the scan tell escaped markers (`\++`) from real ones.
      options: { position: true },
      // An image's alt is its description's text, which markdown-it writes without the spans' markers.
      image(node, ctx) {
        const alt = transform.alt(node, source);
        if (alt !== undefined) ctx.setField(node, `alt`, alt);
      },
      imageReference(node, ctx) {
        const alt = transform.alt(node, source);
        if (alt !== undefined) ctx.setField(node, `alt`, alt);
      },
      text(node, ctx) {
        if (!node.value.includes(`++`)) return;
        // The text of a bare URL is read by its parent's scan, for a run at its edges.
        const holder = ctx.parent(node);
        const parent =
          bareLinkText(holder) === undefined ? holder : ctx.parent(holder);
        if (!parent || seen.has(parent)) return;
        seen.add(parent);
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
