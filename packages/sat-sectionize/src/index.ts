import { sectionize, type HastLike } from "@mirrordown/core";
import {
  defineHastPlugin,
  type HastVisitorInstance,
  type PluginFactoryContext
} from "satteri";

type AfterHook = NonNullable<HastVisitorInstance["after"]>;
type ElementVisitor = Extract<
  NonNullable<HastVisitorInstance["element"]>,
  { filter: string[] }
>;
type Element = Parameters<ElementVisitor["visit"]>[0];
type RootChild = Parameters<AfterHook>[0]["children"][number];

// What sectioning reads of one of the root's children, and the child itself.
type Entry = HastLike & { node: RootChild };

// A doctype is never a heading; it stays ahead of the sections.
const isDoctype = ({ node }: Entry): boolean => node.type === `doctype`;

// As core's `headingRank` reads them, in either case; Sätteri compares names exactly.
const HEADINGS = [1, 2, 3, 4, 5, 6].flatMap((rank) => [`h${rank}`, `H${rank}`]);

/**
 * The plugin's definition: only the keys it defines, with synchronous visitors, so `markdownToHtml` returns its result directly.
 */
export interface SectionizePlugin {
  name: string;
  element: {
    filter: string[];
    visit: (...args: Parameters<ElementVisitor["visit"]>) => void;
  };
  after: (...args: Parameters<AfterHook>) => void;
}

/**
 * Sätteri plugin that wraps each heading and the content up to the next heading of the same or a shallower rank in a `<section data-depth>`, nesting deeper sections inside. The algorithm is shared with the markdown-it and rehype plugins through `@mirrordown/core`. List it before slug and autolink-headings, which still find the nested headings.
 */
export const satteriSectionize =
  (): ((ctx: PluginFactoryContext) => SectionizePlugin) => () => {
    const headings: Element[] = [];
    return defineHastPlugin({
      name: `sectionize`,
      // Reading a tag name from the root's children builds each child in JavaScript, which was this plugin's cost; the headings are visited instead, and found among those children by their index.
      element: {
        filter: HEADINGS,
        visit(node) {
          headings.push(node);
        }
      },
      // Sectioning regroups the whole document, so it runs once on the root.
      after(root, ctx) {
        // Read before the first `ctx` lookup, after which Sätteri would build every child here instead of a reference to it.
        const { children } = root;
        const tagNames = new Map<number, string>();
        for (const heading of headings) {
          const index = ctx.indexOf(heading);
          // A heading in a quote or a list item starts no section.
          if (index !== undefined && ctx.parent(heading).type === `root`) {
            tagNames.set(index, heading.tagName);
          }
        }
        if (tagNames.size === 0) return;
        const entries = children.map((node, index): Entry => {
          const tagName = tagNames.get(index);
          return tagName === undefined
            ? { type: `other`, node }
            : { type: `element`, tagName, node };
        });
        const sections = sectionize(
          entries.filter((entry) => !isDoctype(entry)),
          (depth, content): Entry => ({
            type: `element`,
            node: {
              type: `element`,
              tagName: `section`,
              properties: { dataDepth: depth },
              // Sätteri's root may hold a doctype, which its `Element` type doesn't list as a child; none is left in `content`.
              // oxlint-disable-next-line typescript/no-unsafe-type-assertion
              children: content.map(({ node }) => node) as Element["children"]
            }
          })
        );
        ctx.setProperty(
          root,
          `children`,
          [...entries.filter(isDoctype), ...sections].map(({ node }) => node)
        );
      }
    });
  };
