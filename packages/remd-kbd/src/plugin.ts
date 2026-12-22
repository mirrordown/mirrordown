import type { Plugin, Transformer } from "unified";
import type { Data, Parent, PhrasingContent, Root, RootContent } from "mdast";
import {
  bareLinkText,
  createKbdTransform,
  gfmAutolinksEnabled,
  insideLinks,
  maskTreeEscapes,
  mayHoldKeys,
  visit
} from "@mirrordown/core";

/** Optional data carried by a {@link Kbd} node. */
export interface KbdData extends Data {}

/** An mdast node for `[[key]]` syntax, rendered as a `<kbd>` element. */
export interface Kbd extends Parent {
  type: `kbd`;
  children: PhrasingContent[];
  data?: KbdData | undefined;
}

const transformerFor =
  (data: object): Transformer<Root> =>
  (tree, file) => {
    if (!mayHoldKeys(tree)) return;
    // Escapes are resolved before this runs; mask escaped characters so a backslash-escaped bracket is not matched, as in markdown-it.
    const source = String(file);
    const restoreEscapes = maskTreeEscapes(tree, source);
    // The scan reads the source to lay a link out as written, so it is built for each file.
    const transform = createKbdTransform<PhrasingContent>(
      {
        text: (value) => ({ type: `text`, value }),
        wrap: (children): Kbd => ({
          type: `kbd`,
          children,
          data: { hName: `kbd` }
        }),
        // A link GFM would make of a bare URL; one with a position is pass 1's, which links while it tokenizes.
        link: (url, children) => ({ type: `link`, url, title: null, children }),
        pass: (link) => (link.position ? 1 : 2)
      },
      source
    );
    const seen = new WeakSet<Parent>();
    // With GFM's bare URLs, the text a key cuts, or takes out of a link, is read for them again, outside links.
    const autolinks = gfmAutolinksEnabled(data);
    const linked = autolinks ? insideLinks(tree) : undefined;
    // A link is visited as well as text: its brackets can be a key's (`[[a]](b)`), and its parent may hold no text at all.
    const inline = new Set([`text`, `link`, `linkReference`]);
    visit(tree, (node, _index, parent: Parent | undefined) => {
      if (!inline.has(node.type)) return;
      // Keys the scan built have already had their content scanned. A bare URL is one piece of text, as markdown-it reads it: no key starts inside one.
      if (
        !parent ||
        seen.has(parent) ||
        transform.built(parent) ||
        bareLinkText(parent) !== undefined
      ) {
        return;
      }
      seen.add(parent);
      // A text node's parent holds phrasing content.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      const children = parent.children as PhrasingContent[];
      const next = transform(children, parent.type, source, {
        autolinks: autolinks && !linked?.has(parent)
      });
      if (next !== children) parent.children = [...next];
      // Walk the restructured children from the start; this parent is done.
      return 0;
    });
    restoreEscapes();
    // An image's alt is its description's text, which markdown-it writes without the spans' markers.
    visit(tree, (node: RootContent) => {
      if (node.type !== `image` && node.type !== `imageReference`) return;
      const alt = transform.alt(node, source);
      if (alt !== undefined) node.alt = alt;
    });
  };

/**
 * remark plugin for keyboard-key syntax (`[[Ctrl]]`), wrapping each match in a {@link Kbd} node that renders as a `<kbd>` element. The scan is shared with markdown-it-kbd's rules and the Sätteri plugin through `@mirrordown/core`: keys nest (`[[Ctrl+[[C]]]]`), and a line ending before the closing `]]` leaves the text as is.
 */
// oxlint-disable-next-line func-style -- typed as unified's `Plugin`, and uses `this`: a declaration would change the exported type
export const remarkKbd: Plugin<[], Root> = function () {
  // remark-gfm says in the processor's data whether the document has bare URLs. It is read when the tree is transformed, so the two plugins may be listed in either order.
  return transformerFor(this.data());
};
