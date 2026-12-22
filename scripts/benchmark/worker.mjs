// One engine, one process: `scripts/benchmark.mjs` starts this once per engine per round, so no engine runs in a process another engine has warmed or filled. Prints JSON: for each case, the time of every timed pass in ms.
import { features } from "../../tests/presets/features.ts";
import { guidePages, inPreset, presets } from "./page.mjs";

const [engine, mode] = process.argv.slice(2);
const quick = mode === `--quick`;

// Markdown string in, HTML string out, for: the engine with CommonMark only, with its GFM on, and with the preset given these options.
const setup = {
  "markdown-it": async () => {
    const { default: MarkdownIt } = await import(`markdown-it`);
    const { mirrordown } = await import(presets[`markdown-it`]);
    const commonmark = new MarkdownIt(`commonmark`);
    // markdown-it's default preset has tables and strikethrough; `linkify` adds bare URLs. It has no footnotes and no task lists.
    const gfm = new MarkdownIt({ linkify: true });
    return {
      commonmark: (input) => commonmark.render(input),
      gfm: (input) => gfm.render(input),
      preset: (options) => {
        const md = new MarkdownIt({ linkify: true }).use(mirrordown, options);
        return (input) => md.render(input);
      }
    };
  },
  remark: async () => {
    const { unified } = await import(`unified`);
    const { default: remarkParse } = await import(`remark-parse`);
    const { default: remarkGfm } = await import(`remark-gfm`);
    const { default: remarkRehype } = await import(`remark-rehype`);
    const { default: rehypeStringify } = await import(`rehype-stringify`);
    const { mirrordown } = await import(presets.remark);
    const commonmark = unified()
      .use(remarkParse)
      .use(remarkRehype)
      .use(rehypeStringify)
      .freeze();
    const gfm = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeStringify)
      .freeze();
    return {
      commonmark: (input) => String(commonmark.processSync(input)),
      gfm: (input) => String(gfm.processSync(input)),
      preset: (options) => {
        const preset = mirrordown(options);
        // As `tests/presets/engines.ts` builds it: diagrams are raw nodes, so the stringifier must let them through.
        const processor = unified()
          .use(remarkParse)
          .use(preset.remarkPlugins)
          .use(remarkRehype, preset.remarkRehype)
          .use(preset.rehypePlugins)
          .use(rehypeStringify, { allowDangerousHtml: true })
          .freeze();
        return (input) => String(processor.processSync(input));
      }
    };
  },
  satteri: async () => {
    const { markdownToHtml } = await import(`satteri`);
    const { mirrordown } = await import(presets.satteri);
    return {
      commonmark: (input) =>
        markdownToHtml(input, { features: { gfm: false } }).html,
      gfm: (input) => markdownToHtml(input, { features: { gfm: true } }).html,
      preset: (options) => {
        const preset = mirrordown(options);
        return (input) => markdownToHtml(input, preset).html;
      }
    };
  }
};

const render = await setup[engine]();
const mine = features.filter((feature) => inPreset(feature, engine));
const allOff = Object.fromEntries(mine.map(({ key }) => [key, false]));
const tiers = {
  commonmark: render.commonmark,
  gfm: render.gfm,
  all: render.preset({ mermaidPele: false }),
  none: render.preset(allOff)
};
// Each feature with the others off, for what it adds to `none`. GFM is an option of every preset and no row of the feature list (it is the engine's own in remark and Sätteri, and `@mirrordown/mdit-gfm` in markdown-it): its cost is `none` against the preset with GFM off too.
const alone = Object.fromEntries(
  mine.map(({ key }) => [key, render.preset({ ...allOff, [key]: true })])
);
const added = {
  gfm: [render.preset({ ...allOff, gfm: false }), tiers.none],
  ...Object.fromEntries(mine.map(({ key }) => [key, [tiers.none, alone[key]]]))
};

