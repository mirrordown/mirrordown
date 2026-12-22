import {
  createTabIconResolver,
  tabIconMarkup,
  type TabIconsOptions
} from "@mirrordown/core/tab-icons";
import {
  defineHastPlugin,
  type HastVisitorInstance,
  type PluginFactoryContext
} from "satteri";

export type { TabIcon, TabIconsOptions } from "@mirrordown/core/tab-icons";

type AfterHook = NonNullable<HastVisitorInstance["after"]>;
type HastNode = Parameters<AfterHook>[0]["children"][number];
type Element = Extract<HastNode, { type: "element" }>;
type ElementVisitor = Extract<
  NonNullable<HastVisitorInstance["element"]>,
  { filter: string[] }
>;

/**
 * The plugin's definition: only the keys it defines, with a synchronous hook, so `markdownToHtml` returns its result directly.
 */
export interface TabIconsPlugin {
  name: string;
  after: (...args: Parameters<AfterHook>) => void;
  element: {
    filter: string[];
    visit: (...args: Parameters<ElementVisitor["visit"]>) => void;
  };
}

const hasClass = (node: HastNode | undefined, name: string): boolean => {
  if (node?.type !== `element`) return false;
  const value = node.properties.className;
  return Array.isArray(value) && value.includes(name);
};

// A group's own children with a class: its labels or panels (a group nested in a panel has its own).
const childrenWithClass = (
  parent: Element | undefined,
  name: string
): Element[] =>
  (parent?.children ?? []).filter((child): child is Element =>
    hasClass(child, name)
  );

/**
 * Sätteri plugin that adds an icon to each tab label of `@mirrordown/sat-tabs`: the one a `[!keyword]` marker at the start of the label names (`% [!npm] Install`), or, without a marker, the one the label's text matches (`% npm`, `% vite.config.ts`), as vitepress-plugin-group-icons matches code-group labels. The icon is an inline `<svg class="markdown-tab-icon" aria-hidden="true">` before the label's text, as a `raw` node, so it reaches the HTML exactly as the markdown-it and rehype plugins write it; the marker comes out of the label and the panel's `aria-label`. The matching and the icons are shared through `@mirrordown/core`.
 */
