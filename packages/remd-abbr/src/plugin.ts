// Custom abbr node type isn't in the mdast union; cast bridges parent.type check.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import { visit, CONTINUE, SKIP } from "unist-util-visit";
import type { VisitorResult } from "unist-util-visit";
import type { Plugin, Transformer } from "unified";
import type { Parent } from "unist";
import type { Paragraph, Root, Text, PhrasingContent } from "mdast";
import {
  carryEscapes,
  createAbbreviationScan,
  cutDefinitionLines,
  parseAbbreviations,
  textEscapes
} from "@mirrordown/core";

const transformer: Transformer<Root> = (tree, file) => {
  const abbreviations = new Map<string, string>();
  const source = String(file);

  const define = (definitions: Array<[string, string]>): void => {
    // The first definition of a term wins.
    for (const [term, title] of definitions) {
      if (!abbreviations.has(term)) abbreviations.set(term, title);
    }
  };

  // The items of tight lists: a list is loose when it or any of its items is spread.
  const tightItems = new Set<Parent>();
  visit(tree, "list", (list) => {
    if (list.spread || list.children.some((item) => item.spread)) return;
    for (const item of list.children) tightItems.add(item);
  });

  visit(tree, "paragraph", (node, index, parent): VisitorResult => {
    /* v8 ignore next */
    if (!parent || typeof index === "undefined") return;
    // A paragraph another plugin built (an alert's body) may have no position of its own, where its nodes have theirs.
    const start =
      node.position?.start ??
      node.children.find((child) => child.position)?.position?.start;
    const end =
      node.position?.end ??
      node.children.findLast((child) => child.position)?.position?.end;
    if (
      start?.offset === undefined ||
      end?.offset === undefined ||
      end.offset > source.length
    ) {
      // A tree transformed without its file has no source: there a paragraph of definition lines only is read from its text.
      const [only] = node.children;
      const definitions = parseAbbreviations(
        node.children.length === 1 && only.type === "text"
          ? only.value
          : undefined
      );
      if (!definitions) return;
      define(definitions);
      parent.children.splice(index, 1);
      return [SKIP, index];
    }
    // Which characters of a text node were escaped, read once for all the pieces cut from it.
    const escaped = new Map<object, Set<number>>();
    const escapesOf = (text: PhrasingContent): Set<number> => {
      let found = escaped.get(text);
      if (!found) {
        found = textEscapes(text, source);
        escaped.set(text, found);
      }
      return found;
    };
    // A definition is read from its source line, as markdown-it reads it, so inline syntax in a title does not make the line text, and a line of a paragraph can be one: it is cut out, and the lines around it stay as paragraphs of their own.
    const cut = cutDefinitionLines(
      node.children,
      source,
      start,
      end,
      (piece): Text => {
        const text: Text = {
          type: "text",
          value: piece.value,
          ...(piece.position ? { position: piece.position } : {})
        };
        carryEscapes(text, escapesOf(piece.node), piece.from);
        return text;
      }
    );
    if (!cut) return;
    define(cut.definitions);
    // In a tight list item or definition, markdown-it and Sätteri write the paragraphs around a definition line one straight after the other, where remark would put a line ending between them: one paragraph holding both renders as they do.
    const tight =
      tightItems.has(parent) ||
      ((parent.type as string) === "defListDescription" &&
        "spread" in parent &&
        parent.spread === false);
    const parts =
      tight && cut.parts.length > 0 ? [cut.parts.flat()] : cut.parts;
    // What an attribute block gave the paragraph goes with the part that ends it, where the block was written.
    const paragraphs = parts.map((children, at): Paragraph => {
      const from = children.find((child) => child.position)?.position?.start;
      const to = children.findLast((child) => child.position)?.position?.end;
      return {
        type: "paragraph",
        ...(at === parts.length - 1 && cut.keepsEnd && node.data
          ? { data: node.data }
          : {}),
        children,
        ...(from && to ? { position: { start: from, end: to } } : {})
      };
    });
    parent.children.splice(index, 1, ...paragraphs);
    return [SKIP, index + paragraphs.length];
  });

  if (abbreviations.size === 0) return;
  const scan = createAbbreviationScan(abbreviations);

  visit(tree, "text", (node: Text, index, parent): VisitorResult => {
    /* v8 ignore next */
    if (!parent || typeof index === "undefined") return;
    if ((parent as unknown as { type: string }).type === "abbr") return;
    const parts = scan(node.value);
    if (!parts) return;
    // The pieces have no source position, so each keeps a record of which of its characters were escaped: a span plugin that runs later still tells `\==` from `==`.
    const escaped = textEscapes(node, source);
    let offset = 0;
    const children = parts.map((part): PhrasingContent => {
      const text: Text = {
        type: "text",
        value: "text" in part ? part.text : part.term
      };
      carryEscapes(text, escaped, offset);
      offset += text.value.length;
      return "text" in part
        ? text
        : ({
            type: "abbr",
            children: [text],
            data: { hName: "abbr", hProperties: { title: part.title } }
          } as unknown as PhrasingContent);
    });
    (parent as Parent).children.splice(index, 1, ...children);
    return [CONTINUE, index + children.length];
  });
};

/** remark plugin for abbreviations (`*[term]: definition`), rendering `<abbr>` elements. The definition and term rules are shared with the Sätteri plugin through `@mirrordown/core`. */
export const remarkAbbr: Plugin<[], Root> = () => transformer;
