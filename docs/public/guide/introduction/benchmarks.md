---
title: Benchmarks
description: How fast markdown-it, remark and Sätteri turn Markdown into HTML, alone and with the Mirrordown suite, and what else you trade when you choose one.
---

<style>
  @import url("../../markdown.css");
</style>

Mirrordown's plugins come in three sets that emit the same HTML, one for each engine: [markdown-it](https://github.com/markdown-it/markdown-it), [remark](https://github.com/remarkjs/remark) (with rehype, in the [unified](https://unifiedjs.com) ecosystem) and [Sätteri](https://github.com/bruits/satteri). Since the output is the same, what sets them apart is what each engine costs and what else it brings. This page measures the cost: the time to turn a Markdown string into an HTML string in Node, with each engine alone and with the whole Mirrordown suite, on this site's own guide pages.

Every time on this page is for rendering all the guide pages once, and comes from one machine: yours will differ. What to compare is how the rows of a table stand to each other. Each table ranks its rows in every column that has an arrow, and the legend under it says what its colors mean. Select a column's header to sort by it.

## Which engine should I pick?

<!-- benchmarks:summary:start -->

| Engine | Alone ⬇️ | With the whole suite ⬇️ | Installed ⬇️ |
| --- | --- | --- | --- |
| markdown-it | 27.7 ms | 82.5 ms | 2.8 MB |
| remark | 291 ms | 834 ms | 3.0 MB |
| Sätteri | 1.87 ms | 209 ms | 4.1 MB |

<!-- benchmarks:summary:end -->

"Alone" is the engine with GitHub Flavored Markdown and nothing else, and "with the whole suite" is every Mirrordown feature on.

