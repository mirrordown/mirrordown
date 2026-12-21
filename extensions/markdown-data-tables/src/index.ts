import type { MarkdownIt } from "markdown-it";
import { dataTables } from "@mirrordown/mdit-data-tables";

// No options: the labels are English, as the preview's other text is.
export const activate = (): {
  extendMarkdownIt: (md: MarkdownIt) => MarkdownIt;
} => ({
  extendMarkdownIt: (md: MarkdownIt): MarkdownIt => md.use(dataTables)
});
