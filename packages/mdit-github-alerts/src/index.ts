// Defensive optional chains on array[i] accesses are kept.
/* oxlint-disable typescript/no-unnecessary-condition */
import type { PluginWithOptions, Token } from "@mirrordown/core/markdown-it";
import {
  ALERT_ALIASES,
  DEFAULT_TITLE,
  ICONS,
  createAlertResolver,
  matchAlertMarker,
  type AlertOptions,
  type AlertType
} from "@mirrordown/core";

export type { AlertOptions, AlertType };
export { ALERT_ALIASES, DEFAULT_TITLE, ICONS };

const isLineBreak = (type: string): boolean =>
  type === "softbreak" || type === "hardbreak";

// Plain text of inline tokens, for the title's aria-label: text, inline code
// and image alt count; raw HTML does not. (markdown-it's renderInlineAsText
// skips inline code.) An escaped character or a character reference is a
// `text_special` token until `text_join` runs, and a soft break inside
// emphasis is the line ending the other engines keep in the text.
const plainText = (tokens: Token[]): string =>
  tokens
    .map((t) =>
      t.type === "text" || t.type === "text_special" || t.type === "code_inline"
        ? t.content
        : t.type === "softbreak"
          ? "\n"
          : t.type === "image" && t.children
            ? plainText(t.children)
            : ""
    )
    .join("");

