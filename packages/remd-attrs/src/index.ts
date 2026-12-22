// Visitor callbacks receive generic Node — narrowing casts after a type
// discriminator are unavoidable. Defensive optional chains on array[i]
// accesses are also kept (noUncheckedIndexedAccess is off project-wide).
/* oxlint-disable typescript/no-unsafe-type-assertion */
/* oxlint-disable typescript/no-unnecessary-condition */
import type { Plugin, Transformer } from "unified";
import type {
  Root,
  Heading,
  Paragraph,
  List,
  ListItem,
  Code,
  TableCell
} from "mdast";
import type { Properties } from "hast";
import type { Node, Parent } from "unist";
import {
  SKIP,
  containersKept,
  definitionColumn,
  escapedIndices,
  itemColumns,
  someNode,
  textEscapes,
  visit,
  type LineContainer
} from "@mirrordown/core";
import { applyAttrs } from "./applyAttrs.js";
import { readAttrs } from "./getAttrs.js";
import { getDelimiterChecker } from "./getDelimiterChecker.js";
import type { AttrsOptions, DelimiterRange } from "./types.js";

export type {
  AttrsOptions,
  AttrRuleName,
  DelimiterConfig,
  Attr,
  DelimiterRange
} from "./types.js";

type AttrNode = Node & { data?: { hProperties?: Properties } };

/** Whether mdast-util-to-hast wraps a list's items' paragraphs in `<p>`, as it does for a loose list. */
const listLoose = (list: List | undefined): boolean =>
  !list ||
  Boolean(list.spread) ||
  list.children.some((item) => item.spread ?? item.children.length > 1);
// A definition (remark-definition-list's) that renders its paragraphs without `<p>`, as a tight list item does: the definition shows their attributes.
const tightDefinition = (node: Node | undefined): boolean =>
  node?.type === "defListDescription" && !(node as { spread?: boolean }).spread;

// A block a plugin built in place of others (steps, tabs, an alert): one after it is its own (see the list rule).
const isContainer = (node: Node | undefined): boolean =>
  (node as { data?: { attrsRole?: string } } | undefined)?.data?.attrsRole ===
  "container";

// Whether anything the rules read for a block holds `opening`, the first character of the opening delimiter: a text, a code block's info string, or the title a container item keeps in its data. Without it no rule finds one, and none needs to walk the tree.
const mayHoldBlocks = (tree: Root, opening: string): boolean =>
  someNode<Node>(tree, (node) => {
    const { value, lang, meta, data } = node as Partial<Code> & {
      data?: { attrsTitle?: unknown };
    };
    return node.type === "text"
      ? Boolean(value?.includes(opening))
      : node.type === "code"
        ? Boolean(lang?.includes(opening)) || Boolean(meta?.includes(opening))
        : data?.attrsTitle !== undefined;
  });

type RuleSet = Set<string>;

