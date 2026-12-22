import {
  bareLinkText,
  createAttributeReader,
  createDelimitedTransform,
  createHighlightMarkers,
  scanSpans,
  type MarkOptions
} from "@mirrordown/core";
import {
  defineMdastPlugin,
  markdownToMdast,
  type MdastPluginInstance,
  type MdastTarget,
  type PluginFactoryContext
} from "satteri";

export type { MarkOptions };

type TextVisitor = NonNullable<MdastPluginInstance["text"]>;
type ImageVisitor = NonNullable<MdastPluginInstance["image"]>;
type ImageReferenceVisitor = NonNullable<MdastPluginInstance["imageReference"]>;

// A `==` in the source, or an escaped character of one or a character reference to it: those are literal, but a text node an earlier plugin wrote again no longer says so.
const MAYBE_MARK = /[=]=|\\=|&(?:#0*61|#x0*3d|equals);/i;

/**
 * The plugin's definition: only the keys it defines, with a synchronous visitor, so `markdownToHtml` returns its result directly.
 */
export interface MarkPlugin {
  name: string;
  options: { position: boolean };
  text: (...args: Parameters<TextVisitor>) => void;
  image: (...args: Parameters<ImageVisitor>) => void;
  imageReference: (...args: Parameters<ImageReferenceVisitor>) => void;
}

/**
 * Sätteri plugin for highlight syntax (`==text==`), wrapping each match in a custom `mark` node that renders as a `<mark>` element. A highlight that starts with a marker emoji names a variant in `data-highlight`: a colour emoji is removed (`==🔴text==` renders `<mark data-highlight="red">text</mark>`), a label's is kept (`==🐛 Bug==` renders `<mark data-highlight="bug">🐛 Bug</mark>`). `options.markers` adds, renames and turns off markers. The scan is shared with the remark plugin and markdown-it's pairing rules through `@mirrordown/core`; it runs once per parent, the first time one of the parent's text nodes is visited.
 */
export const satteriMark = (
  options: MarkOptions = {}
): ((ctx: PluginFactoryContext) => MarkPlugin | null) => {
  // Once per plugin, not per document, so a bad option throws where the plugin is created.
  const markers = createHighlightMarkers(options);
  return ({ source, features }) => {
    // A document without a marker has no node visited.
    if (!MAYBE_MARK.test(source)) return null;
    // Sätteri reads attribute blocks before plugins run, when the document's features turn them on: a block written right after a span is then the span's to take.
    const read =
      features.attributes === true
        ? createAttributeReader(markdownToMdast)
        : undefined;
    // Sätteri's `cjkFriendlyEmphasis` feature makes its own `*`, `_`, `~~`, `~` and `^` flank by the CJK-friendly amendment; this span's runs follow the same switch, as the remark plugins follow remd-cjk-friendly.
    const cjkFriendly = features.cjkFriendlyEmphasis === true;
    const transform = createDelimitedTransform<MdastTarget>(
      `=`,
      {
        text: (value) => ({ type: `text`, value }),
        // A link GFM would make of a bare URL.
        link: (url, children) => ({ type: `link`, url, children }),
        wrap: (children) => {
          // Under the key Sätteri's attribute blocks write, so a `data-highlight` in one replaces it.
          const variant = markers.take(children);
          return {
            type: `mark`,
            data: variant
              ? { hName: `mark`, hProperties: { "data-highlight": variant } }
              : { hName: `mark` },
            children
          };
        }
      },
      undefined,
      () => cjkFriendly
    );
    const seen = new WeakSet<object>();
    return defineMdastPlugin({
      name: `mark`,
      // Positions let the scan tell escaped markers (`\==`) from real ones.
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
        if (!node.value.includes(`==`)) return;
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
};
