import type { Token } from "@mirrordown/core/markdown-it";
import type { DelimiterConfig } from "../types.js";
import {
  addAttrs,
  containersKept,
  definitionColumn,
  getDelimiterChecker,
  itemColumns
} from "../helper/index.js";
import type { LineContainer } from "../helper/index.js";
import type { AttrRule } from "./types.js";

/** A container the line holding an attribute block can be written in. */
interface Container {
  open: Token;
  /** The token the block goes on when the line is written outside the container. */
  target: Token;
  line: LineContainer;
}

export const createSoftbreakRules = (options: DelimiterConfig): AttrRule[] => {
  const check = getDelimiterChecker(options.left, options.right);
  const onlyBlock = (content: string): boolean =>
    check(content.trim(), "only") !== null;

  // A block on a line of its own, ending a paragraph or setext heading after a
  // soft or hard break, goes on the block that ends right before it at the
  // level the line is written, as kramdown places a block IAL: the paragraph
  // (its list item, in a tight list), or, for a line lazily written outside
  // some of the blockquotes and list items around it, the outermost of those it
  // leaves (a list item's list). markdown-it-attrs can't tell those levels
  // apart, as the token stream drops the line's indentation; the source keeps it.
  const place = (
    ...[tokens, index, _position, _range, doc, leavingOnly = false]: [
      ...Parameters<AttrRule["transform"]>,
      /** Place the block only when its line leaves a container around it. */
      leavingOnly?: boolean
    ]
  ): ReturnType<AttrRule["transform"]> => {
    const inline = tokens[index];
    const children = inline.children!;
    const content = children.at(-1)!.content.trim();
    const range = check(content, "only")!;

    // The blocks around the inline, innermost first, up to the first that
    // holds its own source (a panel tokenized from its body), which token
    // maps inside it index instead.
    const ancestors: Token[] = [];
    let source = doc.src;
    for (let token = doc.parent(inline); token; token = doc.parent(token)) {
      const meta: unknown = token.meta;
      const own =
        typeof meta === "object" && meta !== null && "attrsSource" in meta
          ? meta.attrsSource
          : undefined;
      if (typeof own === "string") {
        source = own;
        break;
      }
      ancestors.push(token);
    }
    const block = ancestors.at(0);
    if (!block) return;

    const lines = doc.lines(source);
    const containers: Container[] = [];
    let quotes = 0;
    for (let i = ancestors.length - 1; i >= 1; i--) {
      const open = ancestors[i];
      // A container another plugin made from a blockquote (an alert) says so with `meta.attrsQuote`: its lines still carry the `>`.
      const meta: unknown = open.meta;
      if (
        open.type === "blockquote_open" ||
        (typeof meta === "object" &&
          meta !== null &&
          "attrsQuote" in meta &&
          meta.attrsQuote === true)
      ) {
        containers.push({
          open,
          target: open,
          line: { kind: "quote", markers: ++quotes }
        });
      } else if (open.type === "list_item_open" && open.map) {
        // Items opened on the same line as this one, outside it, come first there.
        const before = containers.filter(
          (c) =>
            c.open.type === "list_item_open" && c.open.map?.[0] === open.map![0]
        ).length;
        const column = itemColumns(lines[open.map[0]] ?? "").at(before);
        if (column === undefined) return;
        containers.push({
          open,
          target: ancestors.at(i + 1) ?? open,
          line: { kind: "item", column }
        });
      } else if (open.type === "dd_open" && open.map) {
        // A definition holds the lines indented to its content, as a list item does; a line short of it leaves the definition, and its block is the list's.
        const column = definitionColumn(lines[open.map[0]] ?? "");
        if (column === undefined) return;
        containers.push({
          open,
          target: ancestors.at(i + 1) ?? open,
          line: { kind: "item", column }
        });
      }
    }

    const line = inline.map ? (lines[inline.map[1] - 1] ?? "") : "";
    const kept = inline.map
      ? containersKept(
          line,
          containers.map((c) => c.line)
        )
      : containers.length;

    if (leavingOnly && kept === containers.length) return false;
    let target = block;
    if (kept < containers.length) target = containers[kept].target;
    // A tight list hides its paragraphs, so the item shows the attributes; a tight definition, the same.
    else if (
      block.hidden &&
      (ancestors[1]?.type === "list_item_open" ||
        ancestors[1]?.type === "dd_open")
    ) {
      target = ancestors[1];
    }
    addAttrs(target, content, range, options.allowed);

    // Remove the attr text, and a soft break before it; keep a hard break,
    // as markdown-it-attrs does.
    const isSoft = children.at(-2)?.type === "softbreak";
    children.splice(children.length - (isSoft ? 2 : 1), isSoft ? 2 : 1);
    // A paragraph that was only the block, which went elsewhere, is gone with it.
    if (
      children.length === 0 &&
      target !== block &&
      tokens[index - 1]?.type === "paragraph_open"
    ) {
      doc.remove(index - 1, 3);
    }
    return undefined;
  };

  return [
    {
      name: "softbreak attributes",
      tests: [
        {
          shift: 0,
          type: "inline",
          children: [
            {
              index: -2,
              type: (type: string) =>
                type === "softbreak" || type === "hardbreak"
            },
            { index: -1, type: "text", content: onlyBlock }
          ]
        }
      ],
      transform: place
    },
    // Content another plugin split off after a line break it took (an alert's body, after its title line) starts a line of its own: a block that is all of it is on a line of its own too.
    {
      name: "line start attributes",
      tests: [
        {
          shift: 0,
          type: "inline",
          meta: (meta) => meta?.attrsLineStart === true,
          children: [
            { index: 0, type: "text", content: onlyBlock },
            { index: -1, type: "text", content: onlyBlock }
          ]
        }
      ],
      transform: (tokens, index, position, range, doc) =>
        tokens[index].children?.length === 1
          ? place(tokens, index, position, range, doc)
          : false
    },
    // A paragraph right after a container that took the place of the paragraph it continued (a group's header, its line the header's next) is on a line of its own too: written outside blocks around it, the block is the outermost of those it leaves. Written inside all of them, it is the container's, which the list rules give it.
    {
      name: "after container attributes",
      tests: [
        {
          shift: 0,
          type: "inline",
          children: [{ index: 0, type: "text", content: onlyBlock }]
        },
        { shift: -1, type: "paragraph_open" },
        {
          shift: -2,
          type: (type: string) => type.endsWith("_close"),
          meta: (meta) => meta?.attrsRole === "container"
        }
      ],
      transform: (tokens, index, position, range, doc) =>
        tokens[index].children?.length === 1
          ? place(tokens, index, position, range, doc, true)
          : false
    }
  ];
};