// A code fence's opening line from its marker on, capturing the info string as written.
const FENCE_OPENING = /(?:`{3,}|~{3,})[ \t]*(?<info>[^\r\n]*)/y;
// Stands in for a delimiter character that was escaped or written as a reference, which no block opens or closes with.
const LITERAL = String.fromCharCode(0xff_ff);

const ALL_RULES = new Set([
  "fence",
  "inline",
  "table",
  "list",
  "heading",
  "hr",
  "softbreak",
  "block"
]);

const resolveRules = (rule: AttrsOptions["rule"]): RuleSet => {
  if (rule === false || (Array.isArray(rule) && rule.length === 0)) {
    return new Set();
  }
  if (rule === "all" || rule === true || rule === undefined) return ALL_RULES;
  // A name that is no rule used to be dropped, so a typo read no block at all without a word.
  const names: readonly string[] = Array.isArray(rule) ? rule : [rule];
  const unknown = names.find((name) => !ALL_RULES.has(name));
  if (unknown !== undefined) {
    throw new TypeError(
      `attrs: unknown rule "${unknown}". Use one of: ${[...ALL_RULES].join(", ")}.`
    );
  }
  return new Set(names);
};

/** Reads a block closing `content`, the text of `node` or its last line, unless the source escapes it. */
type BlockReader = (
  node: Node,
  content: string,
  pos: "end" | "only"
) => DelimiterRange | null;

// Shared walk for list/table/hr and custom containers: apply attrs from a standalone paragraph to the preceding sibling `takes` accepts, then remove the paragraph.
const placeSiblingBlocks = (
  tree: Root,
  takes: (prev: Node) => boolean,
  blockAt: BlockReader,
  allowed: Array<string | RegExp>,
  /** The node the block goes on instead of `prev`, or `undefined` when `prev` takes it as usual. */
  redirect?: (prev: Node, para: Paragraph) => Node | undefined
): void => {
  // Each removed paragraph, with the sibling it gave its block to. The paragraphs leave their parents together after the walk, since removing each on the spot moved every later sibling once per block; until then, a paragraph right after a removed one looks past it to that sibling, as it would have found it.
  const removed = new Map<Node, Node>();
  const parents = new Set<Parent>();
  visit(
    tree,
    (node: Node, index: number | undefined, parent: Parent | undefined) => {
      if (!parent || typeof index === "undefined") return;
      if (node.type !== "paragraph") return;
      const para = node as Paragraph;
      if (para.children.length !== 1 || para.children[0].type !== "text") {
        return;
      }
      const content = para.children[0].value.trim();
      const range = blockAt(para.children[0], content, "only");
      if (!range) return;
      const before = parent.children[index - 1];
      const prev = before && (removed.get(before) ?? before);
      if (!prev) return;
      const target = redirect?.(prev, para);
      if (!target && !takes(prev)) return;
      applyAttrs(target ?? prev, content, range, allowed);
      removed.set(node, prev);
      parents.add(parent);
      return SKIP;
    }
  );
  for (const parent of parents) {
    let kept = 0;
    for (const child of parent.children) {
      if (!removed.has(child)) parent.children[kept++] = child;
    }
    parent.children.length = kept;
  }
};

/** remark plugin for attribute lists (`{.class #id key=value}`) on elements. */
export const remarkAttrs: Plugin<[AttrsOptions?], Root> = (options = {}) => {
  const { left = "{", right = "}", allowed = [], rule } = options;
  const rules = resolveRules(rule);
  const check = getDelimiterChecker(left, right);

  // A delimiter may start with the space between a code block's language and its meta, which neither holds.
  const opening = left.trimStart().charAt(0);

  const transformer: Transformer<Root> = (tree, file) => {
    if (!mayHoldBlocks(tree, opening)) return;
    // remark resolves `\{` and `&#123;` before any plugin runs, so a text node's value can't tell an escaped delimiter from a real one. markdown-it and Sätteri keep a block as text when a delimiter, or anything inside it, is escaped or written as a character reference; here the source the node was read from tells the same: the block must be written there as it reads. A node with no position is one another plugin built: a span plugin records which characters of the text it rebuilt were escaped (`data.escaped`, read by `textEscapes`), and a block holding one of them stays text. Without a record the node is taken at its word.
    const source = String(file.value);
    const written = (
      node: Node,
      block: string,
      at: "start" | "end",
      skip = 0
    ): boolean => {
      const to = node.position?.end.offset;
      // Text that recognition cut from a paragraph at a line start (the line after a steps or tabs header) knows where it ends but not its start's offset. A block at its end is on its last line, which the source holds from the line's start.
      const from =
        node.position?.start.offset ??
        (at === "end" && to !== undefined
          ? Math.max(
              source.lastIndexOf("\n", to - 1),
              source.lastIndexOf("\r", to - 1)
            ) + 1
          : undefined);
      if (from === undefined || to === undefined) {
        const value = (node as { value?: unknown }).value;
        if (typeof value !== "string") return true;
        const begin =
          at === "start" ? skip : value.trimEnd().length - block.length;
        for (const index of textEscapes(node, source)) {
          if (index >= begin && index < begin + block.length) return false;
        }
        return true;
      }
      const raw = source.slice(from, to);
      // Nothing is escaped without a backslash, nor referenced without an ampersand.
      if (!raw.includes("\\") && !raw.includes("&")) return true;
      if (at === "start") return raw.startsWith(block, skip);
      const text = raw.trimEnd();
      if (!text.endsWith(block)) return false;
      // `\{` is a literal brace, `\\{` a literal backslash before a real one.
      let slashes = 0;
      let before = text.length - block.length - 1;
      while (before >= 0 && text[before] === "\\") {
        slashes++;
        before--;
      }
      return slashes % 2 === 0;
    };
    const blockAt: BlockReader = (node, content, pos) => {
      const range = check(content, pos);
      if (!range) return null;
      return written(node, content.slice(range[0] - left.length), "end")
        ? range
        : null;
    };

    // â”€â”€ fence: code block with attrs in lang string â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (rules.has("fence")) {
      visit(tree, "code", (node: Code) => {
        // remark splits the info string at its first space into `lang` and
        // `meta`, wherever that space is: a block is all of `meta` after a
        // language (```js {.x}), but opens in `lang` without one (``` {.a .b})
        // or right after one (```js{.a .b}). Read it from the two rejoined,
        // with the spaces the source has between them: they can be inside a
        // quoted value (``` {title="a   b"}).
        if (!node.lang) return;
        const start = node.position?.start.offset;
        FENCE_OPENING.lastIndex = start ?? 0;
        const infoString =
          start === undefined ? null : FENCE_OPENING.exec(source)?.groups?.info;
        const gap =
          (infoString && /^\S+(?<gap>[ \t]+)/.exec(infoString)?.groups?.gap) ??
          " ";
        const value = node.meta ? node.lang + gap + node.meta : node.lang;
        // remark has resolved the info string's escapes and references. A delimiter written as one isn't a delimiter, as in a paragraph, though inside a quoted value it is an ordinary brace: the source tells which characters were, and those stand aside while the block is looked for.
        const literal = infoString
          ? escapedIndices(
              value,
              source,
              FENCE_OPENING.lastIndex - infoString.length,
              FENCE_OPENING.lastIndex
            )
          : new Set<number>();
        const masked = value
          .split("")
          .map((char, at) =>
            literal.has(at) && (left + right).includes(char) ? LITERAL : char
          )
          .join("");
        const range = check(masked, "end") ?? check(masked, "only");
        if (!range) return;
        const block = readAttrs(value, range[0], range[1], left, right);
        if (block?.end !== range[1]) return;
        applyAttrs(node, value, range, allowed);
        const rest = value.slice(0, range[0] - left.length).trimEnd();
        const space = rest.search(/\s/);
        node.lang = (space === -1 ? rest : rest.slice(0, space)) || null;
        node.meta = space === -1 ? null : rest.slice(space).trim() || null;
        // mdast-util-to-hast puts the language class in `className` before
        // applying hProperties; merge the attr classes into it (attr classes
        // first, as markdown-it renders them) instead of adding a second key.
        const props = (node as AttrNode).data?.hProperties;
        if (node.lang && typeof props?.class === "string") {
          props.className = [
            ...props.class.split(" "),
            `language-${node.lang}`
          ];
          delete props.class;
        }
      });
    }

    // â”€â”€ inline: attrs after inline elements (em, strong, etc.) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Runs before the block rules, as in markdown-it-attrs, so `**b**{.x}`
    // ending a heading or list item goes on the `strong`.
    if (rules.has("inline")) {
      // Any node holding inline content: paragraphs, headings, table cells
      // and the inline elements themselves, for nested ones.
      visit(tree, (node: Node) => {
        if (!("children" in node)) return;
        const children = (node as Paragraph).children;
        // The texts the blocks empty, dropped together after the walk back, which never returns to one: dropping each as it empties cost the length of the paragraph per block.
        const emptied = new Set<Node>();
        for (let i = children.length - 1; i >= 1; i--) {
          const child = children[i];
          const prev = children[i - 1];
          if (child?.type !== "text") continue;
          if (!prev) continue;

          // Blocks that open the text right after an element go on it, and
          // the text after them stays, as in markdown-it-attrs.
          let content = child.value;
          let range = check(content, "start");
          if (!range) continue;

          // Raw HTML and a footnote reference can't carry attributes (a block
          // given to them would be lost, or land on a generated `<sup>`), so
          // theirs is left for the end-of-block rule, as in mdit-attrs.
          const prevType = prev.type;
          if (
            prevType === "text" ||
            prevType === "break" ||
            prevType === "html" ||
            prevType === "footnoteReference"
          ) {
            continue;
          }

          // How much of the node's source the blocks read so far take up.
          let taken = 0;
          while (range) {
            const length = range[1] + right.length;
            if (!written(child, content.slice(0, length), "start", taken)) {
              break;
            }
            applyAttrs(prev, content, range, allowed);
            taken += length;
            content = content.slice(length);
            range = check(content, "start");
          }
          if (taken === 0) continue;
          if (content) child.value = content;
          else emptied.add(child);
        }
        if (emptied.size === 0) return;
        let kept = 0;
        for (const child of children) {
          if (!emptied.has(child)) children[kept++] = child;
        }
        children.length = kept;
      });
    }

    // softbreak: a block on a line of its own, ending a paragraph or setext
    // heading after a soft or hard break, goes on the block that ends right
    // before it at the level the line is written, as kramdown places a block
    // IAL: the paragraph (its list item, in a tight list), or, for a line lazily
    // written outside some of the blockquotes and list items around it, the
    // outermost of those it leaves (a list item's list). Runs before the list
    // rule, so the item then reads a block ending its first line.
    if (rules.has("softbreak")) {
      // The source lines and the parent map serve only a block found on a line of its own, so
      // they are built on the first one: most documents have none, and building them cost a
      // split of the whole source plus a full extra walk per document.
      let lines: string[] | undefined;
      let parents: Map<Node, Parent> | undefined;
      const parentsOf = (): Map<Node, Parent> => {
        if (parents) return parents;
        const map = new Map<Node, Parent>();
        visit(tree, (node: Node, _index, parent: Parent | undefined) => {
          if (parent) map.set(node, parent);
        });
        parents = map;
        return map;
      };
      // Whether a list is loose depends on every item in it, and a list whose items each end in a block on a line of its own would read them all once per block. Nothing this rule changes makes a list loose or tight.
      const loose = new Map<List, boolean>();
      const looseList = (list: List): boolean => {
        let value = loose.get(list);
        if (value === undefined) {
          value = listLoose(list);
          loose.set(list, value);
        }
        return value;
      };
      // Paragraphs a block was all of, once it went elsewhere: they leave their parents after the walk.
      const emptied: Array<{ node: Node; parent: Parent }> = [];
      visit(tree, (node: Node, index, up?: Parent) => {
        if (node.type !== "paragraph" && node.type !== "heading") return;
        const children = (node as Paragraph).children;
        const last = children.at(-1);
        if (last?.type !== "text") return;
        const hard = children.at(-2)?.type === "break";
        const lineStart = last.value.trimEnd().lastIndexOf("\n");
        // Content another plugin split off after a line break it took (an alert's body, after its title line) starts a line of its own.
        const data: unknown = node.data;
        const lineOpens =
          children.length === 1 &&
          typeof data === "object" &&
          data !== null &&
          "attrsLineStart" in data &&
          data.attrsLineStart === true;
        // A paragraph right after a container that took the place of the paragraph it continued (a group's header, its line the header's next) is on a line of its own too: written outside blocks around it, the block is the outermost of those it leaves. Written inside all of them, it is the container's, which the list rule gives it.
        const afterContainer =
          children.length === 1 &&
          index !== undefined &&
          isContainer(up?.children[index - 1]);
        if (!hard && lineStart === -1 && !lineOpens && !afterContainer) return;
        const content = last.value.slice(lineStart + 1).trim();
        const range = blockAt(last, content, "only");
        if (!range) return;
        const parentMap = parentsOf();
        lines ??= String(file.value).split(/\r?\n/);

        // The blockquotes and list items around the block, outermost first.
        const ancestors: Parent[] = [];
        for (let p = parentMap.get(node); p; p = parentMap.get(p)) {
          ancestors.unshift(p);
        }
        const containers: Array<{
          target: Node;
          line: LineContainer;
          /** The line a list item opens on. */
          opens?: number;
        }> = [];
        for (const [i, ancestor] of ancestors.entries()) {
          const start = ancestor.position?.start;
          if (ancestor.type === "blockquote" && start) {
            // Its own `>` and those before it on its first line, for the
            // blockquotes (or panels made from them) it's nested in.
            const before = (lines[start.line - 1] ?? "").slice(
              0,
              start.column - 1
            );
            containers.push({
              target: ancestor,
              line: { kind: "quote", markers: before.split(">").length }
            });
          } else if (ancestor.type === "listItem") {
            if (!start) return;
            // The column the item's content starts at, read from its marker's
            // line as mdit-attrs does. The item's first child doesn't always
            // start there: a task item's paragraph starts after `[x] `. Items
            // opened on the same line, outside this one, come first there.
            const before = containers.filter(
              (c) => c.opens === start.line
            ).length;
            const column = itemColumns(lines[start.line - 1] ?? "").at(before);
            if (column === undefined) return;
            containers.push({
              target: ancestors[i - 1] ?? ancestor,
              line: { kind: "item", column },
              opens: start.line
            });
          } else if (ancestor.type === "defListDescription") {
            if (!start) return;
            // A definition holds the lines indented to its content, as a list item does; a line short of it leaves the definition, and its block is the list's.
            const column = definitionColumn(lines[start.line - 1] ?? "");
            if (column === undefined) return;
            containers.push({
              target: ancestors[i - 1] ?? ancestor,
              line: { kind: "item", column }
            });
          }
        }

        // The block ends the paragraph, so a text node another plugin rebuilt without a position (an alert's body, the text after a span) is written on the paragraph's last line.
        const end = last.position?.end ?? node.position?.end;
        const kept = end
          ? containersKept(
              lines[end.line - 1] ?? "",
              containers.map((c) => c.line)
            )
          : containers.length;
        const parent = parentMap.get(node);
        let target = node;
        if (kept < containers.length) target = containers[kept].target;
        else if (afterContainer && !lineOpens && !hard && lineStart === -1) {
          return;
        }
        // A tight list hides its paragraphs, so the item shows the attributes; a tight definition, the same.
        else if (
          parent &&
          ((parent.type === "listItem" &&
            !looseList(parentMap.get(parent) as List)) ||
            tightDefinition(parent))
        ) {
          target = parent;
        }
        applyAttrs(target, content, range, allowed);

        // Keep a hard break, as markdown-it-attrs does; drop only the attrs.
        if (lineStart === -1) children.pop();
        else last.value = last.value.slice(0, lineStart).trimEnd();
        // A paragraph that was only the block, which went elsewhere, goes with it.
        if (children.length === 0 && target !== node && parent) {
          emptied.push({ node, parent });
        }
      });
      for (const { node, parent } of emptied) {
        parent.children.splice(parent.children.indexOf(node), 1);
      }
    }

    // â”€â”€ heading: attrs at end of heading â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    if (rules.has("heading")) {
      visit(tree, "heading", (node: Heading) => {
        const last = node.children.at(-1);
        if (last?.type !== "text") return;
        const content = last.value.trimEnd();
        const range = blockAt(last, content, "end");
        if (!range) return;
        applyAttrs(node, content, range, allowed);
        const attrStart = content.lastIndexOf(left, range[0] - 1);
        last.value = content.slice(0, attrStart).trimEnd();
        if (last.value === "" && node.children.length > 1) node.children.pop();
      });
    }

    // list: attrs closing a list item's first paragraph. Runs before `block`,
    // which would otherwise give them to a paragraph that a tight list hides.
    if (rules.has("list")) {
      visit(tree, "listItem", (node: ListItem) => {
        const para = node.children[0];
        if (para?.type !== "paragraph") return;
        const last = para.children.at(-1);
        if (last?.type !== "text") return;

        const content = last.value.trimEnd();
        const range = blockAt(last, content, "end");
        if (!range) return;
        applyAttrs(node, content, range, allowed);
        const attrStart = content.lastIndexOf(left, range[0] - 1);
        last.value = content.slice(0, attrStart).trimEnd();
        if (last.value === "" && para.children.length > 1) para.children.pop();
      });
    }

    // table: attrs at the end of a cell apply to that cell (`td` or `th`).
    if (rules.has("table")) {
      visit(tree, "tableCell", (node: TableCell) => {
        const last = node.children.at(-1);
        if (last?.type !== "text") return;
        const content = last.value.trimEnd();
        const range = blockAt(last, content, "end");
        if (!range) return;
        applyAttrs(node, content, range, allowed);
        const attrStart = content.lastIndexOf(left, range[0] - 1);
        last.value = content.slice(0, attrStart).trimEnd();
        if (last.value === "" && node.children.length > 1) node.children.pop();
      });
    }

    // â”€â”€ list: attrs at end of list item / standalone paragraph after list â”€
    if (rules.has("list")) {
      placeSiblingBlocks(
        tree,
        (prev) => prev.type === "list",
        blockAt,
        allowed
      );

      // â”€â”€ custom containerItem nodes (data.attrsRole === "containerItem") â”€â”€
      // Third-party plugins opt in by setting data.attrsRole = "containerItem" and
      // exposing their title content in data.attrsTitle: PhrasingContent[].
      visit(tree, (node: Node) => {
        const n = node as {
          type: string;
          data?: {
            attrsRole?: string;
            attrsTitle?: Array<{ type: string; value: string }>;
            hProperties?: Properties;
          };
        };
        if (n.data?.attrsRole !== "containerItem" || !n.data.attrsTitle) return;
        const title = n.data.attrsTitle;
        const last = title.at(-1);
        if (last?.type !== "text") return;
        const content = last.value.trimEnd();
        const range = blockAt(last, content, "end");
        if (!range) return;
        applyAttrs(node, content, range, allowed);
        const attrStart = content.lastIndexOf(left, range[0] - 1);
        last.value = content.slice(0, attrStart).trimEnd();
      });

      // â”€â”€ custom container nodes (data.attrsRole === "container") â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      // Third-party plugins opt in by setting data.attrsRole = "container".
      // A standalone attr paragraph after such a node applies to the node itself.
      // A block on the line right after a blockquote that ends in a container, written without the `>`, is the blockquote's: the line leaves the quote, as one lazily continuing a paragraph there does (see the softbreak rule), and the container (steps, tabs) took the place of that paragraph. Recognition leaves such a line after the quote when it continued a paragraph in the container's body; of several quotes there, the line leaves the outermost.
      let containerLines: string[] | undefined;
      const leftQuote = (prev: Node, para: Paragraph): Node | undefined => {
        const start = para.position?.start;
        if (prev.type !== "blockquote" || !start || start.line < 2) {
          return undefined;
        }
        containerLines ??= String(file.value).split(/\r?\n/);
        // After a blank line, in the quote (only its `>` markers) or out of it, the quote had ended before the line.
        if (/^[ \t>]*$/.test(containerLines[start.line - 2] ?? "")) {
          return undefined;
        }
        let last: Node | undefined = prev;
        while (last?.type === "blockquote") {
          last = (last as Parent).children.at(-1);
        }
        return isContainer(last) ? prev : undefined;
      };
      placeSiblingBlocks(tree, isContainer, blockAt, allowed, leftQuote);
    }

    // â”€â”€ table: standalone paragraph after table containing only attrs â”€â”€â”€â”€â”€
    if (rules.has("table")) {
      placeSiblingBlocks(
        tree,
        (prev) => prev.type === "table",
        blockAt,
        allowed
      );
    }

    // â”€â”€ hr: standalone paragraph after thematic break containing only attrs
    if (rules.has("hr")) {
      placeSiblingBlocks(
        tree,
        (prev) => prev.type === "thematicBreak",
        blockAt,
        allowed
      );
    }

    // â”€â”€ block: paragraph with trailing attrs on last text child â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    // Runs last, as markdown-it-attrs' "end of block" does: an attr block that
    // belongs to an inline element, a list, a table or a rule is claimed by
    // those rules first.
    if (rules.has("block")) {
      visit(tree, "paragraph", (node: Paragraph, index, parent) => {
        // The end of a list item's first paragraph is the list rule's, so that `block` means the same with or without it. Read here, the block would go on the paragraph a tight list never renders, where it is lost.
        if (parent?.type === "listItem" && index === 0) return;
        const last = node.children.at(-1);
        if (last?.type !== "text") return;
        const content = last.value.trimEnd();
        const range = blockAt(last, content, "end");
        if (!range) return;
        applyAttrs(
          parent && tightDefinition(parent) ? parent : node,
          content,
          range,
          allowed
        );
        const attrStart = content.lastIndexOf(left, range[0] - 1);
        last.value = content.slice(0, attrStart).trimEnd();
        if (last.value === "" && node.children.length > 1) node.children.pop();
      });
    }
  };

  return transformer;
};
