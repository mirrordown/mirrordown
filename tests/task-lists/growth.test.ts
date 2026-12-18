import { describe, expect, it } from "vite-plus/test";
import { engines } from "../presets/engines.js";
import { GROWTH_CHECK } from "../utils/hostile.js";

const timed = (run: () => void): number => {
  const started = performance.now();
  run();
  return performance.now() - started;
};
// The fastest of three runs: a pause for garbage collection only ever makes one slower.
const fastest = (run: () => void): number =>
  Math.min(timed(run), timed(run), timed(run));

// A list of task items whose text after the box reads like a step's or a tab's header: steps and tabs read where the item's line starts (the box) for each item, so an item must cost the same however long the list is.
const list = (items: number): string =>
  "- [x] @1. Step\n- [ ] % Tab\n".repeat(items / 2);

describe.each(engines)(
  "task lists: header-like items are passed over in linear time (%s)",
  (_engine, make) => {
    const render = make({ slug: false, autolinkHeadings: false });

    it("in a long list", GROWTH_CHECK, () => {
      expect(
        fastest(() => render(list(4000))) / fastest(() => render(list(1000)))
      ).toBeLessThan(8);
    });
  }
);
