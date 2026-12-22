import { isEmptyParagraph } from "@mirrordown/core";
import {
  defineHastPlugin,
  type HastVisitorInstance,
  type PluginFactoryContext
} from "satteri";

// A character no rule counts as whitespace: JavaScript's `\s` holds every character the rules do (the inter-element whitespace of hast), so a text with one of these is never whitespace to them.
const VISIBLE = /\S/;

type ElementVisitor = Extract<
  NonNullable<HastVisitorInstance["element"]>,
  { filter: string[] }
>;

/**
 * The plugin's definition: only the keys it defines, with synchronous visitors, so `markdownToHtml` returns its result directly.
 */
export interface SqueezeParagraphsPlugin {
  name: string;
  element: {
    filter: string[];
    visit: (...args: Parameters<ElementVisitor["visit"]>) => void;
  };
}

/**
 * Sätteri plugin that removes empty (whitespace-only) paragraphs, such as the residue other plugins leave. The rule is shared with the rehype plugin through `@mirrordown/core`, and the markdown-it plugin applies the same one to its tokens. List it last among your hast plugins so it sees that residue.
 */
export const satteriSqueezeParagraphs =
  (): ((ctx: PluginFactoryContext) => SqueezeParagraphsPlugin) => () =>
    defineHastPlugin({
      name: `squeeze-paragraphs`,
      element: {
        filter: [`p`],
        visit(node, ctx) {
          // An empty paragraph holds no text but whitespace. Its text is read in one call, which settles nearly every paragraph without building its children; the rule decides the rest.
          if (VISIBLE.test(ctx.textContent(node))) return;
          if (isEmptyParagraph(node)) ctx.removeNode(node);
        }
      }
    });
