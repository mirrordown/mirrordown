import { describe, expect, it } from "vite-plus/test";
import { unified } from "unified";
import { VFile } from "vfile";
import { remarkMark } from "../../packages/remd-mark/src";
import { GROWTH_CHECK } from "../utils/hostile.js";

const transform = unified().use(remarkMark);

// One paragraph of highlights, as remark-parse reads it, run through the plugin.
const run = (value: string): number => {
  const position = {
    start: { line: 1, column: 1, offset: 0 },
    end: { line: 1, column: value.length + 1, offset: value.length }
  };
  const started = performance.now();
  transform.runSync(
    {
      type: "root",
      children: [
        {
          type: "paragraph",
          children: [{ type: "text", value, position }],
          position
        }
      ]
    },
    new VFile(value)
  );
  return performance.now() - started;
};

// The place of a node is read from an index of the document's lines, kept for the last document asked about. A document rendered again from a string of its own is equal to that one and not the same object, so telling the two apart reads all of both: that must happen once, not for every node placed.
const again = (count: number): number => {
  const copy = () => "a ==b== ".repeat(count);
  run(copy());
  return Math.min(run(copy()), run(copy()), run(copy()));
};

describe("mark: a document rendered again from an equal string", () => {
  it("is read in linear time", GROWTH_CHECK, () => {
    expect(again(40_000) / again(10_000)).toBeLessThan(8);
  });
});
