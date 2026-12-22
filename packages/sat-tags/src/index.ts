import {
  createTagCollector,
  tagAncestors,
  tagChildren,
  tagHref,
  tagKey,
  textEscapes,
  type TagsOptions
} from "@mirrordown/core";
import {
  defineMdastPlugin,
  type MdastPluginInstance,
  type MdastTarget,
  type PluginFactoryContext
} from "satteri";

export type { TagsOptions };
export { tagAncestors, tagKey };

type TextVisitor = NonNullable<MdastPluginInstance["text"]>;
type Context = Parameters<TextVisitor>[1];
type Hook = NonNullable<MdastPluginInstance["after"]>;

/**
 * The plugin's definition: only the keys it defines, with synchronous visitors, so `markdownToHtml` returns its result directly.
 */
export interface TagsPlugin {
  name: string;
  options: { position: boolean };
  text: (...args: Parameters<TextVisitor>) => void;
  after: (...args: Parameters<Hook>) => void;
}

// Whether `node` is inside a link, whose text is the link's (a tag is never read in it), and whether it is inside a table cell, where `\|` is the table's and not an escape.
const context = (
  node: MdastTarget,
  ctx: Context
): { inLink: boolean; inTableCell: boolean } => {
  let inTableCell = false;
  for (
    let ancestor = ctx.parent(node);
    ancestor;
    ancestor = ctx.parent(ancestor)
  ) {
    if (ancestor.type === `link` || ancestor.type === `linkReference`) {
      return { inLink: true, inTableCell };
    }
    inTableCell ||= ancestor.type === `tableCell`;
  }
  return { inLink: false, inTableCell };
};

/**
 * Sätteri plugin for tags (`#tag`), rendering each as `<a class="tag" href="#tag">#tag</a>`. What a tag is and where one may start are shared with the markdown-it and remark plugins through `@mirrordown/core`. A parent's children are read together, the first time one of its text nodes holding a `#` is visited, as markdown-it reads a run of text tokens. List it after the plugins whose spans a tag can open (mark, del, ins, kbd and the rest). The document's tags, in the order they first appear, are in `ctx.data.tags` (the result's `data.tags`); under Astro they are also merged into the frontmatter's `tags`.
 */
export const satteriTags =
  (options: TagsOptions = {}): ((ctx: PluginFactoryContext) => TagsPlugin) =>
  ({ source }) => {
    const href = tagHref(options);
    const seen = new WeakSet<object>();
    // Each tag made, with where it stands in the finished tree: the indices of its ancestors from the root, then its own place among its parent's children (see `text`), so the list is in document order without reading the tree again.
    const made: Array<{ at: number[]; name: string }> = [];
    return defineMdastPlugin({
      name: `tags`,
      // Positions let the scan tell an escaped `\#` from a real one.
      options: { position: true },
      text(node, ctx) {
        if (!node.value.includes(`#`)) return;
        const parent = ctx.parent(node);
        if (seen.has(parent)) return;
        seen.add(parent);
        const { inLink, inTableCell } = context(node, ctx);
        if (inLink) return;
        // A plugin's own node type (the kbd plugin's `kbd`) is not among the types Sätteri names for a parent.
        const parentType: string = parent.type;
        // The tags made for this parent, and their names.
        const names = new Map<MdastTarget, string>();
        const children = tagChildren<MdastTarget>(
          parent.children,
          (text) =>
            textEscapes(
              text,
              source,
              parent.type,
              parent.children.length === 1,
              inTableCell
            ),
          {
            text: (value) => ({ type: `text`, value }),
            tag: (name, target) => {
              const tag: MdastTarget = {
                type: `tag`,
                data: {
                  hName: `a`,
                  hProperties: { className: [`tag`], href: target }
                },
                children: [{ type: `text`, value: `#${name}` }]
              };
              names.set(tag, name);
              return tag;
            }
          },
          href,
          // A key's content does not open with a tag: `[[#heading]]` is a link to a heading in Obsidian.
          parentType !== `kbd`
        );
        if (!children) return;
        ctx.setProperty(parent, `children`, children);
        // Where the parent stands: its index and its ancestors', from the root down.
        const path: number[] = [];
        for (
          let at: Readonly<MdastTarget> | undefined = parent;
          at !== undefined;
          at = ctx.parent(at)
        ) {
          const index = ctx.indexOf(at);
          if (index === undefined) break;
          path.unshift(index);
        }
        // The parent's other children are kept as they were, and a tag stands in a run of text before the next of them that is not text: placed half a step before that child's index, it sorts before the tags inside that child and after those inside the one before. Its index in the new children orders the tags of one run.
        const kept = new Map<unknown, number>(
          parent.children.map((child, index) => [child, index])
        );
        let next = parent.children.length;
        for (let index = children.length - 1; index >= 0; index--) {
          const child = children[index]!;
          const original = kept.get(child);
          if (original !== undefined) {
            if (child.type !== `text`) next = original;
            continue;
          }
          const name = names.get(child);
          if (name !== undefined) {
            made.push({ at: [...path, next - 0.5, index], name });
          }
        }
      },
      // The tags are made in the order their parents are visited, which is not the document's: a parent's own tags are made before those of the elements inside it, so `#a *#b* #c` makes `c` before `b`. Sorted by where each stands in the finished tree, the list is in document order.
      after(_root, ctx) {
        const astro = ctx.data.astro;
        const collector = createTagCollector(
          typeof astro === `object` && astro !== null && `frontmatter` in astro
            ? astro.frontmatter
            : undefined
        );
        ctx.data.tags = collector.tags;
        const sorted = made.toSorted((a, b) => {
          for (let index = 0; index < a.at.length; index++) {
            const step = (a.at[index] ?? 0) - (b.at[index] ?? 0);
            if (step !== 0) return step;
          }
          return a.at.length - b.at.length;
        });
        for (const { name } of sorted) collector.add(name);
      }
    });
  };
