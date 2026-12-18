import { unwrapImageParagraph } from "@mirrordown/core";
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
export interface UnwrapImagesPlugin {
  name: string;
  element: {
    filter: string[];
    visit: (...args: Parameters<ElementVisitor["visit"]>) => void;
  };
}

/**
 * Sätteri plugin that unwraps block-level images: a paragraph holding only images (each possibly inside a link or a lightbox button) is replaced by its children, and its one image takes the paragraph's attributes. The rule is shared with the markdown-it and rehype plugins through `@mirrordown/core`.
 */
export const satteriUnwrapImages =
  (): ((ctx: PluginFactoryContext) => UnwrapImagesPlugin) => () =>
    defineHastPlugin({
      name: `unwrap-images`,
      element: {
        filter: [`p`],
        visit(node, ctx) {
          // A paragraph of images holds no text but whitespace, inside its links and buttons too. Its text is read in one call, which settles nearly every paragraph without building its children; the rule decides the rest.
          if (VISIBLE.test(ctx.textContent(node))) return;
          const content = unwrapImageParagraph(node);
          if (content) ctx.replaceNode(node, content);
        }
      }
    });
