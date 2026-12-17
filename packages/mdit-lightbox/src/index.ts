// Token.meta holds unknown values in markdown-it's types; the casts below read/write our own
// lightboxId/images entries on it.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import type {
  MarkdownIt,
  PluginWithOptions,
  Token
} from "@mirrordown/core/markdown-it";

interface ImageMeta {
  lightboxId?: string;
}
interface DialogsMeta {
  images: Array<{ image: Token; caption: Token[] | undefined }>;
}

/** Options for {@link lightbox}. */
export interface LightboxOptions {
  /**
   * Show a captioned image's caption under it in the dialog (an image that is a `~: caption`'s figure content, with mdit-caption installed before this plugin).
   *
   * @default false
   */
  caption?: boolean | undefined;
}

// The caption of the figure the inline token at `index` is the content of: mdit-caption's hidden paragraph in a `markdown-caption` figure, followed by its figcaption.
const figureCaption = (
  tokens: readonly Token[],
  index: number
): Token[] | undefined => {
  const figure = tokens[index - 2];
  const paragraph = tokens[index - 1];
  const figcaption = tokens[index + 3];
  return figure?.type === "figure_open" &&
    String(figure.attrGet("class") ?? "")
      .split(" ")
      .includes("markdown-caption") &&
    paragraph?.type === "paragraph_open" &&
    paragraph.hidden &&
    tokens[index + 2]?.type === "figcaption_open" &&
    figcaption?.type === "inline"
    ? (figcaption.children ?? undefined)
    : undefined;
};

// A short, stable id derived from the image src (FNV-1a, base36). The same
// image always gets the same id — so repeated references share one dialog, and
// ids are stable across renders rather than position-dependent like a counter.
const hashId = (src: string): string => {
  let hash = 2_166_136_261;
  for (let i = 0; i < src.length; i += 1) {
    hash ^= src.charCodeAt(i);
    hash = Math.imul(hash, 16_777_619);
  }
  return `markdown-lightbox-${(hash >>> 0).toString(36)}`;
};

/**
 * markdown-it plugin: opt an image into a fully declarative, JavaScript-free
 * `<dialog>` lightbox with a leading `!!` — e.g. `!![Alt](photo.jpg "Title")`.
 * A marked image becomes a trigger button (`command="show-modal"`) and a
 * matching modal dialog is emitted at the end of the document (a `<dialog>` is
 * flow content and can't live inside the `<p>` that wraps an inline image, so
 * triggers stay inline and dialogs are collected at the document end, linked by
 * `id`). Unmarked images render normally.
 *
 * The dialog id is a stable hash of the image src, so repeated references to the
 * same image share a single dialog. An author `{#id}` (via markdown-it-attrs)
 * overrides it. Images inside a link are skipped (a `<button>` can't nest in an
 * `<a>`). With `caption: true`, an image that is a caption's figure content
 * shows the caption under it in the dialog too.
 */
