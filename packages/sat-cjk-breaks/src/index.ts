// This plugin hands Sätteri's nodes to core's mdast transform and back; the type assertions bridging Sätteri's `MdastTarget` and core's node shape are reviewed and intentional, as in sat-caption.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import { cjkBreakRemoved, removeCjkBreaks } from "@mirrordown/core";
import type { Text } from "mdast";
import {
  defineMdastPlugin,
  type MdastPluginInstance,
  type MdastTarget,
  type PluginFactoryContext
} from "satteri";

type BeforeHook = NonNullable<MdastPluginInstance["before"]>;
type TextVisitor = NonNullable<MdastPluginInstance["text"]>;
type InlineCodeVisitor = NonNullable<MdastPluginInstance["inlineCode"]>;
type Context = Parameters<TextVisitor>[1];
type Parent = NonNullable<ReturnType<Context["parent"]>>;

// Every character a break can be removed beside (U+200B, and the wide ones) is past U+10FF, so a value with none is passed over without reading it a character at a time.
const PAST_LATIN = /[\u1100-\u{10FFFF}]/u;

// Whether `value` holds a character a break is removed beside: one that, on both sides of a break, would remove it.
const holdsJoining = (value: string): boolean => {
  if (!PAST_LATIN.test(value)) return false;
  for (const char of value) {
    if (cjkBreakRemoved(char, char)) return true;
  }
  return false;
};

// Blocks of mdast. The characters beside a break are read through inline markup, never past the block the break is in, so a document's breaks can be removed one block at a time.
const BLOCKS = new Set([
  `blockquote`,
  `code`,
  `definition`,
  `footnoteDefinition`,
  `heading`,
  `html`,
  `list`,
  `listItem`,
  `paragraph`,
  `table`,
  `tableCell`,
  `tableRow`,
  `thematicBreak`
]);

/**
 * The plugin's definition: only the keys it defines, with a synchronous hook, so `markdownToHtml` returns its result directly.
 */
export interface CjkBreaksPlugin {
  name: string;
  options: { position: boolean };
  before: (...args: Parameters<BeforeHook>) => void;
  text: (...args: Parameters<TextVisitor>) => void;
  inlineCode: (...args: Parameters<InlineCodeVisitor>) => void;
}

/**
 * Sätteri plugin that removes a soft line break between two Chinese or Japanese characters, where the browser would show it as a space: both characters East Asian Width W, F or H and neither Hangul, or either one the zero-width space U+200B. The character on each side is the one the reader sees next to the break, read through emphasis, links and the Mirrordown spans; a code span counts by its own content. Hard breaks are never touched. List it after every other mdast plugin: several find their syntax by the lines of a text node (tabs, steps, alerts, tags, caption and others), and a removed break is a line they no longer see. The rule is shared with the markdown-it and remark plugins through `@mirrordown/core`.
 */
export const satteriCjkBreaks =
  (): ((ctx: PluginFactoryContext) => CjkBreaksPlugin) =>
  ({ source }) => {
    // The parts of the tree already read.
    const done = new Set<object>();
    // Remove the breaks of the outermost block of mdast's that `node` is in, below the root. A node of a type that is not one of mdast's, which a plugin built, could be inline markup the characters are read through, so one above that block is not a bound: a tabs group or a step list holds blocks of mdast's, and only those are read. Without such a block the whole tree is read, as for any node a plugin built above the blocks.
    const remove = (node: MdastTarget, ctx: Context): void => {
      let outermost: Parent | undefined;
      let root = ctx.parent(node);
      for (let up = root && ctx.parent(root); up; up = ctx.parent(up)) {
        if (BLOCKS.has(root!.type)) outermost = root;
        root = up;
      }
      const part = outermost ?? root ?? node;
      if (done.has(part) || done.has(root ?? part)) return;
      done.add(part);
      removeCjkBreaks(part, source, {
        text: (text, value, data) => {
          const target = text as unknown as Text;
          ctx.setField(target, `value`, value);
          if (data !== text.data) {
            ctx.setField(
              target,
              `data`,
              (data ?? null) as Record<string, unknown> | null
            );
          }
        },
        children: (parent, children) => {
          ctx.setField(
            parent as unknown as MdastTarget,
            `children`,
            children as unknown as MdastTarget[]
          );
        }
      });
    };
    return defineMdastPlugin({
      name: `cjk-breaks`,
      // Positions let a rebuilt text node keep a record of the characters that were escaped, for the plugins after it.
      options: { position: true },
      // Kept because `CjkBreaksPlugin` names it: the visitors find the blocks to read.
      // oxlint-disable-next-line no-empty-function -- see above
      before() {},
      // A break is removed only beside a character of a text node or a code span, so the blocks without one are not read.
      text(node, ctx) {
        if (holdsJoining(node.value)) remove(node, ctx);
      },
      inlineCode(node, ctx) {
        if (holdsJoining(node.value)) remove(node, ctx);
      }
    });
  };
