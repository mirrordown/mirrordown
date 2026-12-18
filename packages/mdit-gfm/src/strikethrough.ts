import type { MarkdownIt, RenderRule } from "@mirrordown/core/markdown-it";

const TILDE = 0x7e;

// Retagged when it renders, so the token keeps whatever attributes a plugin gave it.
const del: RenderRule = (tokens, index, options, _env, self): string => {
  const token = tokens[index];
  if (token) token.tag = `del`;
  return self.renderToken(tokens, index, options);
};

/**
 * GFM's strikethrough on markdown-it's own: `<del>`, as remark-gfm and Sätteri write it, where markdown-it writes `<s>`, and a run of three or more tildes is text, as GFM reads it, where markdown-it splits it into a `~~` delimiter and a leftover tilde.
 */
export const strikethrough = (md: MarkdownIt): void => {
  // Before markdown-it's rule, which would take `~~` out of the run.
  md.inline.ruler.before(`strikethrough`, `gfm_tilde_run`, (state, silent) => {
    const start = state.pos;
    if (state.src.charCodeAt(start) !== TILDE) return false;
    let end = start + 1;
    while (end < state.posMax && state.src.charCodeAt(end) === TILDE) end++;
    if (end - start < 3) return false;
    if (!silent) state.pending += state.src.slice(start, end);
    state.pos = end;
    return true;
  });

  md.renderer.rules.s_open = del;
  md.renderer.rules.s_close = del;
};