export const lightbox: PluginWithOptions<LightboxOptions> = (
  md,
  options = {}
) => {
  // Default image renderer (or a token fallback), reused for both the inline
  // trigger thumbnail and the full image inside the dialog.
  const renderImage =
    md.renderer.rules.image ??
    ((
      tokens: Token[],
      idx: number,
      opts: MarkdownIt["options"],
      _env: unknown,
      self: MarkdownIt["renderer"]
    ): string => self.renderToken(tokens, idx, opts));

  md.core.ruler.push("lightbox", (state) => {
    // Collect opted-in images (skipping links) and strip the `!` marker.
    const opted: Array<{
      token: Token;
      src: string;
      authorId: string | undefined;
      caption: Token[] | undefined;
    }> = [];
    for (const [index, block] of state.tokens.entries()) {
      if (block.type !== "inline" || !block.children) continue;
      const caption = options.caption
        ? figureCaption(state.tokens, index)
        : undefined;
      const children = block.children;
      let linkDepth = 0;
      let stripped = false;
      let prev: Token | undefined;
      for (const token of children) {
        // Skip images inside a link: a <button> can't nest in an <a>, and the
        // link is the explicit click intent. The marker stays literal.
        if (token.type === "link_open") linkDepth += 1;
        else if (token.type === "link_close") linkDepth -= 1;
        // Opt in with the `!!image` sigil: an image immediately preceded by a
        // boundary `!` (start of its text run or after whitespace, so a
        // sentence ending in "!" before an image isn't a false positive).
        else if (
          linkDepth === 0 &&
          token.type === "image" &&
          prev?.type === "text" &&
          /(?:^|\s)!$/.test(prev.content)
        ) {
          prev.content = prev.content.replace(/!$/, ""); // strip the marker
          stripped = true;
          opted.push({
            token,
            src: token.attrGet("src")?.toString() ?? "",
            authorId: token.attrGet("id")?.toString(),
            caption
          });
        }
        prev = token;
      }
      // Drop any text token the marker emptied, so an image left alone in its
      // paragraph still reads as image-only to plugins like unwrap-images.
      if (stripped) {
        block.children = children.filter(
          (c) => c.type !== "text" || c.content !== ""
        );
      }
    }
    if (opted.length === 0) return;

    // An author `{#id}` names its image's dialog unless the id is already taken, by another element or by an earlier lightbox image with a different src: a taken id is ignored, so every trigger opens a dialog that shows its own image. Without an id of its own an image shares the first one given to its src, else the stable hash.
    const optedTokens = new Set(opted.map(({ token }) => token));
    // id -> the src of the lightbox image that owns it (undefined: another element does).
    const owner = new Map<string, string | undefined>();
    for (const block of state.tokens) {
      for (const token of [block, ...(block.children ?? [])]) {
        const id = token.attrGet("id");
        if (id !== null && !optedTokens.has(token)) {
          owner.set(String(id), undefined);
        }
      }
    }
    const srcToId = new Map<string, string>();
    const named = opted.map(({ src, authorId }) => {
      if (authorId === undefined) return undefined;
      if (owner.has(authorId) && owner.get(authorId) !== src) return undefined;
      owner.set(authorId, src);
      if (!srcToId.has(src)) srcToId.set(src, authorId);
      return authorId;
    });

    // Tag each trigger with its id; collect one dialog image per id.
    const dialogImages = new Map<string, DialogsMeta["images"][number]>();
    for (const [index, { token, src, authorId, caption }] of opted.entries()) {
      const id = named[index] ?? srcToId.get(src) ?? hashId(src);
      if (authorId !== undefined) {
        // the author id names the dialog (or is ignored as taken); drop it from the <img>
        token.attrs = token.attrs?.filter(([key]) => key !== "id") ?? null;
      }
      (token.meta as ImageMeta) = { ...token.meta, lightboxId: id };
      // Repeated images share one dialog, which shows the first caption any of them has.
      const shown = dialogImages.get(id);
      if (shown) {
        shown.caption ??= caption;
      } else {
        dialogImages.set(id, { image: token, caption });
      }
    }

    const token = new state.Token("lightbox_dialogs", "", 0);
    token.block = true;
    token.meta = { images: [...dialogImages.values()] } satisfies DialogsMeta;
    state.tokens.push(token);
  });

  // Each image renders as the inline trigger (a button wrapping the thumbnail). The id can be an author's (whatever an attributes plugin put on the image), so it is escaped like any other attribute value.
  md.renderer.rules.image = (tokens, idx, opts, env, self): string => {
    const img = renderImage(tokens, idx, opts, env, self);
    const id = (tokens[idx]?.meta as ImageMeta | null | undefined)?.lightboxId;
    return id === undefined
      ? img
      : `<button type="button" class="markdown-lightbox-trigger" command="show-modal" commandfor="${md.utils.escapeHtml(id)}">${img}</button>`;
  };

  // The collected dialogs, emitted as a block at the document end.
  md.renderer.rules["lightbox_dialogs"] = (
    tokens,
    idx,
    opts,
    env,
    self
  ): string =>
    ((tokens[idx]?.meta as DialogsMeta | undefined)?.images ?? [])
      .map(({ image, caption }) => {
        const id = md.utils.escapeHtml(
          (image.meta as Required<ImageMeta>).lightboxId
        );
        // The dialog shows the image at full size, so its copy has no `width` or `height`: those size the image on the page, and a host that resizes images from them would shrink the dialog's image too. The token is the trigger's own, already rendered, so its attributes are put back.
        const { attrs } = image;
        image.attrs =
          attrs?.filter(([name]) => name !== "width" && name !== "height") ??
          null;
        const img = renderImage([image], 0, opts, env, self);
        image.attrs = attrs;
        // A caption that renders only HTML whitespace shows nothing, so it gets no `<p>`: this string is written at render time, where squeeze-paragraphs cannot remove an empty one. `lightboxDialog` in `@mirrordown/core` applies the same rule for the other engines.
        const rendered = caption ? self.renderInline(caption, opts, env) : "";
        const text = /^[ \t\n\f\r]*$/.test(rendered)
          ? ""
          : `<p class="markdown-lightbox-caption">${rendered}</p>`;
        return `<dialog id="${id}" class="markdown-lightbox" closedby="any"><button type="button" class="markdown-lightbox-close" command="close" commandfor="${id}" aria-label="Close image">${img}</button>${text}</dialog>`;
      })
      .join("\n");
};
