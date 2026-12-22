// Attribute blocks a lazily continued header hid: a tab or step header right after a body's last paragraph continues it in CommonMark, so a parser that reads attribute blocks before recognition (Sätteri) finds the paragraph's last block mid-paragraph and keeps it as text. Recognition cuts the paragraph before the header; these blocks then end it, and go where the parser would have put them, as markdown-it and remark (whose attrs run after recognition) do.
import type { Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import type { Properties } from "hast";
import { itemColumns } from "./line-containers.js";

/** Paragraphs recognition rebuilt from lines, as it does where a tab or step header lazily continued them. */
export const rebuiltParagraphs = new WeakSet<Paragraph>();

/** The properties an attribute block written after text gives the text's paragraph, as the parser reads them, or `undefined` if it isn't one. */
export type ReadAttributes = (block: string) => Properties | undefined;

type Node = Root | RootContent;
type Parent = Extract<Node, { children: unknown }>;

/** A tab or step item recognition built, whose title nodes it shares with its label. */
interface TitledItem {
  data: {
    attrsRole: string;
    attrsTitle: PhrasingContent[];
    hProperties?: Properties;
  };
}

/** Joins `added` into `properties`: classes accumulate, other attributes replace. */
export const mergeProperties = (
  properties: Properties | undefined,
  added: Properties
): Properties => {
  const merged: Properties = { ...properties };
  for (const [key, value] of Object.entries(added)) {
    const existing = merged[key];
    merged[key] =
      key === "className" && Array.isArray(existing) && Array.isArray(value)
        ? [...existing, ...value]
        : value;
  }
  return merged;
};

// Whether mdast-util-to-hast wraps the list's paragraphs in `<p>`, as it does in a loose list.
const listLoose = (list: Node | undefined): boolean =>
  list?.type !== "list" ||
  Boolean(list.spread) ||
  list.children.some((item) => item.spread ?? item.children.length > 1);

// The class the renderer itself gives the node's element: a task item's, or that of a list holding one.
const generatedClass = (node: Node): string | undefined => {
  if (node.type === "listItem" && typeof node.checked === "boolean") {
    return "task-list-item";
  }
  if (
    node.type === "list" &&
    node.children.some((item) => typeof item.checked === "boolean")
  ) {
    return "contains-task-list";
  }
  return undefined;
};

/**
 * Places the attribute block now ending each paragraph recognition rebuilt (one a header was cut from), as the parser places one: a block on a line of its own goes on the block it's written after, at the level its `>` markers and indentation put it (the paragraph, its list item in a tight list, or the outermost blockquote or list item it's written outside of, a list item giving its list); a block after text goes on the paragraph, or its list item from the item's first paragraph.
 */
export const placeCutAttributes = (
  root: Root,
  sourceLines: readonly string[],
  read: ReadAttributes
): void => {
  const cut: Paragraph[] = [];
  const items: TitledItem[] = [];
  const walk = (node: Node): void => {
    if (node.type === "paragraph" && rebuiltParagraphs.has(node)) {
      cut.push(node);
    }
    const data: unknown = node.data;
    if (
      typeof data === "object" &&
      data !== null &&
      "attrsRole" in data &&
      data.attrsRole === "containerItem" &&
      "attrsTitle" in data &&
      Array.isArray(data.attrsTitle)
    ) {
      // Recognition's own item nodes, which mdast's types don't name.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      items.push(node as unknown as TitledItem);
    }
    if (!("children" in node)) return;
    node.children.forEach(walk);
  };
  walk(root);

  // The parent of every node, listed for the first block found: most documents have none.
  let parents: Map<Node, Parent> | undefined;
  const listParents = (node: Node, into: Map<Node, Parent>): typeof into => {
    if (!("children" in node)) return into;
    for (const child of node.children) {
      into.set(child, node);
      listParents(child, into);
    }
    return into;
  };

  for (const para of cut) {
    const children: PhrasingContent[] = para.children;
    const last = children.at(-1);
    if (last?.type !== "text") continue;
    const value = last.value.trimEnd();
    const lineStart = value.lastIndexOf("\n");
    const line = value.slice(lineStart + 1);
    const open = line.lastIndexOf("{");
    if (open === -1) continue;
    const properties = read(line.slice(open));
    if (!properties) continue;
    const before = line.slice(0, open);
    const ownLine =
      before.trim() === "" &&
      (lineStart !== -1 || children.at(-2)?.type === "break");
    // A block after an element on its line was the element's to take.
    if (before === "" && !ownLine) continue;

    parents ??= listParents(root, new Map());
    const ancestors: Parent[] = [];
    for (let p = parents.get(para); p; p = parents.get(p)) ancestors.unshift(p);
    const parent = ancestors.at(-1);

    let target: Node = para;
    if (ownLine) {
      const end = last.position?.end;
      const written = end ? (sourceLines[end.line - 1] ?? "") : "";
      const prefix = /^[ \t>]*/.exec(written)?.[0] ?? "";
      const markers = prefix.split(">").length - 1;
      const outside = end
        ? ancestors.findIndex((ancestor, index) => {
            const start = ancestor.position?.start;
            if (ancestor.type === "blockquote" && start) {
              const own = (sourceLines[start.line - 1] ?? "").slice(
                0,
                start.column - 1
              );
              return markers < own.split(">").length;
            }
            if (ancestor.type !== "listItem") return false;
            // The column the item's content starts at is its marker's to say: its first child can start further right, as a task item's paragraph does after its `[ ]`. Items opened on the same line, outside this one, come first there. An item without a position is measured by its first child.
            const sameLine = ancestors
              .slice(0, index)
              .filter(
                (outer) =>
                  outer.type === "listItem" &&
                  outer.position?.start.line === start?.line
              ).length;
            const first = ancestor.children[0]?.position?.start;
            const column =
              (start
                ? itemColumns(sourceLines[start.line - 1] ?? "").at(sameLine)
                : undefined) ?? (first ? first.column - 1 : undefined);
            return column !== undefined && prefix.length < column;
          })
        : -1;
      const container = ancestors[outside];
      if (container) {
        target =
          container.type === "listItem"
            ? (ancestors[outside - 1] ?? container)
            : container;
      } else if (parent?.type === "listItem" && !listLoose(ancestors.at(-2))) {
        target = parent;
      }
    } else if (parent?.type === "listItem" && parent.children[0] === para) {
      target = parent;
    }

    // Intersected with the node's own data type, as in lazy.ts, so it type-checks whether or not mdast-util-to-hast's augmentation (which adds `hProperties`) is loaded.
    const data:
      | (NonNullable<typeof target.data> & {
          hProperties?: Properties | undefined;
        })
      | undefined = target.data;
    const merged = mergeProperties(data?.hProperties, properties);
    // The renderer gives a task item and its list a class of their own, which a `className` set here replaces: written last, as the parser orders it after a block's classes, it stays.
    const generated = generatedClass(target);
    if (generated && Array.isArray(merged.className)) {
      merged.className = [
        ...merged.className.filter((name) => name !== generated),
        generated
      ];
    }
    target.data = { ...data, hProperties: merged };
    const kept = ownLine
      ? value.slice(0, Math.max(lineStart, 0))
      : value.slice(0, lineStart + 1) + before;
    if (kept.trimEnd() === "") children.pop();
    else last.value = kept.trimEnd();
  }

  // A header in the middle of its paragraph kept its block as text, which now
  // ends its title: it goes on the item, as mdit-attrs and remd-attrs put a
  // title's block. (A header that ended its paragraph brought the attributes
  // the parser read off it.)
  for (const item of items) {
    const title = item.data.attrsTitle;
    const last = title.at(-1);
    if (last?.type !== "text") continue;
    const value = last.value.trimEnd();
    const open = value.lastIndexOf("{");
    if (open === -1) continue;
    const properties = read(value.slice(open));
    if (!properties) continue;
    item.data.hProperties = mergeProperties(item.data.hProperties, properties);
    last.value = value.slice(0, open).trimEnd();
    if (last.value === "" && title.length > 1) title.pop();
  }
};
