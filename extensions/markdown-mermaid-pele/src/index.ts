import type { Env, MarkdownIt, RendererRule } from "markdown-it";
import { mermaidPele } from "@mirrordown/mdit-mermaid-pele";

// A diagram that fails to render stays a code block, so one typo doesn't break the whole preview.
export const activate = (): {
  extendMarkdownIt: (md: MarkdownIt) => MarkdownIt;
} => ({
  extendMarkdownIt: (md: MarkdownIt): MarkdownIt =>
    md.use(mermaidPele, {
      errorFallback: (token, _diagram, _error, env) => {
        // Unset if a plugin removed it, though markdown-it's types have every rule.
        const fence = md.renderer.rules.fence as RendererRule | undefined;
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the render environment, which the plugin hands back untyped
        return fence?.([token], 0, md.options, env as Env, md.renderer);
      }
    })
});
