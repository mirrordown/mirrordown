// Attribute blocks written in a paragraph of their own after a blank line, following a container a plugin builds (an alert, steps, tabs, a definition list). The attrs plugins of markdown-it and remark put such a block on the block before it once that block exists. Sätteri reads the block while it parses, when the container is still a quote or a paragraph, and leaves an empty paragraph that carries the attributes: the plugin that builds the container takes them from there.
import type { Properties } from "hast";
import { mergeProperties } from "./cut-attributes.js";

/** A block node, as far as telling an attribute paragraph needs it. */
interface BlockLike {
  type: string;
  data?: unknown;
  children?: readonly unknown[];
}

// The attributes of a paragraph that is nothing but them: empty, and carrying at least one. An empty paragraph without attributes is the author's, and stays.
const attributesOf = (node: BlockLike | undefined): Properties | undefined => {
  if (node?.type !== `paragraph` || (node.children?.length ?? 0) > 0) {
    return undefined;
  }
  const { data } = node;
  const properties =
    typeof data === `object` && data !== null && `hProperties` in data
      ? data.hProperties
      : undefined;
  return typeof properties === `object` &&
    properties !== null &&
    Object.keys(properties).length > 0
    ? // What the parser wrote there: hast properties.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      (properties as Properties)
    : undefined;
};

/**
 * Takes the attributes off the empty attribute paragraphs that directly follow `siblings[index]`, a container, and removes those paragraphs with `remove`. Several are joined in order, as the attrs plugins join them: classes accumulate, other attributes replace. Returns `undefined` when none follows.
 */
export const takeAttributeParagraphs = <N extends BlockLike>(
  siblings: readonly N[],
  index: number,
  remove: (node: N) => void
): Properties | undefined => {
  let properties: Properties | undefined;
  const taken: N[] = [];
  for (let next = index + 1; next < siblings.length; next++) {
    const node = siblings[next];
    const own = attributesOf(node);
    if (!node || !own) break;
    properties = mergeProperties(properties, own);
    taken.push(node);
  }
  for (const node of taken) remove(node);
  return properties;
};

/** A node of a tree that can be changed in place, such as the copy `editableTree` makes. */
interface MutableNode {
  type: string;
  data?: unknown;
  children?: MutableNode[];
}

/**
 * Gives every node of type `type` in `root`, a tree that can be changed in place, the attribute paragraphs that directly follow it (see {@link takeAttributeParagraphs}): their attributes join the node's `data.hProperties`, and the paragraphs go.
 */
export const placeAttributeParagraphs = (
  root: MutableNode,
  type: string
): void => {
  const children = root.children;
  if (!children) return;
  for (const [index, child] of children.entries()) {
    if (child.type === type) {
      const properties = takeAttributeParagraphs(children, index, (node) => {
        children.splice(children.indexOf(node), 1);
      });
      if (properties) {
        const data =
          typeof child.data === `object` && child.data !== null
            ? child.data
            : {};
        const own =
          `hProperties` in data
            ? // Written by the plugin that built the node: hast properties.
              // oxlint-disable-next-line typescript/no-unsafe-type-assertion
              (data.hProperties as Properties | undefined)
            : undefined;
        child.data = {
          ...data,
          hProperties: mergeProperties(own, properties)
        };
      }
    }
    placeAttributeParagraphs(child, type);
  }
};