**markdown-it** is the one to pick when you want the whole suite and want it fast. With every Mirrordown feature on, it is the fastest of the three on the guide pages, and it installs few packages and no native code. Alone it is slower than Sätteri, and its own GFM has no footnotes, no task lists and no bare `www.` URLs: Mirrordown's [gfm](/guide/plugins/gfm) and [task lists](/guide/plugins/task-lists) add them. Its plugins add rules to the parser and work on a flat list of tokens, not on a syntax tree ([markdown-it's architecture notes](https://github.com/markdown-it/markdown-it/blob/master/docs/architecture.md)).

**remark** is the one to pick when you need the unified ecosystem: its plugins, and rehype's, work on the mdast and hast syntax trees, and there are many of them to choose from ([remark's list of plugins](https://github.com/remarkjs/remark/blob/main/doc/plugins.md), [rehype's](https://github.com/rehypejs/rehype/blob/main/doc/plugins.md)). It is the slowest of the three, alone and with the suite. On table rows and on runs of emphasis in one paragraph, four times the input made its time grow far more than four times, and more than either other engine's (see [Scaling](#scaling)). It is pure JavaScript, and installs the most packages.

**Sätteri** is the one to pick when the engine's own speed matters most and you run few plugins. It parses and compiles in Rust and runs plugins in JavaScript ([its README](https://github.com/bruits/satteri#readme)), and alone it is the fastest of the three by a wide margin. With the whole suite it is slower than markdown-it and faster than remark: the preset multiplies its time far more than it multiplies the other engines'. [What each feature adds](#what-each-feature-adds) shows why: on Sätteri most features add more than the whole parse takes alone, while the features its parser handles itself, which you turn on as Sätteri features rather than add as plugins ([sub](/guide/plugins/sub), [sup](/guide/plugins/sup), [definitionList](/guide/plugins/definition-list), [attrs](/guide/plugins/attrs)), are among the cheapest. It is the largest install, because it brings a native binary for your platform; [Sätteri's installation guide](https://satteri.bruits.org/docs/installation/) says that browsers, edge runtimes and platforms without a binary use a WebAssembly (WASI) build instead, a separate package you opt into, and that in a browser it needs a cross-origin isolated page. That build is not measured here.

## Results

Each engine takes a Markdown string and returns an HTML string:

- markdown-it: `md.render(input)`. CommonMark is `new MarkdownIt("commonmark")`; GFM is `new MarkdownIt({ linkify: true })`, whose defaults add tables and strikethrough and `linkify` bare URLs. Alone it has no footnotes and no task lists.
- remark: one frozen `unified()` processor with `remark-parse`, `remark-rehype` and `rehype-stringify`, called with `processSync(input)`; GFM adds `remark-gfm`.
- Sätteri: `markdownToHtml(input, { features: { gfm } }).html`.
- With the suite: `new MarkdownIt({ linkify: true }).use(mirrordown, options)`; for remark, one processor with `remark-parse`, the preset's `remarkPlugins`, `remark-rehype` with the preset's options, its `rehypePlugins` and `rehype-stringify`; for Sätteri, `markdownToHtml(input, mirrordown(options))`.

### The engines, alone and with the suite

<!-- benchmarks:engines:start -->

| Engine | CommonMark ⬇️ | GFM ⬇️ | Preset, features off ⬇️ | Whole preset ⬇️ |
| --- | --- | --- | --- | --- |
| markdown-it | 22.3 ms | 27.7 ms | 31.1 ms | 82.5 ms |
| remark | 175 ms | 291 ms | 272 ms | 834 ms |
| Sätteri | 1.84 ms | 1.87 ms | 1.88 ms | 209 ms |

<!-- benchmarks:engines:end -->

"Preset, features off" is the preset with each of its features turned off but GFM: what the engine takes before any feature is added. In remark and Sätteri that is the engine's own GFM. In markdown-it it is Mirrordown's [gfm](/guide/plugins/gfm) package, which gives markdown-it the footnotes and the bare URLs the other two have. The whole preset runs with diagrams off ([mermaidPele](/guide/plugins/mermaid-pele) `false`), because drawing a diagram is not the engine's work; the next table has diagrams alone.

The engines do not do quite the same work here: with these settings markdown-it's GFM escapes raw HTML, remark drops it, and Sätteri passes it through. The guide pages hold a few raw HTML blocks.

### What each feature adds

The time one feature adds when it is the only one on. One scale covers the three engines, from the least time added to the most, so the strongest color is where the most time goes. A dash means the feature is not one Mirrordown adds to that engine: [gfm](/guide/plugins/gfm) is a package of Mirrordown's only for markdown-it, and the table above has what the other two engines' own GFM costs. This is the table that grows with each new plugin set.

<!-- benchmarks:features:start -->

| Feature ↕️ | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| [abbr](/guide/plugins/abbr) | 0 ms | 18.8 ms | 7.67 ms |
| [attrs](/guide/plugins/attrs) | 10.9 ms | 29.3 ms | 1.82 ms |
| [autolinkHeadings](/guide/plugins/autolink-headings) ¹ | 0 ms | 10.6 ms | 2.58 ms |
| [blockIds](/guide/plugins/block-ids) | 0 ms | 0 ms | 3.89 ms |
| [caption](/guide/plugins/caption) | 1.34 ms | 0 ms | 5.98 ms |
| [cjkBreaks](/guide/plugins/cjk-breaks) | 0 ms | 0 ms | 6.50 ms |
| [cjkFriendly](/guide/plugins/cjk-friendly) | 0.95 ms | 0 ms | 0 ms |
| [copyCode](/guide/plugins/copy-code) | 3.00 ms | 14.6 ms | 11.3 ms |
| [dataTables](/guide/plugins/data-tables) | 1.88 ms | 12.7 ms | 6.29 ms |
| [definitionList](/guide/plugins/definition-list) | 0 ms | 0 ms | 0 ms |
| [del](/guide/plugins/del) | 0 ms | 34.6 ms | 4.04 ms |
| [fileTree](/guide/plugins/file-tree) | 0.84 ms | 11.5 ms | 6.44 ms |
| [gfm](/guide/plugins/gfm) | 3.21 ms | — | — |
| [githubAlerts](/guide/plugins/github-alerts) | 0.95 ms | 6.96 ms | 6.25 ms |
| [imageSize](/guide/plugins/image-size) | 0 ms | 0 ms | 1.25 ms |
| [ins](/guide/plugins/ins) | 0 ms | 34.6 ms | 3.81 ms |
| [kbd](/guide/plugins/kbd) | 0 ms | 39.2 ms | 4.52 ms |
| [lightbox](/guide/plugins/lightbox) | 0 ms | 25.2 ms | 4.24 ms |
| [mark](/guide/plugins/mark) | 1.15 ms | 29.5 ms | 4.58 ms |
| [mermaidPele](/guide/plugins/mermaid-pele) | 1.27 ms | 17.3 ms | 7.95 ms |
| [prompt](/guide/plugins/prompt) | 0 ms | 20.0 ms | 5.02 ms |
| [ruby](/guide/plugins/ruby) | 0 ms | 23.4 ms | 7.42 ms |
| [sectionize](/guide/plugins/sectionize) | 0 ms | 0 ms | 15.0 ms |
| [slug](/guide/plugins/slug) | 0 ms | 23.1 ms | 3.75 ms |
| [spoiler](/guide/plugins/spoiler) | 0 ms | 40.0 ms | 4.39 ms |
| [squeezeParagraphs](/guide/plugins/squeeze-paragraphs) | 0 ms | 13.1 ms | 3.84 ms |
| [steps](/guide/plugins/steps) | 0.78 ms | 0 ms | 4.61 ms |
| [sub](/guide/plugins/sub) | 0 ms | 0 ms | 0 ms |
| [sup](/guide/plugins/sup) | 0 ms | 0 ms | 0 ms |
| [tabIcons](/guide/plugins/tab-icons) ¹ | 0 ms | 9.33 ms | 3.05 ms |
| [tabs](/guide/plugins/tabs) | 7.00 ms | 19.2 ms | 49.7 ms |
| [tags](/guide/plugins/tags) | 1.24 ms | 0 ms | 4.31 ms |
| [taskLists](/guide/plugins/task-lists) | 0 ms | 14.3 ms | 3.59 ms |
| [unwrapImages](/guide/plugins/unwrap-images) | 0 ms | 9.53 ms | 4.10 ms |

<!-- benchmarks:features:end -->

A feature's cost is a small difference between two much larger times, so the two are timed in turn, a pass without the feature and a pass with it, many times over, and the cost is the middle of the differences. `0 ms` means the run could not tell the feature's cost from none: the range the middle difference lies in, 19 times in 20, reaches zero. That happens in remark, whose own time varies by more than many features cost, and in markdown-it, where most features cost less than a millisecond, which is less than this run can tell from nothing. So a column's sum falls short of what the whole preset adds. [gfm](/guide/plugins/gfm) is measured the other way round: every feature off, with GFM against without it.

The guide pages are each feature's documentation, so they hold more of each feature's syntax than a typical page does, and a feature's cost here depends on how much of it they hold.

¹ Measured alone, this feature did not change its own sample input in one engine or more: it works on what another feature makes ([autolinkHeadings](/guide/plugins/autolink-headings) links headings that have ids, which [slug](/guide/plugins/slug) gives them; [tabIcons](/guide/plugins/tab-icons) adds icons to [tabs](/guide/plugins/tabs)). Its time is the cost of looking, not of working.

### Scaling

One shape repeated 2,500 times and then 10,000 times, in one document, with the engine alone and GFM on. The input grows 4 times. Each cell is how many times more than that the time grew: at 1× the time grows in step with the input, and above it the time grows faster than the input.

<!-- benchmarks:scaling:start -->

| Shape ⬇️ | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| Paragraphs | 1.1× | 1.1× | 1.7× |
| Items of one list | 1.2× | 1.5× | 1.0× |
| Table rows | 1.2× | 3.2× | 1.0× |
| Emphasis runs in one paragraph | 1.2× | 3.9× | 1.0× |
| Bare URLs | 1.1× | 1.1× | 1.1× |

<!-- benchmarks:scaling:end -->

The shapes: a paragraph with emphasis, code and a link; items of one list; rows of one table; `*a* **b** ` repeated in one paragraph; and paragraphs that each hold a `www.` URL and an `https://` URL.

### What you install

The packages each engine needs to turn Markdown into HTML, with everything they depend on, as installed in this repository, each package counted once. Sätteri's native code is the binary for the machine measured; other platforms install a different binary, whose size is not measured here.

<!-- benchmarks:install:start -->

| Engine | Packages you add | Packages installed ⬇️ | Size on disk ⬇️ | Native code |
| --- | --- | --- | --- | --- |
| markdown-it | markdown-it | 7 | 2.8 MB | None |
| remark | unified, remark-parse, remark-gfm, remark-rehype, rehype-stringify | 85 | 3.0 MB | None |
| Sätteri | satteri | 7 | 4.1 MB | `@bruits/satteri-win32-x64-msvc`, 3.6 MB |

<!-- benchmarks:install:end -->

## How it was measured

<!-- benchmarks:method:start -->

- Measured on 2026-12-22 with `node scripts/benchmark.mjs`.
- AMD Ryzen Threadripper 3970X 32-Core Processor, 64 logical cores, 128 GB; Windows 10 Pro 10.0.19045; Node v26.12.1.
- Input: 35 guide pages, 333 kB in all. Scaling shapes are generated by the script.
- 3 rounds; each time is the median of 3 to 90 timed passes, and each feature's cost the median of 30 to 90 pairs of passes, with and without it. Between rounds, the medians of the engine-alone and whole-preset rows moved by up to 11%.
- markdown-it: markdown-it 15.0.3; preset `@mirrordown/preset-markdown-it` 0.6.0.
- remark: unified 11.0.5, remark-parse 11.0.0, remark-gfm 4.0.1, remark-rehype 11.1.2, rehype-stringify 10.0.1; preset `@mirrordown/preset-remark` 0.6.0.
- Sätteri: satteri 0.12.0; preset `@mirrordown/preset-satteri` 0.7.0.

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
