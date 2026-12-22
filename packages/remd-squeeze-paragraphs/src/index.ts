import { isEmptyParagraph, visit } from "@mirrordown/core";
import type { Element, Root } from "hast";
import type { Plugin } from "unified";

/** rehype plugin that removes empty (whitespace-only) paragraphs. The rule is shared with the Sätteri plugin through `@mirrordown/core`. */
export const rehypeSqueezeParagraphs: Plugin<[], Root> = () => (tree) => {
  visit(tree, "element", (node: Element, index, parent?: Root | Element) => {
    if (!parent || typeof index !== "number" || !isEmptyParagraph(node)) return;
    parent.children.splice(index, 1);
    return index;
  });
};
