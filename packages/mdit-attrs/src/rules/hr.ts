import type { DelimiterConfig } from "../types.js";
import { addAttrs, getDelimiterChecker } from "../helper/index.js";
import type { AttrRule } from "./types.js";

export const createHrRule = (options: DelimiterConfig): AttrRule => {
  const check = getDelimiterChecker(options.left, options.right);

  return {
    name: "hr attributes",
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
        shift: -2,
        type: "hr"
      }
    ],
    transform(tokens, index, _position, _range, doc) {
      const inline = tokens[index];
      const textChild = inline.children![0];
      const content = textChild.content.trim();
      const range = check(content, "only")!;

      const hr = tokens[doc.back(index, 2)];
      addAttrs(hr, content, range, options.allowed);

      // Remove paragraph_open + inline + paragraph_close
      doc.remove(index - 1, 3);
    }
  };
};
