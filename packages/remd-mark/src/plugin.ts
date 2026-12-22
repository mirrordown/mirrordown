import type { Plugin, Transformer } from "unified";
import type { Data, Parent, PhrasingContent, Root, RootContent } from "mdast";
import {
  bareLinkText,
  cjkFriendlyEnabled,
  createDelimitedTransform,
  gfmAutolinksEnabled,
  insideLinks,
  createHighlightMarkers,
  maskTreeEscapes,
  mayHoldSpans,
  visit,
  type MarkOptions
} from "@mirrordown/core";

export type { MarkOptions };

/** Optional data carried by a {@link Mark} node. */
export interface MarkData extends Data {}

/** An mdast node for `==highlighted==` text, rendered as a `<mark>` element. */
export interface Mark extends Parent {
  type: `mark`;
  children: PhrasingContent[];
  data?: MarkData | undefined;
}

/**
 * remark plugin for highlight syntax (`==text==`), wrapping each match in a
 * {@link Mark} node that renders as a `<mark>` element. A highlight that starts with a marker emoji names a variant in `data-highlight`: a colour emoji is removed (`==🔴text==` renders `<mark data-highlight="red">text</mark>`), a label's is kept (`==🐛 Bug==` renders `<mark data-highlight="bug">🐛 Bug</mark>`). `options.markers` adds, renames and turns off markers.
 */
// oxlint-disable-next-line func-style -- typed as unified's `Plugin`, and uses `this`: a declaration would change the exported type
export const remarkMark: Plugin<[MarkOptions?], Root> = function (
  options = {}
) {
  const markers = createHighlightMarkers(options);
  // remd-cjk-friendly says in the processor's data whether runs flank by its rule. It is read when the tree is transformed, so the two plugins may be listed in either order.
  const data = this.data();
  // The scan is shared with the Sätteri plugin through @mirrordown/core.
  const transform = createDelimitedTransform<PhrasingContent>(
    `=`,
    {
      text: (value) => ({ type: `text`, value }),
      wrap: (children): Mark => {
        // Under the key the attrs plugin writes, so a `data-highlight` in an attribute block replaces it.
        const variant = markers.take(children);
        return {
          type: `mark`,
          children,
          data: variant
            ? { hName: `mark`, hProperties: { "data-highlight": variant } }
            : { hName: `mark` }
        };
      },
      // A link GFM would make of a bare URL; one with a position is pass 1's, which links while it tokenizes.
      link: (url, children) => ({ type: `link`, url, title: null, children }),
      pass: (link) => (link.position ? 1 : 2)
    },
    undefined,
    () => cjkFriendlyEnabled(data)
  );

  const transformer: Transformer<Root> = (tree, file) => {
    if (!mayHoldSpans(tree, `==`)) return;
    // Escapes are resolved before this runs; mask escaped characters so a
    // backslash-escaped delimiter is not matched, as in markdown-it.
    const source = String(file);
    const restoreEscapes = maskTreeEscapes(tree, source);
    const seen = new WeakSet<Parent>();
    // With GFM's bare URLs, the text a span cuts is read for them again, outside links.
    const autolinks = gfmAutolinksEnabled(data);
    const linked = autolinks ? insideLinks(tree) : undefined;
    // A bare URL's link is visited for a run at its edges, which its parent's scan reads.
    visit(tree, (node: RootContent, _index, parent: Parent | undefined) => {
      if (node.type !== `text` && bareLinkText(node) === undefined) return;
      // Marks the scan built have already had their content scanned.
      // A bare URL is one piece of text, as markdown-it reads it: no span starts inside one.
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

  return transformer;
};
