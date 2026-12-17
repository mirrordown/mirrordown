// markdown-it's types, derived from its default export alone, so the same declarations hold with markdown-it 15's bundled types and with 14's `@types/markdown-it`: 15 exports `Token` and the states from its root but has no `lib/` subpaths and no `PluginSimple`, 14's types have the plugin types but keep `Token` and the states under `lib/`. Types only: nothing here exists at run time, and each plugin's declaration build inlines what it uses, so no published package imports this module.
import type MarkdownItConstructor from "markdown-it";

export type MarkdownIt = InstanceType<typeof MarkdownItConstructor>;
export type Token = ReturnType<MarkdownIt["parse"]>[number];
export type StateCore = InstanceType<MarkdownIt["core"]["State"]>;
export type StateBlock = InstanceType<MarkdownIt["block"]["State"]>;
export type StateInline = InstanceType<MarkdownIt["inline"]["State"]>;
export type Delimiter = StateInline["delimiters"][number];
export type Scanned = ReturnType<StateInline["scanDelims"]>;
export type RenderRule = NonNullable<MarkdownIt["renderer"]["rules"][string]>;
export type RuleCore = Parameters<MarkdownIt["core"]["ruler"]["push"]>[1];
export type RuleBlock = Parameters<MarkdownIt["block"]["ruler"]["push"]>[1];

export type PluginSimple = (md: MarkdownIt) => void;
export type PluginWithOptions<Options> = (
  md: MarkdownIt,
  options?: Options
) => void;
