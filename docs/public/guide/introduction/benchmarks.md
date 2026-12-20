---
title: Benchmarks
description: How fast markdown-it, remark and Sätteri turn Markdown into HTML, alone and with the Mirrordown suite, and what else you trade when you choose one.
---

<style>
  @import url("../../markdown.css");
</style>

Mirrordown's plugins come in three sets that emit the same HTML, one for each engine: [markdown-it](https://github.com/markdown-it/markdown-it), [remark](https://github.com/remarkjs/remark) (with rehype, in the [unified](https://unifiedjs.com) ecosystem) and [Sätteri](https://github.com/bruits/satteri). Since the output is the same, what sets them apart is what each engine costs and what else it brings. This page measures the cost: the time to turn a Markdown string into an HTML string in Node, with each engine alone and with the whole Mirrordown suite, on this site's own guide pages. It also lists what each engine installs and what its plugins work on.

The milliseconds come from one machine and will differ on yours. What to compare is how the runs stand to each other, which the colors show: the legend under each table says what its colors mean. Select a column's header to sort by it.

## Which engine should I pick?

**markdown-it** is the one to pick when you want the whole suite and want it fast. With every Mirrordown feature on, it is the fastest of the three on the guide pages, and it takes the least space on disk, with no native code. Alone it is slower than Sätteri, and its GFM has no footnotes or task lists (Mirrordown's [task lists](/guide/plugins/task-lists) add the second). Its plugins add rules to the parser and work on a flat list of tokens, not on a syntax tree ([markdown-it's architecture notes](https://github.com/markdown-it/markdown-it/blob/master/docs/architecture.md)).

**remark** is the one to pick when you need the unified ecosystem: its plugins, and rehype's, work on the mdast and hast syntax trees, and there are many of them to choose from ([remark's list of plugins](https://github.com/remarkjs/remark/blob/main/doc/plugins.md), [rehype's](https://github.com/rehypejs/rehype/blob/main/doc/plugins.md)). It is the slowest of the three in every row measured here, alone and with the suite. On table rows and on runs of emphasis in one paragraph, four times the input made its time grow far more than four times, and more than either other engine's (see [Scaling](#scaling)). It is pure JavaScript, and installs the most packages.

**Sätteri** is the one to pick when the engine's own speed matters most and you run few plugins. It parses and compiles in Rust and runs plugins in JavaScript ([its README](https://github.com/bruits/satteri#readme)), and alone it is the fastest of the three by a wide margin. With the whole suite it is slower than markdown-it and faster than remark: the preset multiplies its time far more than it multiplies the other engines'. The [table of features](#each-feature-alone) shows the cost one feature at a time: on Sätteri many of them add more than the whole parse takes alone, while the features its parser handles itself, which you turn on as Sätteri features rather than add as plugins ([sub](/guide/plugins/sub), [sup](/guide/plugins/sup), [definitionList](/guide/plugins/definition-list), [attrs](/guide/plugins/attrs)), add little. It installs a native binary for your platform; [Sätteri's installation guide](https://satteri.bruits.org/docs/installation/) says that browsers, edge runtimes and platforms without a binary use a WebAssembly (WASI) build instead, a separate package you opt into, and that in a browser it needs a cross-origin isolated page. That build is not measured here.

In short:

<!-- benchmarks:summary:start -->

|  | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| Engine alone, GFM ⬇️ | 20.6 ms | 296 ms | 3.82 ms |
| Whole preset ⬇️ | 60.7 ms | 837 ms | 492 ms |
| Whole preset ÷ engine alone ⬇️ | 2.9× | 2.8× | 129× |
| Installed size, engine alone ⬇️ | 1.5 MB | 2.9 MB | 3.9 MB |
| Native binary | No, JavaScript only | No, JavaScript only | Yes, 3.5 MB on win32-x64 |
| Returns HTML synchronously | Yes | Yes | Yes |
| Plugins work on | Tokens, through parser rules | mdast, then hast (syntax trees) | mdast and hast, through visitors |

<!-- benchmarks:summary:end -->

The milliseconds are the median time to render all the guide pages once. A row with an arrow is compared along the row, where lower is better. "Whole preset ÷ engine alone" is the whole preset's time divided by the same engine's time alone. Plugin models are from each engine's documentation, linked above; every other row is measured by the benchmark script.

## Results

Every number is the median of many passes, in milliseconds, for one pass over the input. Each engine takes a Markdown string and returns an HTML string:

- markdown-it: `md.render(input)`. CommonMark is `new MarkdownIt("commonmark")`; GFM is `new MarkdownIt({ linkify: true })`, whose defaults add tables and strikethrough and `linkify` bare URLs. It has no footnotes and no task lists.
- remark: one frozen `unified()` processor with `remark-parse`, `remark-rehype` and `rehype-stringify`, called with `processSync(input)`; GFM adds `remark-gfm`.
- Sätteri: `markdownToHtml(input, { features: { gfm } }).html`.
- With the suite: `new MarkdownIt({ linkify: true }).use(mirrordown, options)`; for remark, one processor with `remark-parse`, the preset's `remarkPlugins`, `remark-rehype` with the preset's options, its `rehypePlugins` and `rehype-stringify`; for Sätteri, `markdownToHtml(input, mirrordown(options))`.

### The engine alone

The colors compare each engine with the first in its row, markdown-it.

<!-- benchmarks:alone:start -->

| Guide pages ⬇️ | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| CommonMark | 16.5 ms | 185 ms | 3.33 ms |
| GFM | 20.6 ms | 296 ms | 3.82 ms |

<!-- benchmarks:alone:end -->

The engines do not do quite the same work here: with these settings markdown-it's GFM escapes raw HTML, remark drops it, and Sätteri passes it through. The guide pages hold a few raw HTML blocks.

### With the suite

The colors compare each run with the same engine alone, the first column. "Every feature off" is the preset with all of its features turned off, which leaves the engine with GFM and the preset's setup. The whole preset runs with diagrams off ([mermaidPele](/guide/plugins/mermaid-pele) `false`), because drawing a diagram is not the engine's work; the next table has diagrams alone.

<!-- benchmarks:suite:start -->

| Engine ⬇️ | Engine alone, GFM | Preset, every feature off | Whole preset, diagrams off |
| --- | --- | --- | --- |
| markdown-it | 20.6 ms | 19.9 ms | 60.7 ms |
| remark | 296 ms | 309 ms | 837 ms |
| Sätteri | 3.82 ms | 3.73 ms | 492 ms |

<!-- benchmarks:suite:end -->

### Each feature alone

The preset with every feature off but one. Each cell is how many times the preset with every feature off (the second column of the table above) the run with that one feature takes: at 1.0× the feature costs nothing that can be measured. One scale covers the three engines. A dash means that engine's preset does not have the feature. This is the table that grows with each new plugin set.

<!-- benchmarks:features:start -->

| Feature ⬇️ | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| [abbr](/guide/plugins/abbr) | 1.0× | 1.0× | 10× |
| [attrs](/guide/plugins/attrs) | 1.5× | 1.1× | 1.2× |
| [autolinkHeadings](/guide/plugins/autolink-headings) ¹ | 1.0× | 1.0× | 1.6× |
| [blockIds](/guide/plugins/block-ids) | 1.1× | 1.0× | 2.9× |
| [caption](/guide/plugins/caption) | 1.1× | 1.0× | 2.7× |
| [cjkBreaks](/guide/plugins/cjk-breaks) | 1.0× | 1.0× | 9.8× |
| [cjkFriendly](/guide/plugins/cjk-friendly) | 1.0× | 1.0× | — |
| [copyCode](/guide/plugins/copy-code) | 1.2× | 1.1× | 5.3× |
| [dataTables](/guide/plugins/data-tables) | 1.1× | 1.0× | 2.6× |
| [definitionList](/guide/plugins/definition-list) | 1.0× | 1.0× | 1.0× |
| [del](/guide/plugins/del) | 1.0× | 1.1× | 2.0× |
| [fileTree](/guide/plugins/file-tree) | 1.0× | 1.0× | 3.3× |
| [githubAlerts](/guide/plugins/github-alerts) | 1.0× | 1.0× | 3.2× |
| [imageSize](/guide/plugins/image-size) | 1.0× | 1.0× | 1.2× |
| [ins](/guide/plugins/ins) | 1.0× | 1.1× | 2.0× |
| [kbd](/guide/plugins/kbd) | 1.0× | 1.1× | 2.1× |
| [lightbox](/guide/plugins/lightbox) | 1.0× | 1.1× | 14× |
| [mark](/guide/plugins/mark) | 1.0× | 1.0× | 2.1× |
| [mermaidPele](/guide/plugins/mermaid-pele) | 1.1× | 1.0× | 4.0× |
| [prompt](/guide/plugins/prompt) | 1.0× | 1.0× | 2.4× |
| [ruby](/guide/plugins/ruby) | 1.0× | 1.1× | 3.1× |
| [sectionize](/guide/plugins/sectionize) | 1.1× | 1.0× | 5.4× |
| [slug](/guide/plugins/slug) | 1.0× | 1.1× | 14× |
| [spoiler](/guide/plugins/spoiler) | 0.9× | 1.1× | 2.0× |
| [squeezeParagraphs](/guide/plugins/squeeze-paragraphs) | 1.0× | 1.0× | 3.7× |
| [steps](/guide/plugins/steps) | 1.0× | 1.0× | 1.9× |
| [sub](/guide/plugins/sub) | 1.0× | 1.0× | 1.0× |
| [sup](/guide/plugins/sup) | 1.0× | 1.0× | 1.0× |
| [tabs](/guide/plugins/tabs) | 1.3× | 1.1× | 21× |
| [tags](/guide/plugins/tags) | 1.0× | 1.0× | 10× |
| [tabIcons](/guide/plugins/tab-icons) ¹ | 1.0× | 1.0× | 13× |
| [taskLists](/guide/plugins/task-lists) | 1.1× | 1.0× | 1.9× |
| [unwrapImages](/guide/plugins/unwrap-images) | 1.0× | 1.1× | 3.8× |

<!-- benchmarks:features:end -->

Read the small differences with care. A difference smaller than the round-to-round spread (under [How it was measured](#how-it-was-measured)) is noise, which is why some are below 1.0×. The guide pages are each feature's documentation, so they hold more of each feature's syntax than a typical page does, and a feature's cost here depends on how much of it they hold.

¹ Measured alone, this feature did not change its own sample input in one engine or more: it works on what another feature makes ([autolinkHeadings](/guide/plugins/autolink-headings) links headings that have ids, which [slug](/guide/plugins/slug) gives them; [tabIcons](/guide/plugins/tab-icons) adds icons to [tabs](/guide/plugins/tabs)). Its time is the cost of looking, not of working.

### Scaling

One shape repeated 2,500 times and then 10,000 times, in one document, with the engine alone and GFM on. The input grows 4 times. Each cell is how many times more than that the time grew: at 1× the time grows in step with the input, and above it the time grows faster than the input.

<!-- benchmarks:scaling:start -->

| Shape ⬇️ | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| Paragraphs | 1.1× | 1.1× | 1.2× |
| Items of one list | 1.5× | 1.8× | 1.2× |
| Table rows | 1.6× | 2.9× | 1.3× |
| Emphasis runs in one paragraph | 1.4× | 3.9× | 1.3× |
| Bare URLs | 1.0× | 1.1× | 1.2× |

<!-- benchmarks:scaling:end -->

The time for the larger document, each engine compared with markdown-it:

<!-- benchmarks:scalingTimes:start -->

| Shape ⬇️ | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| Paragraphs | 103 ms | 1,870 ms | 12.7 ms |
| Items of one list | 29.2 ms | 1,478 ms | 3.98 ms |
| Table rows | 36.1 ms | 8,070 ms | 3.67 ms |
| Emphasis runs in one paragraph | 50.9 ms | 3,225 ms | 4.70 ms |
| Bare URLs | 247 ms | 1,210 ms | 9.79 ms |

<!-- benchmarks:scalingTimes:end -->

The shapes: a paragraph with emphasis, code and a link; items of one list; rows of one table; `*a* **b** ` repeated in one paragraph; and paragraphs that each hold a `www.` URL and an `https://` URL.

### What you install

The packages each engine needs to turn Markdown into HTML, with everything they depend on, as installed in this repository, each package counted once. Sätteri's native code is the binary for the machine measured; other platforms install a different binary, whose size is not measured here.

<!-- benchmarks:install:start -->

| Engine | Packages you add | Packages installed ⬇️ | Size on disk ⬇️ | Native code |
| --- | --- | --- | --- | --- |
| markdown-it | markdown-it 14.2.0 | 7 | 1.5 MB | None |
| remark | unified 11.0.5, remark-parse 11.0.0, remark-gfm 4.0.1, remark-rehype 11.1.2, rehype-stringify 10.0.1 | 84 | 2.9 MB | None |
| Sätteri | satteri 0.11.7 | 7 | 3.9 MB | `@bruits/satteri-win32-x64-msvc`, 3.5 MB |

<!-- benchmarks:install:end -->

## How it was measured

<!-- benchmarks:method:start -->

- Measured on 2026-12-20 with `node scripts/benchmark.mjs`.
- AMD Ryzen Threadripper 3970X 32-Core Processor, 64 logical cores, 128 GB; Windows 10 Pro 10.0.19045; Node v26.12.1.
- Input: 34 guide pages, 319 kB in all. Scaling shapes are generated by the script.
- 3 rounds; each cell is the median of 3 to 90 timed passes. Between rounds, the medians of the engine-alone and whole-preset rows moved by up to 9%.
- markdown-it: markdown-it 14.2.0; preset `@mirrordown/preset-markdown-it` 0.6.0.
- remark: unified 11.0.5, remark-parse 11.0.0, remark-gfm 4.0.1, remark-rehype 11.1.2, rehype-stringify 10.0.1; preset `@mirrordown/preset-remark` 0.6.0.
- Sätteri: satteri 0.11.7; preset `@mirrordown/preset-satteri` 0.7.0.

<!-- benchmarks:method:end -->

Each engine runs in a process of its own, and the engines take turns over the rounds, in the opposite order every other round. Before the timed passes, each run makes untimed passes so that what is timed is code Node has already optimised. A pass that takes longer than three seconds (remark on the largest shapes) is timed once per round. The results file, [`docs/src/data/benchmarks.json`](https://github.com/mirrordown/mirrordown/blob/main/docs/src/data/benchmarks.json), keeps the best pass of each cell as well as the median.

To reproduce it, from a clone of the repository:

```sh
vp install
vp run --filter "./packages/**" build
node scripts/benchmark.mjs
```

### What the numbers do not show

- Other machines and runtimes: one machine, Node only. Not browsers, Bun or Deno, and not Sätteri's WebAssembly build.
- Start-up: importing the engine and building the processor, and the first, unoptimised passes, are left out.
- Memory.
- The rest of a site build. In a framework such as Astro the engine is one step of many.
- Why a row costs what it does. The tables say how long each run took, not where the time went.
- Scaling with the suite on: the scaling table is the engines alone.
