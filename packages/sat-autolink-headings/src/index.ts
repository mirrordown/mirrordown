import {
  defineHastPlugin,
  type HastVisitorInstance,
  type PluginFactoryContext
} from "satteri";

type ElementVisitor = Extract<
  NonNullable<HastVisitorInstance["element"]>,
  { filter: string[] }
>;
type Element = Parameters<ElementVisitor["visit"]>[0];
type ElementContent = Element["children"][number];
type Properties = Element["properties"];
type Context = Parameters<ElementVisitor["visit"]>[1];
type Parent = NonNullable<ReturnType<Context["parent"]>>;

/** A static value, or a function that builds it from the heading element. */
type Build<T> = T | ((element: Element) => T);

/** Which headings to autolink: a tag name, a list of them, or a predicate. */
export type HeadingTest =
  | string
  | string[]
  | ((
      element: Element,
      index: number | undefined,
      parent: Parent | undefined
    ) => boolean | undefined);

/** Options for {@link satteriAutolinkHeadings}, the same as `@mirrordown/remd-autolink-headings`'s. */
export interface AutolinkHeadingsOptions {
  /** Where to place the link relative to the heading (default: `"prepend"`). */
  behavior?: "prepend" | "append" | "wrap" | "before" | "after";
  /** Content of the link (default: empty — a marker is drawn via the CSS). */
  content?: Build<ElementContent | ElementContent[]>;
  /** Wrapper element placed around heading + link for `before`/`after`. */
  group?: Build<ElementContent>;
  /** Extra properties to set on the heading element itself. */
  headingProperties?: Build<Properties>;
  /** Properties to set on the link element. */
  properties?: Build<Properties>;
  /** Which headings to process (default: all `h1`–`h6` that carry an `id`). */
  test?: HeadingTest;
}

/**
 * The plugin's definition: only the keys it defines, with a synchronous visitor, so `markdownToHtml` returns its result directly.
 */
export interface AutolinkHeadingsPlugin {
  name: string;
  element: {
    filter: string[];
    visit: (...args: Parameters<ElementVisitor["visit"]>) => void;
  };
}

const build = <T>(value: Build<T>, element: Element): T =>
  typeof value === "function"
    ? // A Build<T> that is a function is the builder, never T itself here.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      (value as (element: Element) => T)(element)
    : structuredClone(value);

// A value that names no behaviour used to place the link like `append` but without its attributes, and differently in each engine.
const BEHAVIORS: readonly string[] = [
  "prepend",
  "append",
  "wrap",
  "before",
  "after"
];

/**
 * Sätteri plugin that adds a self-referential link to every heading that has an `id` (list it after `@mirrordown/sat-slug`). By default the link is prepended, empty, and carries `class="anchor"`; the shipped stylesheet draws a `#` marker on hover. Options and output match `@mirrordown/remd-autolink-headings`; the option values are hast nodes, as Sätteri's own hast plugins use.
 */
export const satteriAutolinkHeadings =
  (
    options: AutolinkHeadingsOptions = {}
  ): ((ctx: PluginFactoryContext) => AutolinkHeadingsPlugin) =>
  () => {
    const { content, group, headingProperties, test } = options;
    // `??`, as the markdown-it and rehype plugins read it: `null` is the default too.
    const behavior = options.behavior ?? "prepend";
    if (!BEHAVIORS.includes(behavior)) {
      throw new TypeError(
        `autolink-headings: unknown behavior "${behavior}". Use one of: ${BEHAVIORS.join(`, `)}.`
      );
    }
    const inject = behavior === "prepend" || behavior === "append";
    // Default link properties: always the `anchor` class (the CSS hook). The inject behaviors also get aria-hidden + tabindex, since the link sits beside the visible heading text rather than wrapping it.
    const properties: Build<Properties> =
      options.properties ??
      (inject
        ? { className: ["anchor"], ariaHidden: "true", tabIndex: -1 }
        : { className: ["anchor"] });
    // Only a function reads the heading's index and parent: finding them takes a snapshot of the whole tree.
    const is =
      test === undefined
        ? (): boolean => true
        : typeof test === "string"
          ? (element: Element): boolean => element.tagName === test
          : Array.isArray(test)
            ? (element: Element): boolean => test.includes(element.tagName)
            : (element: Element, ctx: Context): boolean =>
                Boolean(
                  test(element, ctx.indexOf(element), ctx.parent(element))
                );
    const contentOf = (element: Element): ElementContent[] => {
      if (content === undefined) return [];
      const nodes = build(content, element);
      return Array.isArray(nodes) ? nodes : [nodes];
    };
    const link = (element: Element, children: ElementContent[]): Element => ({
      type: "element",
      tagName: "a",
      properties: {
        ...build(properties, element),
        href: `#${String(element.properties.id)}`
      },
      children
    });

    return defineHastPlugin({
      name: "autolink-headings",
      element: {
        filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
        visit(node, ctx) {
          // An empty id (a heading with no text) has nothing to link to.
          if (!node.properties.id) return;
          if (!is(node, ctx)) return;
          // `setProperty` changes the document's heading, not the object this visitor holds. The link and the option callbacks must see the heading with its new properties, as the rehype plugin's do (an `id` set here is the one the link points at), so they are given a copy that has them.
          let element: Element = node;
          if (headingProperties) {
            const added = build(headingProperties, node);
            for (const [key, value] of Object.entries(added)) {
              ctx.setProperty(node, key, value);
            }
            element = { ...node, properties: { ...node.properties, ...added } };
          }
          if (behavior === "wrap") {
            const before = typeof content === "function" ? [] : node.children;
            ctx.setProperty(node, "children", [
              link(element, [...before, ...contentOf(element)])
            ]);
          } else if (behavior === "before" || behavior === "after") {
            const anchor = link(element, contentOf(element));
            const nodes =
              behavior === "before" ? [anchor, node] : [node, anchor];
            const grouping =
              group === undefined ? undefined : build(group, element);
            ctx.replaceNode(
              node,
              grouping?.type === "element"
                ? [{ ...grouping, children: nodes }]
                : nodes
            );
          } else if (behavior === "prepend") {
            ctx.prependChild(node, link(element, contentOf(element)));
          } else {
            ctx.appendChild(node, link(element, contentOf(element)));
          }
        }
      }
    });
  };
