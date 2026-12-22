import {
  ALERT_ALIASES,
  DEFAULT_TITLE,
  ICONS,
  MARKDOWN_PARAGRAPH,
  createAlertResolver,
  createAttributeReader,
  maskEscaped,
  mergeProperties,
  plainText,
  splitAlertParagraph,
  takeAttributeParagraphs,
  textEscapes,
  unmaskEscaped,
  type AlertOptions,
  type AlertType,
  type PhrasingLike
} from "@mirrordown/core";
import {
  defineMdastPlugin,
  markdownToMdast,
  type MdastPluginInstance,
  type PluginFactoryContext
} from "satteri";

export type { AlertOptions, AlertType };
export { ALERT_ALIASES, DEFAULT_TITLE, ICONS };

type BlockquoteVisitor = NonNullable<MdastPluginInstance["blockquote"]>;

// An attribute block as Sätteri reads one after text: the properties it gives the paragraph, if all of it is one.
const readAttributes = createAttributeReader(markdownToMdast);

// An alert's `[!` in the source, or with its `!` escaped or a character reference in it: those make a plain quote, but a text node an earlier plugin wrote again no longer says so.
const MAYBE_ALERT = /\[\\?!|&(?:#0*91|#x0*5b|lsqb|lbrack|#0*33|#x0*21|excl);/i;

// A line that starts with an attribute block, after the markers and indentation of the containers it is in.
const BLOCK_LINE = /^[ \t>]*\{/m;

// hast properties, as the parser writes them in `data.hProperties`.
type Properties = Parameters<typeof mergeProperties>[1];

// The properties the parser gave a node, if any.
const propertiesOf = (
  node: { data?: unknown } | undefined
): Properties | undefined => {
  const data = node?.data;
  return typeof data === "object" &&
    data !== null &&
    "hProperties" in data &&
    typeof data.hProperties === "object" &&
    data.hProperties !== null
    ? // What the parser wrote there: hast properties.
      { ...data.hProperties }
    : undefined;
};

// The title nodes without the attribute block that ends them, and that block's properties. The parser leaves a block in the middle of a paragraph as text, and the title line is followed by the body. An escaped brace opens nothing.
const titleBlock = <N extends PhrasingLike>(
  nodes: N[],
  source: string
): { nodes: N[]; properties: Properties } | undefined => {
  const last = nodes.at(-1);
  if (last?.type !== "text" || last.value === undefined) return undefined;
  const masked = maskEscaped(last.value, textEscapes(last, source));
  const open = masked.lastIndexOf("{");
  const block = open === -1 ? "" : masked.slice(open).trimEnd();
  const properties =
    block !== "" && unmaskEscaped(block) === block
      ? readAttributes(block)
      : undefined;
  if (!properties) return undefined;
  // Masking changes lengths, so the rest is cut from the masked text.
  const rest = unmaskEscaped(masked.slice(0, open)).trimEnd();
  return {
    nodes: [...nodes.slice(0, -1), ...(rest ? [{ ...last, value: rest }] : [])],
    properties
  };
};

// Properties an author gave an element the plugin builds: classes join its own, other attributes follow its own.
const withAuthor = (
  own: Record<string, unknown> & { className: string[] },
  author: Properties | undefined
): Record<string, unknown> => {
  if (!author) return own;
  const { className, ...attributes } = author;
  return {
    ...own,
    className: [
      ...own.className,
      ...(Array.isArray(className) ? className : [])
    ],
    ...attributes
  };
};

/**
 * The plugin's definition: only the keys it defines, with a synchronous visitor, so `markdownToHtml` returns its result directly.
 */
export interface GithubAlertsPlugin {
  name: string;
  options: { position: boolean };
  blockquote: (...args: Parameters<BlockquoteVisitor>) => void;
}

/**
 * Sätteri plugin for GitHub-style alerts/admonitions (`> [!NOTE]`, `> [!WARNING]`, …). Sätteri has no mdast→hast handler hook, so an alert blockquote becomes custom nodes that render through `hName`/`hProperties`; the marker-line rule and option handling are shared with the markdown-it and remark plugins through `@mirrordown/core`.
 */
export const satteriGithubAlerts =
  (
    options: AlertOptions = {}
  ): ((ctx: PluginFactoryContext) => GithubAlertsPlugin | null) =>
  ({ source, features }) => {
    // A document without a marker has no quote visited.
    if (!MAYBE_ALERT.test(source)) return null;
    // Sätteri reads attribute blocks before plugins run, when the document's features turn them on.
    const attributes = features.attributes === true;
    const blockLine = BLOCK_LINE.test(source);
    const { resolve, titleFor, iconFor, containerClass } =
      createAlertResolver(options);
    return defineMdastPlugin({
      name: "github-alerts",
      // Positions and the source tell an escaped marker (`\[!NOTE]`) from a real one.
      options: { position: true },
      blockquote(node, ctx) {
        // An alert's marker opens the text of the quote's first paragraph, which opens the quote's text. Sätteri gives that text without building the quote's nodes, so most quotes are passed over before their children are read.
        if (!ctx.textContent(node).trimStart().startsWith(`[!`)) return;
        const [first, ...rest] = node.children;
        if (first?.type !== "paragraph") return;
        const alert = splitAlertParagraph(first.children, source);
        if (!alert) return;
        const type = resolve(alert.keyword);
        if (!type) return;

        // A block that ends the title line is the title's, as the attrs plugins of the other engines give it. With no body, the parser has read it off the end of the paragraph, unless it was written on a line of its own after the marker line: the paragraph then ends further down than its text.
        let { titleNodes } = alert;
        let titleProperties: Properties | undefined;
        if (attributes && alert.bodyNodes.length > 0) {
          const taken = titleBlock(titleNodes, source);
          if (taken) {
            titleNodes = taken.nodes;
            titleProperties = taken.properties;
          }
        } else if (attributes) {
          const textEnd = first.children.at(-1)?.position?.end.line;
          const end = first.position?.end.line;
          if (textEnd !== undefined && end !== undefined && end === textEnd) {
            titleProperties = propertiesOf(first);
          }
        }
        const titleText = plainText(titleNodes).trim();

        const title = titleText || titleFor(type);
        const icon = iconFor(type);
        const titleNode = {
          type: "alertTitle",
          data: {
            hName: alert.fold ? "summary" : "p",
            hProperties: withAuthor(
              {
                className: [`${containerClass}-title`],
                // markdown-it and remark label a title by its text without the spaces around it, which a default title can have; one that is only spaces keeps them.
                ariaLabel: title.trim() || title,
                [MARKDOWN_PARAGRAPH]: false
              },
              titleProperties
            )
          },
          children: [
            ...(icon ? [{ type: "html", value: icon }] : []),
            // A title without plain text (an image with no alt) is still the title; the default one then only labels it.
            ...(titleNodes.length > 0
              ? titleNodes
              : [{ type: "text", value: title }])
          ]
        };
        const body =
          alert.bodyNodes.length > 0
            ? [{ ...first, children: alert.bodyNodes }, ...rest]
            : rest;

        // Sätteri reads attribute blocks while it parses, and has put one written for the blockquote (on a line after it, without its `>`) on the node this one replaces: the alert keeps them, as it does in the other engines. A block in a paragraph of its own after a blank line is the alert's too, after those.
        // Finding that paragraph reads every sibling, so they are read only in a document with a line that starts with a block. Where the quote ends is not asked: its position can be stale after another plugin.
        const index = blockLine ? ctx.indexOf(node) : undefined;
        const following =
          index === undefined
            ? undefined
            : takeAttributeParagraphs(
                ctx.parent(node).children,
                index,
                (paragraph) => {
                  ctx.removeNode(paragraph);
                }
              );
        const { className, ...written } = following
          ? mergeProperties(propertiesOf(node), following)
          : (propertiesOf(node) ?? {});
        ctx.replaceNode(node, {
          type: "alert",
          data: {
            hName: alert.fold ? "details" : "div",
            hProperties: {
              className: [
                containerClass,
                ...(Array.isArray(className) ? className : [])
              ],
              dataAlert: type,
              ...(alert.metadata ? { dataAlertMetadata: alert.metadata } : {}),
              ...(alert.fold === "+" ? { open: true } : {}),
              ...written
            }
          },
          children: [titleNode, ...body]
        });
      }
    });
  };
