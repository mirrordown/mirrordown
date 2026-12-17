import type { PluginWithOptions } from "@mirrordown/core/markdown-it";
import { autolinks } from "./autolinks.js";
import { footnotes } from "./footnotes.js";
import { strikethrough } from "./strikethrough.js";

export interface GfmOptions {
  /** Bare `www.`, `http://` and `https://` URLs and email addresses become links (default: `true`). Turns markdown-it's own `linkify` off. */
  autolinks?: boolean;
  /** `[^label]` references and `[^label]:` definitions, written as footnotes at the end of the document (default: `true`). */
  footnotes?: boolean;
  /** `~~text~~` renders `<del>`, and a run of three or more tildes is text (default: `true`). */
  strikethrough?: boolean;
}

/**
 * markdown-it plugin for the parts of GitHub Flavored Markdown that markdown-it lacks or writes differently: footnotes, bare-URL links (GFM's autolink literals) and `<del>` strikethrough, with the HTML remark-gfm and Sätteri's `gfm` feature write. Tables and task lists are markdown-it's and `@mirrordown/mdit-task-lists`' own.
 */
export const gfm: PluginWithOptions<GfmOptions> = (md, options = {}) => {
  if (options.autolinks !== false) autolinks(md);
  if (options.footnotes !== false) footnotes(md);
  if (options.strikethrough !== false) strikethrough(md);
};
