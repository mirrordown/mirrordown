// Attribute blocks on the nodes Sätteri builds itself and no Mirrordown plugin owns: definition lists, superscripts and subscripts. Sätteri reads attribute blocks while it parses and gives none to these, where the attrs plugins of markdown-it and remark do once the elements exist. The preset adds this plugin when attribute blocks are on, so a document reads the same in every engine; without the preset, these keep Sätteri's own behaviour.
import {
  claimTrailingAttributes,
  createAttributeReader,
  leadingAttributes,
  maskEscaped,
  mergeProperties,
  takeAttributeParagraphs,
  textEscapes,
  unmaskEscaped
} from "@mirrordown/core";
import {
  defineMdastPlugin,
  markdownToMdast,
  type MdastPluginInstance,
  type PluginFactoryContext
} from "satteri";

type DescriptionListVisitor = NonNullable<
  MdastPluginInstance["descriptionList"]
>;
type SuperscriptVisitor = NonNullable<MdastPluginInstance["superscript"]>;
type SubscriptVisitor = NonNullable<MdastPluginInstance["subscript"]>;

/** The plugin's definition: only the keys it defines, with synchronous visitors, so `markdownToHtml` returns its result directly. */
export interface BuiltinAttributesPlugin {
  name: string;
  options: { position: boolean };
  descriptionList: (...args: Parameters<DescriptionListVisitor>) => void;
  superscript: (...args: Parameters<SuperscriptVisitor>) => void;
  subscript: (...args: Parameters<SubscriptVisitor>) => void;
}

// hast properties, as the parser writes them in `data.hProperties`.
type Properties = Parameters<typeof mergeProperties>[1];

// An attribute block as Sätteri reads one after text: the properties it gives the paragraph, if all of it is one.
const readAttributes = createAttributeReader(markdownToMdast);

// The properties a node renders with, if any.
const propertiesOf = (node: { data?: unknown }): Properties | undefined => {
  const { data } = node;
  return typeof data === `object` && data !== null && `hProperties` in data
    ? // What the parser or a plugin wrote there: hast properties.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      (data.hProperties as Properties | undefined)
    : undefined;
};

/** Gives Sätteri's definition lists, superscripts and subscripts the attribute blocks written for them. */
export const satteriBuiltinAttributes =
  (): ((ctx: PluginFactoryContext) => BuiltinAttributesPlugin) =>
  ({ source }) => {
    // A superscript or subscript takes the blocks written right after it: those in the middle of its paragraph, which the parser left as the text after it, and one that ends the paragraph, which the parser gave to the paragraph or to the block holding it.
    const script = (
      ...[node, ctx]:
        | Parameters<SuperscriptVisitor>
        | Parameters<SubscriptVisitor>
    ): void => {
      const parent = ctx.parent(node);
      const index = ctx.indexOf(node);
      if (!parent || index === undefined) return;
      const next = parent.children[index + 1];
      let properties: Properties | undefined;
      // Whether nothing follows the node once the blocks after it are taken: `x^2^{.k}{#i}` leaves the parser's block on the paragraph.
      let last = index === parent.children.length - 1;
      if (next?.type === `text`) {
        // In a table cell, however far up, `\|` is the table's way to write a pipe and not an escape.
        let inTableCell = false;
        for (
          let ancestor: typeof parent | undefined = parent;
          ancestor && !inTableCell;
          ancestor = ctx.parent(ancestor)
        ) {
          inTableCell = ancestor.type === `tableCell`;
        }
        const masked = maskEscaped(
          next.value,
          textEscapes(
            next,
            source,
            parent.type,
            parent.children.length === 1,
            inTableCell
          )
        );
        const taken = leadingAttributes(masked, readAttributes);
        if (!taken) return;
        properties = taken.properties;
        const rest = unmaskEscaped(taken.rest);
        // The blocks hold no escaped character, so they are written as they read, on one line: the rest starts that many characters further on.
        const consumed = next.value.length - rest.length;
        const start = next.position?.start;
        if (rest === ``) {
          last = index + 2 === parent.children.length;
          ctx.removeNode(next);
        } else {
          ctx.replaceNode(next, {
            type: `text`,
            value: rest,
            ...(start && next.position
              ? {
                  position: {
                    start: {
                      line: start.line,
                      column: start.column + consumed,
                      ...(start.offset === undefined
                        ? {}
                        : { offset: start.offset + consumed })
                    },
                    end: next.position.end
                  }
                }
              : {})
          });
        }
      }
      if (last) {
        const from = parent.position?.start.offset;
        const end = parent.position?.end.offset;
        if (from === undefined || end === undefined) return;
        // A term's position ends with its content, before the block the parser took off its line.
        const to =
          parent.type === `descriptionTerm`
            ? (/[^\r\n]*/y.exec(source.slice(end))?.[0].length ?? 0)
            : 0;
        const claimed = claimTrailingAttributes(
          source.slice(from, end + to),
          parent.type,
          [parent, ctx.parent(parent)],
          readAttributes
        );
        if (claimed) {
          ctx.setProperty(claimed.holder, `data`, claimed.data);
          properties = mergeProperties(properties, claimed.properties);
        }
      }
      if (!properties) return;
      ctx.setProperty(node, `data`, {
        ...node.data,
        hProperties: mergeProperties(propertiesOf(node), properties)
      });
    };

    return defineMdastPlugin({
      name: `builtin-attributes`,
      // Positions and the source tell where a block was written, and an escaped brace from a real one.
      options: { position: true },
      // A block in a paragraph of its own after a blank line is the list's, as for any list.
      descriptionList(node, ctx) {
        const parent = ctx.parent(node);
        const index = ctx.indexOf(node);
        if (index === undefined) return;
        const following = takeAttributeParagraphs(
          parent.children,
          index,
          (paragraph) => {
            ctx.removeNode(paragraph);
          }
        );
        if (!following) return;
        ctx.setProperty(node, `data`, {
          ...node.data,
          hProperties: mergeProperties(propertiesOf(node), following)
        });
      },
      superscript: script,
      subscript: script
    });
  };