// Each setup must be what its name says before it is timed: a call that returns a Promise is not synchronous, a GFM table must come out as a table only where GFM is on, and the whole preset must have every feature on.
const fail = (message) => {
  console.error(`${engine}: ${message}`);
  process.exit(1);
};
const table = `| a |\n| - |\n| b |`;
for (const [name, tier] of [
  ...Object.entries(tiers),
  ...Object.entries(alone),
  [`the preset with GFM off`, added.gfm[0]]
]) {
  if (typeof tier(table) !== `string`) fail(`${name} did not return a string`);
}
// Turning GFM off must turn something off: a footnote is GFM's in all three (markdown-it's own tables are not).
const footnote = `a[^1]\n\n[^1]: b`;
if (added.gfm[0](footnote) === tiers.none(footnote)) {
  fail(`turning GFM off in the preset changed nothing`);
}
if (!tiers.gfm(table).includes(`<table`)) fail(`GFM made no table`);
if (tiers.commonmark(table).includes(`<table`)) fail(`CommonMark made a table`);
for (const { key, input, marker, absentWhenOn } of mine) {
  if (
    key !== `mermaidPele` &&
    tiers.all(input).includes(marker) === Boolean(absentWhenOn)
  ) {
    fail(`the whole preset did not apply ${key}`);
  }
}

// A feature that works on what another one makes (autolink-headings on slug's ids, tab-icons on tabs) finds nothing to do with the others off: the page marks its row, since its time there is the cost of looking, not of working.
const actsAlone = Object.fromEntries(
  mine.map(({ key, input, marker, absentWhenOn }) => [
    key,
    alone[key](input).includes(marker) !== Boolean(absentWhenOn)
  ])
);

const now = () => performance.now();
const pages = guidePages();
const budget = quick ? 100 : 1000;
// At least this many timed passes in a round: a slow case (remark with the whole preset) otherwise gets three, and its median moves by a sixth between runs.
const least = quick ? 3 : 5;
const most = quick ? 3 : 30;
const cases = {};

// Untimed passes first, so the timed ones run optimised code; a pass of several seconds is timed once, since its warm-up no longer matters and repeating it would take minutes.
const time = (name, inputs, tier) => {
  const pass = () => {
    const start = now();
    for (const input of inputs) tier(input);
    return now() - start;
  };
  const first = pass();
  if (first >= 3000) {
    cases[name] = [first];
    return;
  }
  if (first < 500) {
    pass();
    pass();
  }
  const passes = [];
  let spent = 0;
  while (passes.length < least || (passes.length < most && spent < budget)) {
    const t = pass();
    passes.push(t);
    spent += t;
  }
  cases[name] = passes;
};

for (const [name, tier] of Object.entries(tiers)) time(name, pages, tier);

// What a feature adds is the difference of two runs that are each many times larger, and a run's own time drifts: remark's by a tenth from one minute to the next, more than most features cost. Timed minutes apart, the difference is that drift. So the two runs are timed in turn, one pass of each, and the cost is read from the differences of the pairs. Which of the two goes first swaps with every pair, so neither always runs on what the other left behind.
const pass = (tier) => {
  const start = now();
  for (const input of pages) tier(input);
  return now() - start;
};
const pairBudget = quick ? 100 : 1500;
const leastPairs = quick ? 2 : 10;
const mostPairs = quick ? 2 : 30;
for (const [key, [without, withIt]] of Object.entries(added)) {
  pass(without);
  pass(withIt);
  const differences = [];
  let spent = 0;
  while (
    differences.length < leastPairs ||
    (differences.length < mostPairs && spent < pairBudget)
  ) {
    let off;
    let on;
    if (differences.length % 2) {
      on = pass(withIt);
      off = pass(without);
    } else {
      off = pass(without);
      on = pass(withIt);
    }
    differences.push(on - off);
    spent += on + off;
  }
  cases[`added|${key}`] = differences;
}

// Scaling: one shape repeated, at two sizes, with the engine's GFM on.
const shapes = {
  Paragraphs: `Paragraph with *some* \`code\` and a [link](x).\n\n`,
  "Items of one list": `- item\n`,
  "Table rows": `| 1 | 2 |\n`,
  "Emphasis runs in one paragraph": `*a* **b** `,
  "Bare URLs": `see www.example.com/a and https://example.com/b now\n\n`
};
const sizes = [2500, 10_000];
for (const [shape, unit] of Object.entries(shapes)) {
  for (const size of sizes) {
    const head = shape === `Table rows` ? `| a | b |\n| - | - |\n` : ``;
    time(`scale|${shape}|${size}`, [head + unit.repeat(size)], render.gfm);
  }
}

console.log(JSON.stringify({ engine, cases, actsAlone }));
