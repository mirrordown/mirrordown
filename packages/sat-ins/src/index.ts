import {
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
  (): ((ctx: PluginFactoryContext) => InsPlugin) =>
  ({ source, features }) => {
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
        const parent = ctx.parent(node);
        if (seen.has(parent)) return;
        seen.add(parent);
        scanSpans(transform, parent, {
          source,
          read,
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
