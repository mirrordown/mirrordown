import {
  carryEscapes,
  createAbbreviationScan,
  cutDefinitionLines,
  paragraphRange,
  parseAbbreviations,
  textEscapes
} from "@mirrordown/core";
import {
  defineMdastPlugin,
  type MdastPluginInstance,
  type MdastTarget,
  type PluginFactoryContext
} from "satteri";

type TextVisitor = NonNullable<MdastPluginInstance["text"]>;
type BeforeHook = NonNullable<MdastPluginInstance["before"]>;

/**
 * The plugin's definition: only the keys it defines, with synchronous visitors, so `markdownToHtml` returns its result directly.
 */
export interface AbbrPlugin {
  name: string;
  options: { position: boolean };
  before: (...args: Parameters<BeforeHook>) => void;
  text: (...args: Parameters<TextVisitor>) => void;
}

// A definition line's `*[` and `]:`, as the characters themselves, either bracket escaped, or a character reference to any of them. A document without both on one line, in that order, defines nothing, and no node of it is read. Most have no first half at all, so the whole source is searched for one before its lines are; each line is then searched twice, with no pattern that restarts within it.
const DEFINITION_START =
  /(?:\*|&(?:ast|midast|#0*42|#x0*2a);?)(?:\\?\[|&(?:lsqb|lbrack|#0*91|#x0*5b);?)/i;
const DEFINITION_END =
  /(?:\\?\]|&(?:rsqb|rbrack|#0*93|#x0*5d);?)(?::|&(?:colon|#0*58|#x0*3a);?)/i;
const mayDefine = (source: string): boolean =>
  DEFINITION_START.test(source) &&
  source.split(/\r\n|\r|\n/).some((line) => {
    const at = line.search(DEFINITION_START);
    return at !== -1 && DEFINITION_END.test(line.slice(at));
  });

/**
 * Sätteri plugin for abbreviations: a paragraph of `*[term]: definition` lines defines them (and is removed), and each defined term elsewhere renders as `<abbr title="definition">`. The definition and term rules are shared with the remark plugin through `@mirrordown/core`, and follow the markdown-it plugin's.
 */
export const satteriAbbr =
  (): ((ctx: PluginFactoryContext) => AbbrPlugin | null) =>
  ({ source }) => {
    if (!mayDefine(source)) return null;
    let scan: ReturnType<typeof createAbbreviationScan> | undefined;
    return defineMdastPlugin({
      name: `abbr`,
      // Positions give a definition paragraph its source, and let the pieces of a split text node keep which characters were escaped.
      options: { position: true },
      // Definitions can follow their uses, so they are all collected before any text is visited.
      before(root, ctx) {
        const abbreviations = new Map<string, string>();
        const define = (definitions: Array<[string, string]>): void => {
          // The first definition of a term wins.
          for (const [term, title] of definitions) {
            if (!abbreviations.has(term)) abbreviations.set(term, title);
          }
        };
        const walk = (node: MdastTarget): void => {
          if (!(`children` in node)) return;
          if (node.type === `paragraph`) {
            const children = node.children as readonly MdastTarget[];
            // A paragraph another plugin built (an alert's body, the paragraph after a step's header) may have only its nodes' positions, or only lines.
            const range = paragraphRange(node, source);
            if (!range) {
              // Without a position there is no source: a paragraph of definition lines only is read from its text.
              const [only] = children;
              const definitions = parseAbbreviations(
                children.length === 1 &&
                  only?.type === `text` &&
                  typeof only.value === `string`
                  ? only.value
                  : undefined
              );
              if (definitions) {
                define(definitions);
                ctx.removeNode(node);
              }
              return;
            }
            // Which characters of a text node were escaped, read once for all the pieces cut from it.
            const escaped = new Map<MdastTarget, Set<number>>();
            const escapesOf = (text: MdastTarget): Set<number> => {
              let found = escaped.get(text);
              if (!found) {
                found = textEscapes(text, source);
                escaped.set(text, found);
              }
              return found;
            };
            // A definition is read from its source line, as markdown-it reads it, so inline syntax in a title does not make the line text, and a line of a paragraph can be one: it is cut out, and the lines around it stay as paragraphs of their own.
            const cut = cutDefinitionLines(
              children,
              source,
              range.start,
              range.end,
              (piece): MdastTarget => {
                const text = {
                  type: `text` as const,
                  value: piece.value,
                  ...(piece.position ? { position: piece.position } : {})
                };
                carryEscapes(text, escapesOf(piece.node), piece.from);
                return text;
              }
            );
            if (!cut) return;
            define(cut.definitions);
            if (cut.parts.length === 0) ctx.removeNode(node);
            else {
              ctx.replaceNode(
                node,
                // What an attribute block gave the paragraph goes with the part that ends it, where the block was written.
                // Each part is placed from its first line to its last, as recognition by lines (caption) reads it.
                cut.parts.map((part, at): MdastTarget => {
                  const from = part.find((child) => child.position)?.position
                    ?.start;
                  const to = part.findLast((child) => child.position)?.position
                    ?.end;
                  return {
                    type: `paragraph`,
                    ...(at === cut.parts.length - 1 && cut.keepsEnd && node.data
                      ? { data: node.data }
                      : {}),
                    ...(from && to
                      ? { position: { start: from, end: to } }
                      : {}),
                    children: part
                  };
                })
              );
            }
            return;
          }
          node.children.forEach(walk);
        };
        walk(root);
        scan =
          abbreviations.size > 0
            ? createAbbreviationScan(abbreviations)
            : undefined;
      },
      text(node, ctx) {
        const parts = scan?.(node.value);
        if (!parts) return;
        // The pieces have no source position, so each keeps a record of which of its characters were escaped: a span plugin that runs later still tells `\==` from `==`.
        const escaped = textEscapes(node, source);
        let offset = 0;
        ctx.replaceNode(
          node,
          parts.map((part): MdastTarget => {
            const text = {
              type: `text` as const,
              value: `text` in part ? part.text : part.term
            };
            carryEscapes(text, escaped, offset);
            offset += text.value.length;
            return `text` in part
              ? text
              : {
                  type: `abbr`,
                  data: { hName: `abbr`, hProperties: { title: part.title } },
                  children: [text]
                };
          })
        );
      }
    });
  };
