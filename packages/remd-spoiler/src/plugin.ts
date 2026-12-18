import { visit } from "unist-util-visit";
import type { Plugin, Transformer } from "unified";
import type { Data, Parent, PhrasingContent, Root } from "mdast";
import type { Element, ElementContent, Properties } from "hast";
import {
  bareLinkText,
  cjkFriendlyEnabled,
  createDelimitedTransform,
  gfmAutolinksEnabled,
  insideLinks,
  maskTreeEscapes
} from "@mirrordown/core";

// A spoiler nested deeper than this stays text, as in the markdown-it and Sätteri plugins: Sätteri rejects a document whose content nests deeper than 128 levels, and a spoiler is two levels there (the label and the content span).
const MAX_DEPTH = 50;

/** Optional data carried by a {@link Spoiler} node. */
export interface SpoilerData extends Data {}

/**
 * An mdast node for `||spoiler||` text, rendered as a click-to-reveal spoiler
 * (a `<label>` wrapping a checkbox and a content `<span>`).
 */
export interface Spoiler extends Parent {
  type: `spoiler`;
  children: PhrasingContent[];
  data?: SpoilerData | undefined;
}

// Minimal hast-handler surface. remark-rehype's real `State`/`Handler` types
// carry the whole conversion API; we only need `all()` to convert this node's
// mdast children into hast. Typed locally to avoid a dependency on
// mdast-util-to-hast just for two type names.
interface HastState {
  all: (node: Spoiler) => ElementContent[];
  patch: (from: Spoiler, to: Element) => void;
}
type SpoilerHandler = (state: HastState, node: Spoiler) => Element;

/**
 * Build the `<label><input><span>...</span></label>` hast subtree. The checkbox
 * precedes the content span so CSS's `:checked ~ .content` combinator can reach
 * it; the content is a following sibling, not a child, of the checkbox.
 */
const buildSpoilerHast = (state: HastState, node: Spoiler): Element => {
  const inputProps: Properties = {
    type: `checkbox`,
    class: `markdown-spoiler-toggle`,
    "aria-label": `spoiler`
  };
  const input: Element = {
    type: `element`,
    tagName: `input`,
    properties: inputProps,
    children: []
  };
  const content: Element = {
    type: `element`,
    tagName: `span`,
    properties: { class: `markdown-spoiler-content` },
    children: state.all(node)
  };
  const result: Element = {
    type: `element`,
    tagName: `label`,
    properties: { class: `markdown-spoiler` },
    children: [input, content]
  };
  state.patch(node, result);
  return result;
};

/** mdast-to-hast handler for spoiler nodes, for use with `remark-rehype`. */
export const spoilerHastHandlers: Record<string, SpoilerHandler> = {
  spoiler: buildSpoilerHast
};

/**
 * remark plugin for Discord-style spoiler syntax (`||text||`), wrapping each match in a {@link Spoiler} node. Pair with {@link spoilerHastHandlers} via `remarkRehype({ handlers: spoilerHastHandlers })` so the node renders as a click-to-reveal spoiler. The scan is shared with markdown-it's pairing rules and the Sätteri plugin through `@mirrordown/core`, and the output is byte-identical to `@mirrordown/mdit-spoiler`.
 */
// oxlint-disable-next-line func-style -- typed as unified's `Plugin`, and uses `this`: a declaration would change the exported type
export const remarkSpoiler: Plugin<[], Root> = function () {
  // remd-cjk-friendly says in the processor's data whether runs flank by its rule. It is read when the tree is transformed, so the two plugins may be listed in either order.
  const data = this.data();
  const transform = createDelimitedTransform<PhrasingContent>(
    `|`,
    {
      text: (value) => ({ type: `text`, value }),
      // `spoilerHastHandlers` builds the element and never reads this data. It is what renders when the handlers were not passed to `remark-rehype`: the content span alone, which the stylesheet covers and nothing can reveal, where the default for an unknown node is a `<div>` with the content in the clear.
      wrap: (children): Spoiler => ({
        type: `spoiler`,
        children,
        data: {
          hName: `span`,
          hProperties: { className: [`markdown-spoiler-content`] }
        }
      }),
      // A link GFM would make of a bare URL; one with a position is pass 1's, which links while it tokenizes.
      link: (url, children) => ({ type: `link`, url, title: null, children }),
      pass: (link) => (link.position ? 1 : 2)
    },
    MAX_DEPTH,
    () => cjkFriendlyEnabled(data)
  );

  const transformer: Transformer<Root> = (tree, file) => {
    // Escapes are resolved before this runs; mask escaped characters so a backslash-escaped delimiter is not matched, as in markdown-it.
    const source = String(file);
    const restoreEscapes = maskTreeEscapes(tree, source);
    const seen = new WeakSet<Parent>();
    // With GFM's bare URLs, the text a span cuts is read for them again, outside links.
    const autolinks = gfmAutolinksEnabled(data);
    const linked = autolinks ? insideLinks(tree) : undefined;
    // A bare URL's link is visited for a run at its edges, which its parent's scan reads.
    visit(
      tree,
      [`text`, `link`],
      (node, _index, parent: Parent | undefined) => {
        if (node.type === `link` && bareLinkText(node) === undefined) return;
        // Spoilers the scan built have already had their content scanned.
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
      }
    );
    restoreEscapes();
    // An image's alt is its description's text, which markdown-it writes without the spans' markers. In a table cell `\|` is the table's way to write a pipe, and so a spoiler's there, not an escape.
    const images = [`image`, `imageReference`] as const;
    const inCells = new WeakSet<object>();
    visit(tree, `tableCell`, (cell) => {
      visit(cell, images, (node) => {
        inCells.add(node);
      });
    });
    visit(tree, images, (node) => {
      const alt = transform.alt(node, source, inCells.has(node));
      if (alt !== undefined) node.alt = alt;
    });
  };

  return transformer;
};
