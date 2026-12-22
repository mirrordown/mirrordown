import { describe, expect, it } from "vite-plus/test";
import { unified } from "unified";
import remarkParse from "remark-parse";
import { mirrordown as remarkPreset } from "../../packages/preset-remark/src";
import { markdownIt, satteri } from "../presets/engines.js";
import { GROWTH_CHECK } from "../utils/hostile.js";

// Blocks written after the containers the plugins build (alerts, steps, tabs) and after the definition lists, superscripts and subscripts Sätteri builds itself, placed through the presets. Each is taken from where the parser left it: a paragraph after the container, the text after a superscript, a block the parser gave the paragraph. A paragraph removed on the spot moves every later sibling, so a document of many such blocks would take time in the square of their number.
const shapes: { name: string; make: (n: number) => string }[] = [
  {
    name: "alerts, each followed by a block in a paragraph of its own",
    make: (n) => "> [!NOTE]\n> body\n\n{.k}\n\n".repeat(n)
  },
  {
    name: "steps, each followed by a block in a paragraph of its own",
    make: (n) => "@1. A\n> body\n\n{.k}\n\ntext\n\n".repeat(n)
  },
  {
    name: "tabs, each followed by a block in a paragraph of its own",
    make: (n) => "% A\n> a\n\n{.k}\n\ntext\n\n".repeat(n)
  },
  {
    name: "steps in blockquotes, each with a block on the line after, without the `>`",
    make: (n) => "> @1. A\n{.k}\n\n".repeat(n)
  },
  {
    name: "definition lists, each followed by a block in a paragraph of its own",
    make: (n) => "t\n: d\n\n{.k}\n\ntext\n\n".repeat(n)
  },
  {
    name: "superscripts and subscripts, each followed by a block",
    make: (n) => "x^2^{.k} and y~2~{.j} z\n\nx^2^{.k}\n\n".repeat(n)
  }
];

// The fastest of three runs: a pause for garbage collection only ever makes one slower. `prepare` makes each run's input outside the time.
const fastest = <T>(prepare: () => T, run: (input: T) => void): number => {
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    const input = prepare();
    const started = performance.now();
    run(input);
    best = Math.min(best, performance.now() - started);
  }
  return best;
};

// Each timer makes, for a document, a function that prepares one run outside the time and returns it.
type Timer = (input: string) => () => () => void;

const run = (job: () => void): void => {
  job();
};

// remark is timed from a parsed tree: remark-definition-list's parser extension takes longer than linear by itself on many lists (seven seconds for 4,000, fifteen times as long as for 1,000), which says nothing of where blocks go.
const remark = (): Timer => {
  const parser = unified().use(remarkParse).use(remarkPreset().remarkPlugins);
  const transforms = unified().use(remarkPreset().remarkPlugins);
  return (input) => {
    const tree = parser.parse(input);
    return () => {
      const copy = structuredClone(tree);
      return () => transforms.runSync(copy, input);
    };
  };
};

const timers: [string, () => Timer][] = [
  [
    "markdown-it",
    () => {
      const render = markdownIt();
      return (input) => () => () => render(input);
    }
  ],
  ["remark", remark],
  [
    "sätteri",
    () => {
      const render = satteri();
      return (input) => () => () => render(input);
    }
  ]
];

describe.each(timers)(
  "attrs after built blocks grow linearly (%s)",
  (_, timer) => {
    const time = timer();
    // Four times as many blocks take about four times as long when each costs the same, and sixteen when each costs the document (see GROWTH_CHECK).
    it.each(shapes)("four times as many $name", GROWTH_CHECK, ({ make }) => {
      const small = time(make(500));
      const large = time(make(2000));
      // A first run warms the engine up, so the small document is not timed cold.
      small()();
      expect(fastest(large, run) / fastest(small, run)).toBeLessThan(8);
    });
  }
);
