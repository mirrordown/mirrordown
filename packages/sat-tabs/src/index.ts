// This plugin hands Sätteri's nodes to core's mdast recognition and back; the type assertions bridging Sätteri's `MdastTarget`, mdast and the tab node types are reviewed and intentional, so the rule is disabled file-wide, as in remd-tabs.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import {
  createAttributeReader,
  editableTree,
  placeAttributeParagraphs,
  placeCutAttributes,
  processTabs,
  stripAttrs,
  tabLabelText,
  type TabsItemNode,
  type TabsLabelNode,
  type TabsListNode
} from "@mirrordown/core";
import type { Root } from "mdast";
import {
  defineMdastPlugin,
  markdownToMdast,
  type Custom,
  type MdastPluginInstance,
  type MdastTarget,
  type PluginFactoryContext
} from "satteri";

type BeforeHook = NonNullable<MdastPluginInstance["before"]>;

// An attribute block as Sätteri reads one after text: the properties it gives the paragraph, if all of it is one.
const readAttributes = createAttributeReader(markdownToMdast);

/** Options for the {@link satteriTabs} plugin. */
export interface TabsOptions {
  /** Class applied to the tabs container element (default `markdown-tabs`). */
  containerClass?: string;
}

/**
 * The plugin's definition: only the keys it defines, with a synchronous hook, so `markdownToHtml` returns its result directly.
 */
export interface TabsPlugin {
  name: string;
  options: { position: boolean };
  before: (...args: Parameters<BeforeHook>) => void;
}

// A tab header (`%` to `%%%%%%`, optionally `+`, then a space) anywhere: headers can follow blockquote markers and list markers.
const MAYBE_TABS = /%{1,6}\+? /;

// The lines `start` and `end` fall on, whole. Read a character at a time out to the line endings, so each block costs its own lines.
const lineSpan = (source: string, start: number, end: number): string => {
  let from = start;
  while (from > 0 && source[from - 1] !== `\n` && source[from - 1] !== `\r`) {
    from--;
  }
  let to = end;
  while (to < source.length && source[to] !== `\n` && source[to] !== `\r`) {
    to++;
  }
  return source.slice(from, to);
};

// An author class (from attrs) joins the element's own; other author properties are added after the element's.
const withAuthorProperties = (
  own: Record<string, unknown> & { className: string[] },
  author: Record<string, unknown> | undefined
): Record<string, unknown> => {
  if (!author) return own;
  const { class: extraClass, className: extraClassName, ...rest } = author;
  const extra = [extraClass, extraClassName]
    .flat()
    .filter(
      (value): value is string => typeof value === `string` && value !== ``
    );
  return { ...own, className: [...own.className, ...extra], ...rest };
};

const element = (
  type: string,
  hName: string,
  hProperties: Record<string, unknown>,
  children: MdastTarget[]
): Custom => ({ type, data: { hName, hProperties }, children });

/**
 * Sätteri plugin for tabbed content blocks (`% Label` lines with `>` bodies), rendering the same radio-input tabs as `@mirrordown/remd-tabs` and `@mirrordown/mdit-tabs`. Recognition is shared with the remark plugin through `@mirrordown/core`; Sätteri has no hast handler hook, so the tabs render through `hName` nodes.
 */
