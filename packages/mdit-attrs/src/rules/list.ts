import type { DelimiterConfig } from "../types.js";
import {
  addAttrs,
  dropEmptyTail,
  getDelimiterChecker
} from "../helper/index.js";
import type { AttrRule } from "./types.js";

export const createListRules = (options: DelimiterConfig): AttrRule[] => {
  const check = getDelimiterChecker(options.left, options.right);

  // Rule 1: attrs at end of a list item inline  "- item{.red}"
  // Structure: list_item_open(-2) paragraph_open(-1) inline(0)
  const listItemEnd: AttrRule = {
    name: "list item end",
    tests: [
      {
        shift: 0,
        type: "inline",
        children: [
          {
            index: -1,
            // Only literal text can end in an attribute block: an image's `content` is its alt text, a code span's is its code.
            type: "text",
            content: (content: string) => check(content.trim(), "end") !== null
          }
        ]
      },
      {
        shift: -1,
        type: "paragraph_open"
      },
      {
        shift: -2,
        type: "list_item_open"
      }
    ],
    transform(tokens, index) {
      const inline = tokens[index];
      const children = inline.children!;
      const lastChild = children.at(-1)!;
      const content = lastChild.content.trimEnd();
      const range = check(content, "end")!;

      const listItemOpen = tokens[index - 2];
      addAttrs(listItemOpen, content, range, options.allowed);

      const attrStart = content.lastIndexOf(options.left, range[0] - 1);
      lastChild.content = content.slice(0, attrStart).trimEnd();
      dropEmptyTail(children);
    }
  };

  // Rule 1b (generic): attrs at end of a custom item title inline
  // Matches when the open token two before the inline has meta.attrsRole === "containerItem"
  // and the token one before has meta.attrsItemTitle === true.
  // Third-party plugins opt in by setting these meta fields on their tokens.
  const customItemEnd: AttrRule = {
    name: "custom item end",
    tests: [
      {
        shift: 0,
        type: "inline",
        children: [
          {
            index: -1,
            // Only literal text can end in an attribute block: an image's `content` is its alt text, a code span's is its code.
            type: "text",
            content: (content: string) => check(content.trim(), "end") !== null
          }
        ]
      },
      {
        shift: -1,
        meta: (m) => m?.attrsItemTitle === true
      },
      {
        shift: -2,
        meta: (m) => m?.attrsRole === "containerItem"
      }
    ],
    transform(tokens, index) {
      const inline = tokens[index];
      const children = inline.children!;
      const lastChild = children.at(-1)!;
      const content = lastChild.content.trimEnd();
      const range = check(content, "end")!;

      const itemOpen = tokens[index - 2];
      addAttrs(itemOpen, content, range, options.allowed);

      const attrStart = content.lastIndexOf(options.left, range[0] - 1);
      lastChild.content = content.slice(0, attrStart).trimEnd();
      if (lastChild.content === "" && children.length > 1) children.pop();
    }
  };

  // Rule 1c (direct): attrs at end of a custom item inline where the open token
  // itself carries both attrsRole === "containerItem" AND attrsItemTitle === true.
  // Matches dt_open → inline (no intermediate title token).
  const customItemEndDirect: AttrRule = {
    name: "custom item end direct",
    tests: [
      {
        shift: 0,
        type: "inline",
        children: [
          {
            index: -1,
            // Only literal text can end in an attribute block: an image's `content` is its alt text, a code span's is its code.
            type: "text",
            content: (content: string) => check(content.trim(), "end") !== null
          }
        ]
      },
      {
        shift: -1,
        meta: (m: Record<string, unknown> | null) =>
          m?.attrsItemTitle === true && m.attrsRole === "containerItem"
      }
    ],
    transform(tokens, index) {
      const inline = tokens[index];
      const children = inline.children!;
      const lastChild = children.at(-1)!;
      const content = lastChild.content.trimEnd();
      const range = check(content, "end")!;

      const itemOpen = tokens[index - 1];
      addAttrs(itemOpen, content, range, options.allowed);

      const attrStart = content.lastIndexOf(options.left, range[0] - 1);
      lastChild.content = content.slice(0, attrStart).trimEnd();
      if (lastChild.content === "" && children.length > 1) children.pop();
    }
  };

  // Rule 2: attrs on own paragraph after bullet/ordered list close → apply to list
  // Structure: bullet_list_close(-2) paragraph_open(-1) inline(0) paragraph_close(+1)
  const listAttr: AttrRule = {
    name: "list attributes",
    tests: [
      {
        shift: 0,
        type: "inline",
        // The paragraph is the block and nothing else: one followed by more text on the next line is that text's paragraph.
        children: [
          {
            index: 0,
            type: "text",
            content: (content: string) => check(content.trim(), "only") !== null
          },
          {
            index: -1,
            type: "text",
            content: (content: string) => check(content.trim(), "only") !== null
          }
        ]
      },
      {
        shift: -1,
        type: "paragraph_open"
      },
      {
        shift: -2,
        type: (t: string) =>
          t === "bullet_list_close" || t === "ordered_list_close"
      }
    ],
    transform(tokens, index, _position, _range, doc) {
      const inline = tokens[index];
      const children = inline.children!;
      const textChild = children[0];
      const content = textChild.content.trim();
      const range = check(content, "only")!;

      // Find the matching list_open for the close token before the paragraph
      const closeIdx = doc.back(index, 2);
      const closeToken = tokens[closeIdx];
      const openType = closeToken.type.replace("_close", "_open");

      let depth = 1;
      let listOpenIdx = -1;
      for (let i = closeIdx - 1; i >= 0; i--) {
        const t = tokens[i];
        if (t.type === closeToken.type) depth++;
        else if (t.type === openType) {
          depth--;
          if (depth === 0) {
            listOpenIdx = i;
            break;
          }
        }
      }

      if (listOpenIdx === -1) return;
      addAttrs(tokens[listOpenIdx], content, range, options.allowed);

      // Remove paragraph_open + inline + paragraph_close
      doc.remove(index - 1, 3);
    }
  };

  // Rule 2b (generic): attrs on own paragraph after a custom container close → apply to container open
  // Matches when the close token two before the paragraph has meta.attrsRole === "container".
  // Third-party plugins opt in by setting meta.attrsRole = "container" on their open/close tokens.
  const customListAttr: AttrRule = {
    name: "custom list attributes",
    tests: [
      {
        shift: 0,
        type: "inline",
        // The paragraph is the block and nothing else: one followed by more text on the next line is that text's paragraph.
        children: [
          {
            index: 0,
            type: "text",
            content: (content: string) => check(content.trim(), "only") !== null
          },
          {
            index: -1,
            type: "text",
            content: (content: string) => check(content.trim(), "only") !== null
          }
        ]
      },
      {
        shift: -1,
        type: "paragraph_open"
      },
      {
        shift: -2,
        type: (t: string) => t.endsWith("_close"),
        meta: (m) => m?.attrsRole === "container"
      }
    ],
    transform(tokens, index, _position, _range, doc) {
      const inline = tokens[index];
      const children = inline.children!;
      const textChild = children[0];
      const content = textChild.content.trim();
      const range = check(content, "only")!;

      // Walk back to find the matching open token (same type with _open suffix)
      const closeIdx = doc.back(index, 2);
      const closeToken = tokens[closeIdx];
      const openType = closeToken.type.replace("_close", "_open");

      let depth = 1;
      let listOpenIdx = -1;
      for (let i = closeIdx - 1; i >= 0; i--) {
        const t = tokens[i];
        if (t.type === closeToken.type) depth++;
        else if (t.type === openType) {
          depth--;
          if (depth === 0) {
            listOpenIdx = i;
            break;
          }
        }
      }

      if (listOpenIdx === -1) return;
      addAttrs(tokens[listOpenIdx], content, range, options.allowed);

      // Remove paragraph_open + inline + paragraph_close
      doc.remove(index - 1, 3);
    }
  };

  // A block on the line right after a container that ends a blockquote, written without the `>`, is the blockquote's: the line leaves the quote, as a line lazily continuing a paragraph there does (see the softbreak rule), and the container (steps, tabs) took the place of that paragraph. Of several quotes closing there, the outermost the line leaves, which is the one closing right before the paragraph.
  const quotedContainerAttr: AttrRule = {
    name: "quoted container attributes",
    tests: [
      {
        shift: 0,
        type: "inline",
        // The paragraph is the block and nothing else: one followed by more text on the next line is that text's paragraph.
        children: [
          {
            index: 0,
            type: "text",
            content: (content: string) => check(content.trim(), "only") !== null
          },
          {
            index: -1,
            type: "text",
            content: (content: string) => check(content.trim(), "only") !== null
          }
        ]
      },
      {
        shift: -1,
        type: "paragraph_open"
      },
      {
        shift: -2,
        type: "blockquote_close"
      }
    ],
    transform(tokens, index, _position, _range, doc) {
      const inline = tokens[index];
      const paragraph = tokens[doc.back(index, 1)];
      const content = inline.children![0].content.trim();
      const range = check(content, "only")!;

      // The paragraph's lines are those of the panel it is tokenized from, if it is in one.
      let source = doc.src;
      for (
        let token = doc.parent(paragraph);
        token;
        token = doc.parent(token)
      ) {
        const meta: unknown = token.meta;
        if (
          typeof meta === "object" &&
          meta !== null &&
          "attrsSource" in meta &&
          typeof meta.attrsSource === "string"
        ) {
          source = meta.attrsSource;
          break;
        }
      }
      // After a blank line, in the quote (only its `>` markers) or out of it, the quote had ended before the line: the block is a paragraph's of its own.
      const line = paragraph.map?.[0];
      if (!line || /^[ \t>]*\r?$/.test(doc.lines(source)[line - 1] ?? "")) {
        return;
      }

      // Past the quotes closing there, the container they end in.
      const quoteClose = doc.back(index, 2);
      let at = quoteClose;
      while (at >= 0 && tokens[at].type === "blockquote_close") {
        at = doc.back(at, 1);
      }
      const meta: unknown = at >= 0 ? tokens[at].meta : undefined;
      if (
        tokens[at]?.nesting !== -1 ||
        typeof meta !== "object" ||
        meta === null ||
        !("attrsRole" in meta) ||
        meta.attrsRole !== "container"
      ) {
        return;
      }

      // The blockquote that closes right before the paragraph.
      let depth = 1;
      for (let i = quoteClose - 1; i >= 0; i--) {
        if (tokens[i].type === "blockquote_close") depth++;
        else if (tokens[i].type === "blockquote_open" && --depth === 0) {
          addAttrs(tokens[i], content, range, options.allowed);
          doc.remove(index - 1, 3);
          return;
        }
      }
    }
  };

  return [
    listItemEnd,
    customItemEnd,
    customItemEndDirect,
    listAttr,
    customListAttr,
    quotedContainerAttr
  ];
};
