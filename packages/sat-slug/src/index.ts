import GithubSlugger from "github-slugger";
import {
  defineHastPlugin,
  type HastVisitorInstance,
  type PluginFactoryContext
} from "satteri";

/** Options for the {@link satteriSlug} plugin. */
export interface SlugOptions {
  /** Prefix to add in front of every generated `id` (default: `""`). */
  prefix?: string;
}

const HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"];

type BeforeHook = NonNullable<HastVisitorInstance["before"]>;
type ElementVisitor = Extract<
  NonNullable<HastVisitorInstance["element"]>,
  { filter: string[] }
>;
type Element = Parameters<ElementVisitor["visit"]>[0];
type Parent = NonNullable<
  ReturnType<Parameters<ElementVisitor["visit"]>[1]["parent"]>
>;

/**
 * The plugin's definition. It lists only the keys the plugin defines, with a synchronous visitor: Sätteri infers whether `markdownToHtml` returns a Promise from every key of a plugin's type, so `HastPluginDefinition`'s optional, possibly-async visitor keys would make the result a union.
 */
export interface SlugPlugin {
  name: string;
  before: (...args: Parameters<BeforeHook>) => void;
  element: {
    filter: string[];
    visit: (...args: Parameters<ElementVisitor["visit"]>) => void;
  };
}

/**
 * Sätteri hast plugin that adds GitHub-style `id` slugs to headings (`h1`–`h6`), derived from their text content via {@link https://github.com/Flet/github-slugger | github-slugger}.
 *
 * Headings that already carry an `id` are left untouched, so an explicit id always wins. Repeated heading text dedupes with a numeric suffix (`heading`, `heading-1`, …), counted per document.
 */
export const satteriSlug =
  (options: SlugOptions = {}): ((ctx: PluginFactoryContext) => SlugPlugin) =>
  () => {
    const prefix = options.prefix ?? "";
    const slugger = new GithubSlugger();
    // The ids given by hand that the slugger has been told of.
    const taken = new Set<string>();
    // Every id given by hand is known: the tree has been walked for them.
    let complete = false;
    // The headings slugged before every id given by hand was known, to slug again if one of them took such an id.
    const slugged: Array<{ node: Element; text: string; id: string }> = [];
    const take = (id: unknown): void => {
      if (typeof id !== `string` || !id.startsWith(prefix)) return;
      const key = id.slice(prefix.length);
      taken.add(key);
      slugger.occurrences[key] ??= 0;
    };
    // Every heading's id given by hand, wherever in the document it is written.
    const takeAll = (node: unknown): void => {
      if (typeof node !== `object` || node === null) return;
      if (!(`children` in node) || !Array.isArray(node.children)) return;
      if (
        `tagName` in node &&
        typeof node.tagName === `string` &&
        HEADINGS.includes(node.tagName) &&
        `properties` in node &&
        typeof node.properties === `object` &&
        node.properties !== null &&
        `id` in node.properties
      ) {
        take(node.properties.id);
      }
      node.children.forEach(takeAll);
    };
    return defineHastPlugin({
      name: "slug",
      // Kept because `SlugPlugin` names it: the headings are all read by the visitor now.
      // oxlint-disable-next-line no-empty-function -- see above
      before() {},
      // An id a heading was given by hand is taken, wherever in the document it is written: a generated id never repeats one. Each is taken when its heading is visited, which changes no earlier slug unless an earlier heading was given that very id. Only then is the whole tree read for the ids given by hand, and the earlier headings are slugged again as if the slugger had known them all from the start, so finding the ids as the headings come costs nothing in a document that has no such clash.
      element: {
        filter: HEADINGS,
        visit(node, ctx) {
          const { id } = node.properties;
          if (!complete && typeof id === `string` && id.startsWith(prefix)) {
            const key = id.slice(prefix.length);
            if (!taken.has(key) && Object.hasOwn(slugger.occurrences, key)) {
              let root: Parent = ctx.parent(node);
              for (let up = ctx.parent(root); up; up = ctx.parent(up)) {
                root = up;
              }
              takeAll(root);
              complete = true;
              slugger.reset();
              for (const each of taken) slugger.occurrences[each] = 0;
              for (const heading of slugged) {
                const again = slugger.slug(heading.text);
                if (again === heading.id) continue;
                heading.id = again;
                ctx.setProperty(heading.node, "id", prefix + again);
              }
            } else {
              take(id);
            }
          }
          if (id) return;
          const text = ctx.textContent(node);
          const generated = slugger.slug(text);
          ctx.setProperty(node, "id", prefix + generated);
          if (!complete) slugged.push({ node, text, id: generated });
        }
      }
    });
  };