export const satteriTabs =
  (options: TabsOptions = {}): ((ctx: PluginFactoryContext) => TabsPlugin) =>
  ({ source, features }) => {
    // Sätteri reads attribute blocks before plugins run, when the document's features turn them on.
    const attributes = features.attributes === true;
    const { containerClass = `markdown-tabs` } = options;

    // `back` writes copied nodes back as Sätteri's own (see `editableTree`).
    type Back = (node: MdastTarget) => MdastTarget;

    const renderPanel = (
      item: TabsItemNode,
      cc: string,
      label: TabsLabelNode["children"],
      back: Back
    ): Custom => {
      // The panel's body and nested groups, in order: content can follow a nested group.
      const content = (item.children as unknown as MdastTarget[]).filter(
        (child) => child.type !== `tabsLabel`
      );
      const panel = element(
        `tabsPanel`,
        `section`,
        // From the label as it is now, so plugins that ran after tabs count too.
        {
          className: [`${cc}-panel`],
          ariaLabel: stripAttrs(tabLabelText(label))
        },
        content.map(back)
      );
      // Plugins that run after this one count the `>` markers of a panel's lines from the tree, and a `%%` tab's panel adds none to its parent's.
      if (item.data?.sub) panel.data = { ...panel.data, sub: true };
      return panel;
    };

    const renderList = (list: TabsListNode, back: Back): Custom => {
      const cc = list.containerClass ?? containerClass;
      // Set at recognition, in document order, as in the remark plugin.
      const { blockId } = list;
      const labels: MdastTarget[] = [];
      const panels: MdastTarget[] = [];
      for (const [idx, item] of list.children.entries()) {
        const label =
          item.children.find(
            (child): child is TabsLabelNode => child.type === `tabsLabel`
          )?.children ?? [];
        const inputId = `${blockId}-${idx}`;
        labels.push(
          element(
            `tabsInput`,
            `input`,
            {
              type: `radio`,
              name: blockId,
              id: inputId,
              hidden: true,
              ...(item.open ? { checked: true } : {})
            },
            []
          ),
          element(
            `tabsLabel`,
            `label`,
            withAuthorProperties(
              { className: [`${cc}-label`], htmlFor: inputId },
              item.data?.hProperties
            ),
            (label as unknown as MdastTarget[]).map(back)
          )
        );
        panels.push(renderPanel(item, cc, label, back));
      }
      return element(
        `tabsList`,
        `div`,
        withAuthorProperties(
          { className: [cc], dataTabsGroup: list.groupId },
          list.data?.hProperties
        ),
        [
          element(`tabsLabels`, `div`, { className: [`${cc}-labels`] }, labels),
          element(`tabsPanels`, `div`, { className: [`${cc}-panels`] }, panels)
        ]
      );
    };

    // A node recognition created: tabs render as `hName` nodes, anything else (paragraphs split around a group) as it is.
    const build = (node: MdastTarget, back: Back): MdastTarget =>
      node.type === `tabsList`
        ? renderList(node as unknown as TabsListNode, back)
        : `children` in node
          ? ({ ...node, children: node.children.map(back) } as MdastTarget)
          : node;

    return defineMdastPlugin({
      name: `tabs`,
      // Recognition places lines by their source positions, and leftover paragraphs keep their source lines.
      options: { position: true },
      before(root, ctx) {
        if (!MAYBE_TABS.test(source)) return;
        // Recognition reads every node it is given, and building a node of Sätteri's tree in JavaScript is the cost. Top-level blocks that hold no header (no `%` and a space in their lines) and that no group can take are left out of what it is given: nothing in them can change. A group at the top level takes only blocks on the lines right after it, so a block can't be taken after a blank line, or after a block that is not a header and wasn't taken itself. One leaf stands in for each run of blocks left out, and ends a group as they do. A block with `data` is given, as what the parser or a plugin put there may be read.
        const leftOut = new Map<MdastTarget, MdastTarget[]>();
        const given: MdastTarget[] = [];
        let run: MdastTarget[] | undefined;
        let previousEnd: number | undefined;
        let previousUntaken = true;
        // Asked for its answer's side effect: Sätteri then reads the tree at once, and `children` holds its nodes. They are otherwise stubs that each look their node up field by field, which costs more when every one is read, as here.
        ctx.indexOf(root);
        for (const child of root.children) {
          const at = child.position;
          const apart =
            given.length === 0 ||
            (previousEnd !== undefined &&
              at !== undefined &&
              at.start.line > previousEnd + 1);
          previousEnd = at?.end.line;
          const plain =
            at?.start.offset !== undefined &&
            at.end.offset !== undefined &&
            child.data === undefined &&
            !MAYBE_TABS.test(lineSpan(source, at.start.offset, at.end.offset));
          previousUntaken = plain && (apart || previousUntaken);
          if (!previousUntaken) {
            run = undefined;
            given.push(child);
          } else if (run) {
            run.push(child);
          } else {
            run = [child];
            const standIn: MdastTarget = { type: `thematicBreak` };
            leftOut.set(standIn, run);
            given.push(standIn);
          }
        }
        const top = { type: `root`, children: given } as unknown as MdastTarget;
        const { tree, writeBack } = editableTree<MdastTarget>(
          top,
          build,
          (node, list) => {
            if (node === top) {
              ctx.setProperty(
                root,
                `children`,
                list.flatMap((child) => leftOut.get(child) ?? [child])
              );
            } else ctx.setProperty(node, `children`, list);
          },
          (node, data) => {
            ctx.setProperty(
              node,
              `data`,
              data as Record<string, unknown> | null
            );
          }
        );
        processTabs(tree as unknown as Root, containerClass, source);
        // Blocks a lazily continued header hid from Sätteri end their paragraphs now.
        if (attributes) {
          placeCutAttributes(
            tree as unknown as Root,
            source.split(/\r?\n/),
            readAttributes
          );
          // A block in a paragraph of its own after a blank line, which the parser could not give to a group it did not know, is the group's.
          placeAttributeParagraphs(tree as never, `tabsList`);
        }
        writeBack(tree);
      }
    });
  };
