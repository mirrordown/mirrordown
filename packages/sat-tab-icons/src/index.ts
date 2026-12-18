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
  return ({ source }) =>
    defineHastPlugin({
      name: `tab-icons`,
      // Kept because `TabIconsPlugin` names it: the groups are found by the visitor now.
      // oxlint-disable-next-line no-empty-function -- see above
      after() {},
      // The tabs plugin renders a group as a `div`. Only an attribute block names the class on another element, so with the class in the source every element is read, as the walk of the whole tree this replaces read them.
      element: {
        filter: source.includes(containerClass) ? [] : [`div`],
        visit(group, ctx) {
          if (!hasClass(group, containerClass)) return;
          const [labelsRow] = childrenWithClass(
            group,
            `${containerClass}-labels`
          );
          const [panelsRow] = childrenWithClass(
            group,
            `${containerClass}-panels`
          );
          const labels = childrenWithClass(
            labelsRow,
            `${containerClass}-label`
          );
          const panels = childrenWithClass(
            panelsRow,
            `${containerClass}-panel`
          );
          for (const [index, label] of labels.entries()) {
            const panel = panels[index];
            const plain = panel?.properties.ariaLabel;
            const first =
              label.children[0]?.type === `text`
                ? label.children[0]
                : undefined;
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
            } = resolve(
              typeof plain === `string` ? plain : ``,
              split?.lead ?? first?.value ?? ``
            );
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
              ctx.prependChild(label, {
                type: `raw`,
                value: tabIconMarkup(icon)
              });
            }
          }
        }
      }
    });
};
