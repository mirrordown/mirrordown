// markdown-it types the values in `env` as unknown; the casts read the key this plugin writes.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import type { PluginWithOptions } from "@mirrordown/core/markdown-it";
import {
  COPY_CODE_ICONS,
  COPY_CODE_TEXT,
  copyCodeIds,
  copyCodeOptedOut,
  copyCodeText,
  createCopyCodeButton,
  type CopyCodeOptions,
  type CopyCodeState
} from "@mirrordown/core";

export type { CopyCodeOptions, CopyCodeState };
export { COPY_CODE_ICONS, COPY_CODE_TEXT };

// The document's id generator, on the render environment: a core rule starts a fresh one for each document.
const IDS = Symbol(`copyCodeIds`);
interface CopyCodeEnv {
  [IDS]?: (text: string) => string;
}

/**
 * markdown-it plugin that adds a copy button to each code block, fenced or indented, in its `<pre>` after the `<code>`: a `<button class="markdown-copy-code">` sending the `--copy` invoker command to the block's `<pre>`, which takes an id from a hash of its text. The buttons render `hidden`; the client script (`@mirrordown/mdit-copy-code/client`) copies and shows them. ` ```sh nocopy ` leaves a block without one, and a block another plugin renders as something else (such as a mermaid diagram) gets none. Options set the button's icons and text. The ids and the button are shared with the rehype and Sätteri plugins through `@mirrordown/core`.
 */
export const copyCode: PluginWithOptions<CopyCodeOptions> = (
  md,
  options = {}
) => {
  type RenderRule = NonNullable<typeof md.renderer.rules.fence>;
  const copyCodeButton = createCopyCodeButton(options);

  md.core.ruler.push(`copy_code`, (state) => {
    const env = state.env as CopyCodeEnv;
    env[IDS] = copyCodeIds();
  });

  const withButton =
    (
      rule: RenderRule | undefined,
      meta: (info: string) => string
    ): RenderRule =>
    (tokens, idx, opts, renderEnv, self): string => {
      const env = renderEnv as CopyCodeEnv;
      const html = rule
        ? rule(tokens, idx, opts, renderEnv, self)
        : self.renderToken(tokens, idx, opts);
      const token = tokens[idx];
      if (!token || !html.startsWith(`<pre`)) return html;
      // The core rule starts a document's ids on the `env` it is parsed with. A host that renders the tokens with another `env` starts them here, where it would otherwise get no ids and no buttons.
      env[IDS] ??= copyCodeIds();
      const ids = env[IDS];
      if (copyCodeOptedOut(meta(md.utils.unescapeAll(token.info)))) return html;
      const text = copyCodeText(token.content);
      if (text === ``) return html;
      const id = ids(text);
      // A replacer function: the button holds text and icons from the options, and in a replacement string a `$&` or `$$` in them would be a pattern.
      return `<pre id="${id}"${html.slice(4).replace(/<\/pre>\n?$/, () => `${copyCodeButton(id)}</pre>\n`)}`;
    };

  // A fence's meta is its info string after the language.
  md.renderer.rules.fence = withButton(md.renderer.rules.fence, (info) =>
    info.trim().split(/\s+/).slice(1).join(` `)
  );
  md.renderer.rules.code_block = withButton(
    md.renderer.rules.code_block,
    () => ``
  );
};