export const satteriTabIcons = (
  options: TabIconsOptions = {}
): ((ctx: PluginFactoryContext) => TabIconsPlugin) => {
  const resolve = createTabIconResolver(options);
  const { containerClass = `markdown-tabs` } = options;
  // The markup a label matched by its name alone gets, by name, kept across documents: matching tries every keyword and extension, and a site's labels repeat (`npm`, `pnpm`, `vite.config.ts`). The names are the authors', so the cache is emptied when it grows large.
  const markupByName = new Map<string, string>();
  const markupOf = (name: string): string => {
    let markup = markupByName.get(name);
    if (markup === undefined) {
      const { icon } = resolve(name, ``);
      markup = icon ? tabIconMarkup(icon) : ``;
      if (markupByName.size >= 512) markupByName.clear();
      markupByName.set(name, markup);
    }
    return markup;
  };

  // One label and the panel at its index in the group.
  const iconLabel = (
    label: Element,
    panel: Element | undefined,
    ctx: Parameters<ElementVisitor["visit"]>[1]
  ): void => {
    const plain = panel?.properties.ariaLabel;
    const name = typeof plain === `string` ? plain : ``;
    // The resolver takes a marker only when the text the label's markup starts with starts with it, and a marker starts with `[!`. A label whose text doesn't start so is matched by its name alone, without reading its children: reading a child's fields builds the child in JavaScript, which is this plugin's cost.
    if (!ctx.textContent(label).startsWith(`[!`)) {
      const markup = markupOf(name);
      if (markup) ctx.prependChild(label, { type: `raw`, value: markup });
      return;
    }
    const first =
      label.children[0]?.type === `text` ? label.children[0] : undefined;
    // A keyword that is a defined abbreviation was wrapped by the abbr plugin, which splits the marker's text in three: `[!`, the abbreviation, and the text from `]` on. Read together they are the marker's text still.
    const [, abbr, after] = label.children;
    const key =
      abbr?.type === `element` &&
      abbr.tagName === `abbr` &&
      abbr.children.length === 1 &&
      abbr.children[0]?.type === `text`
        ? abbr.children[0]
        : undefined;
    const split =
      first?.value === `[!` &&
      abbr &&
      key &&
      after?.type === `text` &&
      after.value.startsWith(`]`)
        ? { abbr, after, lead: first.value + key.value + after.value }
        : undefined;
    const {
      icon,
      marker,
      label: text
    } = resolve(name, split?.lead ?? first?.value ?? ``);
    if (marker && split && first) {
      const rest = split.lead.slice(marker.length);
      // A label that is only a marker reads as its keyword, which stays the abbreviation it is; otherwise the abbreviation goes with the marker.
      const only = label.children.length === 3 && rest === ``;
      ctx.removeNode(first);
      if (!only) ctx.removeNode(split.abbr);
      if (rest === ``) ctx.removeNode(split.after);
      else ctx.replaceNode(split.after, { type: `text`, value: rest });
      if (panel) ctx.setProperty(panel, `ariaLabel`, text);
    } else if (marker && first) {
      // A label that is only a marker reads as its keyword; one with markup after the marker keeps just that.
      const rest =
        first.value.slice(marker.length) ||
        (label.children.length === 1 ? text : ``);
      if (rest === ``) ctx.removeNode(first);
      else ctx.replaceNode(first, { type: `text`, value: rest });
      if (panel) ctx.setProperty(panel, `ariaLabel`, text);
    }
    if (icon) {
      ctx.prependChild(label, { type: `raw`, value: tabIconMarkup(icon) });
    }
  };

  // Each label of a group and the panel at its index, the rows and their children found by class, as the walk of the whole tree this replaced found them.
  const iconGroup = (
    group: Element,
    ctx: Parameters<ElementVisitor["visit"]>[1]
  ): void => {
    if (!hasClass(group, containerClass)) return;
    const [labelsRow] = childrenWithClass(group, `${containerClass}-labels`);
    const [panelsRow] = childrenWithClass(group, `${containerClass}-panels`);
    const panels = childrenWithClass(panelsRow, `${containerClass}-panel`);
    for (const [index, label] of childrenWithClass(
      labelsRow,
      `${containerClass}-label`
    ).entries()) {
      iconLabel(label, panels[index], ctx);
    }
  };

  // Only an attribute block names the class on an element the tabs plugin didn't render, so with the class in the source every element is read.
  const anyElement: TabIconsPlugin[`element`] = {
    filter: [],
    visit: iconGroup
  };

  return ({ source }) => {
    // Without the class in the source, the labels and panels are the tabs plugin's: a group `div` holds a row of `<input>`s and `<label>`s, then a row of `<section>` panels, one for each label in order, and a nested group sits in a panel. Visited in document order, a group's labels come before its panels, and a panel comes before the groups nested in it, so each panel is paired with the label at its index in the innermost group still waiting for panels. Visiting the labels and panels themselves gives their class and `aria-label` without building any node.
    const groups: Array<{ labels: Element[]; panels: number; read?: true }> =
      [];
    const ownGroups: TabIconsPlugin[`element`] = {
      filter: [`div`, `label`, `section`],
      visit(node, ctx) {
        if (node.tagName === `div`) {
          if (!hasClass(node, containerClass)) return;
          // A group the tabs plugin rendered has its class first and two rows. A block the class reached otherwise (an attribute block's `{class="markdown&#45;tabs"}`, which the source doesn't spell, decoded by a plugin that reads attributes from text) is read as the walk of the whole tree read it, and waits for the labels and panels in it as a group would, so that none of them is paired with an outer group's.
          const [labelsRow, panelsRow, ...rest] = node.children;
          if (
            node.properties.className?.[0] === containerClass &&
            labelsRow?.type === `element` &&
            panelsRow?.type === `element` &&
            rest.length === 0
          ) {
            groups.push({ labels: [], panels: 0 });
          } else {
            iconGroup(node, ctx);
            groups.push({ labels: [], panels: 0, read: true });
          }
          return;
        }
        if (node.tagName === `label`) {
          if (hasClass(node, `${containerClass}-label`)) {
            groups.at(-1)?.labels.push(node);
          }
          return;
        }
        if (!hasClass(node, `${containerClass}-panel`)) return;
        // A block an attribute block gave the group class with a character reference (`{class="markdown&#45;tabs"}`, which the source doesn't spell) is a group without labels: it waits for no panel, as the rows it lacks gave it none.
        let group = groups.at(-1);
        while (group && group.panels >= group.labels.length) {
          groups.pop();
          group = groups.at(-1);
        }
        if (!group) return;
        const label = group.labels[group.panels++];
        if (label && !group.read) iconLabel(label, node, ctx);
      }
    };
    return defineHastPlugin({
      name: `tab-icons`,
      // Kept because `TabIconsPlugin` names it: the groups are found by the visitor now.
      // oxlint-disable-next-line no-empty-function -- see above
      after() {},
      element: source.includes(containerClass) ? anyElement : ownGroups
    });
  };
};
