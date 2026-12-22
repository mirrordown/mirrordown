import {
  createAttributeReader,
  createKbdTransform,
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
type LinkVisitor = NonNullable<MdastPluginInstance["link"]>;
type LinkReferenceVisitor = NonNullable<MdastPluginInstance["linkReference"]>;

// A `[[` in the source, or an escaped character of one or a character reference to it: those are literal, but a text node an earlier plugin wrote again no longer says so.
const MAYBE_KBD = /\[\[|\\\[|&(?:#0*91|#x0*5b|lsqb|lbrack);/i;

/**
 * The plugin's definition: only the keys it defines, with a synchronous visitor, so `markdownToHtml` returns its result directly.
 */
export interface KbdPlugin {
  name: string;
  options: { position: boolean };
  text: (...args: Parameters<TextVisitor>) => void;
  link: (...args: Parameters<LinkVisitor>) => void;
  linkReference: (...args: Parameters<LinkReferenceVisitor>) => void;
  image: (...args: Parameters<ImageVisitor>) => void;
  imageReference: (...args: Parameters<ImageReferenceVisitor>) => void;
}

/**
 * Sätteri plugin for keyboard-key syntax (`[[Ctrl]]`), wrapping each key in a custom `kbd` node that renders as a `<kbd>` element. The scan is shared with the remark plugin and markdown-it-kbd's rules through `@mirrordown/core`; it runs once per parent, the first time one of the parent's text nodes is visited.
 */
export const satteriKbd =
  (): ((ctx: PluginFactoryContext) => KbdPlugin | null) =>
  ({ source, features }) => {
    // A document without a marker has no node visited.
    if (!MAYBE_KBD.test(source)) return null;
    // Sätteri reads attribute blocks before plugins run, when the document's features turn them on: a block written right after a span is then the span's to take.
    const read =
      features.attributes === true
        ? createAttributeReader(markdownToMdast)
        : undefined;
    const transform = createKbdTransform<MdastTarget>(
      {
        text: (value) => ({ type: `text`, value }),
        wrap: (children) => ({ type: `kbd`, data: { hName: `kbd` }, children }),
        // A link GFM would make of a bare URL.
        link: (url, children) => ({ type: `link`, url, children })
      },
      source,
      true
    );
    const seen = new WeakSet<object>();
    const scan = (node: MdastTarget, ctx: Parameters<TextVisitor>[1]): void => {
      const parent = ctx.parent(node);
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
    };
    // A link's brackets can be a key's (`[[a]](b)`, or `[[a]]` beside a definition of `a`): its parent is scanned when the link's opening bracket is half of a `[[`.
    const scanLink = (
      node: MdastTarget,
      ctx: Parameters<TextVisitor>[1]
    ): void => {
      const start = node.position?.start.offset;
      if (start === undefined) return;
      if (
        source.startsWith(`[[`, start) ||
        source.startsWith(`[[`, start - 1)
      ) {
        scan(node, ctx);
      }
    };
    return defineMdastPlugin({
      name: `kbd`,
      // Positions let the scan tell escaped markers (`\[[`) from real ones.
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
        if (node.value.includes(`[[`)) scan(node, ctx);
      },
      link: scanLink,
      linkReference: scanLink
    });
  };