/** markdown-it plugin for GitHub-style alerts/admonitions (`> [!NOTE]`, `> [!WARNING]`, …). */
export const githubAlerts: PluginWithOptions<AlertOptions> = (
  md,
  options = {}
) => {
  // Keyword, title and icon resolution is shared with every engine.
  const { resolve, titleFor, iconFor, containerClass } =
    createAlertResolver(options);

  // markdown-it renders every attribute as `name="value"`; emit the boolean
  // `open` bare, as hast does, so both engines produce the same HTML.
  const renderDetailsOpen = md.renderer.rules["details_open"];
  md.renderer.rules["details_open"] = (
    tokens,
    idx,
    opts,
    env,
    self
  ): string => {
    const html = renderDetailsOpen
      ? renderDetailsOpen(tokens, idx, opts, env, self)
      : self.renderToken(tokens, idx, opts);
    return tokens[idx].meta?.githubAlert
      ? html.replace(' open=""', " open")
      : html;
  };

  md.core.ruler.after("inline", "github_alerts", (state) => {
    const { tokens } = state;

    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type !== "blockquote_open") continue;

      // Find the matching blockquote_close
      let closeIdx = i + 1;
      for (let depth = 1; depth > 0; closeIdx++) {
        const t = tokens[closeIdx].type;
        if (t === "blockquote_open") depth++;
        else if (t === "blockquote_close") depth--;
      }
      closeIdx--; // points at blockquote_close

      // The first inline token inside the blockquote holds the first line. Only a paragraph opens an alert: a heading that starts with a marker stays a heading in a blockquote.
      const firstInline = tokens[i + 2];
      if (
        tokens[i + 1]?.type !== "paragraph_open" ||
        firstInline?.type !== "inline" ||
        !firstInline.children
      ) {
        continue;
      }

      // Check first child text token for the [!TYPE] marker
      const firstChild = firstInline.children[0];
      if (firstChild?.type !== "text") continue;

      // The marker's grammar is shared with every engine.
      const marker = matchAlertMarker(firstChild.content.trimStart());
      if (!marker) continue;
      // A title needs whitespace before it. When the marker ends its text token, what follows on the line (formatting, an escaped character, a character reference) is written straight against the bracket, and the quote stays a quote.
      const afterText = firstInline.children[1];
      if (
        marker.length === firstChild.content.trimStart().length &&
        afterText !== undefined &&
        !isLineBreak(afterText.type)
      ) {
        continue;
      }

      const type = resolve(marker.keyword);
      if (!type) continue;

      const isFoldable = marker.fold !== undefined;

      // The first line is the marker plus an optional title (inline content,
      // formatting included); everything after the first line break, soft or
      // hard, is the body. A break inside inline markup (emphasis, a link)
      // doesn't end the line, as remark and Sätteri keep such content
      // together, and cutting there would split the element in two.
      const children = firstInline.children;
      let lineEnd = children.length;
      let depth = 0;
      for (const [index, child] of children.entries()) {
        depth += child.nesting;
        if (depth > 0 || !isLineBreak(child.type)) continue;
        lineEnd = index;
        break;
      }
      const afterMarker = firstChild.content.trimStart().slice(marker.length);
      firstChild.content = afterMarker.trimStart();
      const titleTokens = children
        .slice(0, lineEnd)
        .filter((t) => t.type !== "text" || t.content !== "");
      const lastTitle = titleTokens.at(-1);
      if (lastTitle?.type === "text") {
        lastTitle.content = lastTitle.content.trimEnd();
      }
      const titleText = plainText(titleTokens).trim();

      const body = children.slice(lineEnd + 1);
      if (body.length > 0) {
        firstInline.children = body;
        // `attrsLineStart` tells mdit-attrs the body starts a line of its own, after the line break taken off with the title: a block that is all of it is on a line of its own, and placed as one.
        firstInline.meta = { ...firstInline.meta, attrsLineStart: true };
      } else {
        tokens.splice(i + 1, 3);
        closeIdx -= 3;
      }

      const title = titleText || titleFor(type);

      // Build title element (p normally, summary when foldable)
      const titleTag = isFoldable ? "summary" : "p";
      const titleOpen = new state.Token(`${titleTag}_open`, titleTag, 1);
      titleOpen.attrSet("class", `${containerClass}-title`);
      titleOpen.attrSet("aria-label", title);
      // The label rule below finds the title by this, and falls back on the type's own title.
      titleOpen.meta = { githubAlertTitle: titleFor(type) };

      // SVG emitted as html_inline renders verbatim without requiring html:true
      const iconSvg = iconFor(type);
      const iconToken = new state.Token("html_inline", "", 0);
      iconToken.content = iconSvg;
      iconToken.meta = { githubAlertIcon: true };
      const defaultTitle = new state.Token("text", "", 0);
      defaultTitle.content = title;
      const titleInline = new state.Token("inline", "", 0);
      titleInline.children = [
        ...(iconSvg ? [iconToken] : []),
        // A title without plain text (an image with no alt) is still the title; the default one then only labels it.
        ...(titleTokens.length > 0 ? titleTokens : [defaultTitle])
      ];

      const titleClose = new state.Token(`${titleTag}_close`, titleTag, -1);

      // Replace blockquote_open/close with div (or details when foldable)
      const containerTag = isFoldable ? "details" : "div";
      const containerOpen = new state.Token(
        `${containerTag}_open`,
        containerTag,
        1
      );
      containerOpen.attrSet("class", containerClass);
      containerOpen.attrSet("data-alert", type);
      if (marker.metadata) {
        containerOpen.attrSet("data-alert-metadata", marker.metadata);
      }
      if (marker.fold === "+") containerOpen.attrSet("open", "");
      containerOpen.map = tokens[i].map;
      containerOpen.block = true;
      // `attrsQuote` tells mdit-attrs the container's lines still carry a blockquote's `>`, so an attribute line written after the alert without one is the alert's.
      containerOpen.meta = {
        attrsRole: "container",
        attrsQuote: true,
        githubAlert: true
      };

      const containerClose = new state.Token(
        `${containerTag}_close`,
        containerTag,
        -1
      );
      containerClose.block = true;
      containerClose.meta = { attrsRole: "container" };

      // Nest the new tokens at the blockquote's level, as markdown-it's own would be, so plugins that walk tokens by level read the alert's structure.
      const level = tokens[i].level;
      containerOpen.level = level;
      containerClose.level = level;
      titleOpen.level = level + 1;
      titleClose.level = level + 1;
      titleInline.level = level + 2;

      tokens.splice(i, 1, containerOpen, titleOpen, titleInline, titleClose);
      closeIdx += 3; // 3 tokens inserted before closeIdx
      tokens.splice(closeIdx, 1, containerClose);
    }
  });

  // The label is the title's plain text, and the title can change after it is built: mdit-attrs takes an attribute block off it (`*Title*{.x}`), which a screen reader must not read out, and can leave it empty, where the type's own title goes back in. mdit-attrs runs right before `linkify` whichever plugin is added first, so this runs right after it.
  md.core.ruler.after("linkify", "github_alerts_label", (state) => {
    for (const [index, token] of state.tokens.entries()) {
      const fallback: unknown = token.meta?.githubAlertTitle;
      const inline = state.tokens[index + 1];
      if (typeof fallback !== "string" || !inline?.children) continue;
      const icon = inline.children.filter((t) => t.meta?.githubAlertIcon);
      const content = inline.children.filter(
        (t) =>
          !t.meta?.githubAlertIcon && (t.type !== "text" || t.content !== "")
      );
      if (content.length === 0) {
        const text = new state.Token("text", "", 0);
        text.content = fallback;
        inline.children = [...icon, text];
      }
      token.attrSet(
        "aria-label",
        plainText(inline.children).trim() || fallback
      );
    }
  });
};
