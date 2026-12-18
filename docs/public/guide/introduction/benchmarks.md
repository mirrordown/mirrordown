---
title: Benchmarks
description: How fast markdown-it, remark and Sätteri turn Markdown into HTML, alone and with the Mirrordown suite, and what else you trade when you choose one.
---

<style>
  @import url("../../markdown.css");
</style>

Mirrordown's plugins come in three sets that emit the same HTML, one for each engine: [markdown-it](https://github.com/markdown-it/markdown-it), [remark](https://github.com/remarkjs/remark) (with rehype, in the [unified](https://unifiedjs.com) ecosystem) and [Sätteri](https://github.com/bruits/satteri). Since the output is the same, what sets them apart is what each engine costs and what else it brings. This page measures the cost: the time to turn a Markdown string into an HTML string in Node, with each engine alone and with the whole Mirrordown suite, on this site's own guide pages. It also lists what each engine installs and what its plugins work on.

The milliseconds come from one machine and will differ on yours. The ratios beside them, how many times slower one run is than another, are what to compare.

## Which engine should I pick?

**markdown-it** is the one to pick when you want the whole suite and want it fast. With every Mirrordown feature on, it is the fastest of the three on the guide pages, and it takes the least space on disk, with no native code. Alone it is slower than Sätteri, and its GFM has no footnotes or task lists (Mirrordown's [task lists](/guide/plugins/task-lists) add the second). Its plugins add rules to the parser and work on a flat list of tokens, not on a syntax tree ([markdown-it's architecture notes](https://github.com/markdown-it/markdown-it/blob/master/docs/architecture.md)).

**remark** is the one to pick when you need the unified ecosystem: its plugins, and rehype's, work on the mdast and hast syntax trees, and there are many of them to choose from ([remark's list of plugins](https://github.com/remarkjs/remark/blob/main/doc/plugins.md), [rehype's](https://github.com/rehypejs/rehype/blob/main/doc/plugins.md)). It is the slowest of the three in every row measured here, alone and with the suite. On table rows and on runs of emphasis in one paragraph, four times the input made its time grow far more than four times, and more than either other engine's (see [Scaling](#scaling)). It is pure JavaScript, and installs the most packages.

**Sätteri** is the one to pick when the engine's own speed matters most and you run few plugins. It parses and compiles in Rust and runs plugins in JavaScript ([its README](https://github.com/bruits/satteri#readme)), and alone it is the fastest of the three by a wide margin. With the whole suite it is slower than markdown-it and faster than remark: the preset multiplies its time far more than it multiplies the other engines'. The [table of features](#each-feature-alone) shows the cost one feature at a time: on Sätteri many of them add more than the whole parse takes alone, while the features its parser handles itself, which you turn on as Sätteri features rather than add as plugins ([sub](/guide/plugins/sub), [sup](/guide/plugins/sup), [definitionList](/guide/plugins/definition-list), [attrs](/guide/plugins/attrs)), add little. It installs a native binary for your platform; [Sätteri's installation guide](https://satteri.bruits.org/docs/installation/) says that browsers, edge runtimes and platforms without a binary use a WebAssembly (WASI) build instead, a separate package you opt into, and that in a browser it needs a cross-origin isolated page. That build is not measured here.

In short:

<!-- benchmarks:summary:start -->

|  | markdown-it | remark | Sätteri |
| --- | --- | --- | --- |
| Engine alone, GFM, ms | 17.8 (5.4×) | 239 (73×) | 3.28 (1.0×) |
| Whole preset, ms | 47.6 (1.0×) | 672 (14×) | 389 (8.2×) |
| Whole preset ÷ engine alone | 2.7× | 2.8× | 119× |
| Installed size, engine alone | 1.5 MB | 2.9 MB | 3.9 MB |
| Native binary | No, JavaScript only | No, JavaScript only | Yes, 3.5 MB on win32-x64 |
| Returns HTML synchronously | Yes | Yes | Yes |
| Plugins work on | Tokens, through parser rules | mdast, then hast (syntax trees) | mdast and hast, through visitors |

<!-- benchmarks:summary:end -->

The milliseconds are the median time to render all the guide pages once; the ratio beside each is how many times the fastest engine in that row it is. "Whole preset ÷ engine alone" is the whole preset's time divided by the same engine's time alone. Plugin models are from each engine's documentation, linked above; every other row is measured by the benchmark script.

## Results

Every number is the median of many passes, in milliseconds, for one pass over the input. Each engine takes a Markdown string and returns an HTML string:

- markdown-it: `md.render(input)`. CommonMark is `new MarkdownIt("commonmark")`; GFM is `new MarkdownIt({ linkify: true })`, whose defaults add tables and strikethrough and `linkify` bare URLs. It has no footnotes and no task lists.
- remark: one frozen `unified()` processor with `remark-parse`, `remark-rehype` and `rehype-stringify`, called with `processSync(input)`; GFM adds `remark-gfm`.
- Sätteri: `markdownToHtml(input, { features: { gfm } }).html`.
- With the suite: `new MarkdownIt({ linkify: true }).use(mirrordown, options)`; for remark, one processor with `remark-parse`, the preset's `remarkPlugins`, `remark-rehype` with the preset's options, its `rehypePlugins` and `rehype-stringify`; for Sätteri, `markdownToHtml(input, mirrordown(options))`.

### The engine alone

The ratio is how many times the fastest engine in the row each one is.

<!-- benchmarks:alone:start -->

| Guide pages | markdown-it | remark | Sätteri |
| --- | ---: | ---: | ---: |
| CommonMark | 14.6 (5.2×) | 153 (54×) | 2.83 (1.0×) |
| GFM | 17.8 (5.4×) | 239 (73×) | 3.28 (1.0×) |

<!-- benchmarks:alone:end -->

The engines do not do quite the same work here: with these settings markdown-it's GFM escapes raw HTML, remark drops it, and Sätteri passes it through. The guide pages hold a few raw HTML blocks.

### With the suite

The ratio is how many times the same engine alone, with GFM, each row is. "Every feature off" is the preset with all of its features turned off, which leaves the engine with GFM and the preset's setup. The whole preset runs with diagrams off ([mermaidPele](/guide/plugins/mermaid-pele) `false`), because drawing a diagram is not the engine's work; the next table has diagrams alone.

<!-- benchmarks:suite:start -->

| Guide pages | markdown-it | remark | Sätteri |
| --- | ---: | ---: | ---: |
| Engine alone, GFM | 17.8 (1.0×) | 239 (1.0×) | 3.28 (1.0×) |
| Preset, every feature off | 17.4 (1.0×) | 239 (1.0×) | 3.25 (1.0×) |
| Whole preset, diagrams off | 47.6 (2.7×) | 672 (2.8×) | 389 (119×) |

<!-- benchmarks:suite:end -->

### Each feature alone

The preset with every feature off but one. Each cell is the time that feature adds to the preset with every feature off (the second row of the table above), and in brackets how many times that run the feature's run is. This is the table that grows with each new plugin set.

<!-- benchmarks:features:start -->

| Feature | markdown-it | remark | Sätteri |
| --- | ---: | ---: | ---: |
| [abbr](/guide/plugins/abbr) | +0.15 (1.0×) | +5.10 (1.0×) | +28.3 (9.7×) |
| [attrs](/guide/plugins/attrs) | +6.11 (1.4×) | +10.3 (1.0×) | +0.66 (1.2×) |
| [autolinkHeadings](/guide/plugins/autolink-headings) | −0.16 (1.0×) ¹ | −1.00 (1.0×) ¹ | +1.67 (1.5×) ¹ |
| [blockIds](/guide/plugins/block-ids) | +0.63 (1.0×) | −13.7 (0.9×) | +6.44 (3.0×) |
| [caption](/guide/plugins/caption) | +0.91 (1.1×) | −11.5 (1.0×) | +5.95 (2.8×) |
| [cjkBreaks](/guide/plugins/cjk-breaks) | +0.10 (1.0×) | −5.70 (1.0×) | +23.2 (8.2×) |
| [cjkFriendly](/guide/plugins/cjk-friendly) | +0.28 (1.0×) | −11.3 (1.0×) | not in the preset |
| [copyCode](/guide/plugins/copy-code) | +2.78 (1.2×) | +4.30 (1.0×) | +14.1 (5.4×) |
| [definitionList](/guide/plugins/definition-list) | +0.33 (1.0×) | −11.8 (1.0×) | +0.06 (1.0×) |
| [del](/guide/plugins/del) | +0.36 (1.0×) | +12.1 (1.1×) | +2.95 (1.9×) |
| [fileTree](/guide/plugins/file-tree) | +0.52 (1.0×) | −0.50 (1.0×) | +7.44 (3.3×) |
| [githubAlerts](/guide/plugins/github-alerts) | +0.97 (1.1×) | −2.50 (1.0×) | +7.47 (3.3×) |
| [imageSize](/guide/plugins/image-size) | +0.73 (1.0×) | −4.20 (1.0×) | +0.77 (1.2×) |
| [ins](/guide/plugins/ins) | +0.19 (1.0×) | +8.20 (1.0×) | +3.02 (1.9×) |
| [kbd](/guide/plugins/kbd) | −0.10 (1.0×) | +21.1 (1.1×) | +3.38 (2.0×) |
| [lightbox](/guide/plugins/lightbox) | +0.80 (1.0×) | +12.3 (1.1×) | +40.9 (14×) |
| [mark](/guide/plugins/mark) | +0.81 (1.0×) | +13.1 (1.1×) | +3.46 (2.1×) |
| [mermaidPele](/guide/plugins/mermaid-pele) | +1.39 (1.1×) | +0.80 (1.0×) | +9.74 (4.0×) |
| [prompt](/guide/plugins/prompt) | +0.71 (1.0×) | +8.10 (1.0×) | +4.50 (2.4×) |
| [ruby](/guide/plugins/ruby) | +0.73 (1.0×) | +13.2 (1.1×) | +6.66 (3.1×) |
| [sectionize](/guide/plugins/sectionize) | +0.57 (1.0×) | −13.1 (0.9×) | +14.2 (5.4×) |
| [slug](/guide/plugins/slug) | +0.39 (1.0×) | +13.2 (1.1×) | +40.5 (13×) |
| [spoiler](/guide/plugins/spoiler) | −1.30 (0.9×) | +12.3 (1.1×) | +3.32 (2.0×) |
| [squeezeParagraphs](/guide/plugins/squeeze-paragraphs) | +0.35 (1.0×) | +0.60 (1.0×) | +8.77 (3.7×) |
| [steps](/guide/plugins/steps) | +0.42 (1.0×) | −2.00 (1.0×) | +2.62 (1.8×) |
| [sub](/guide/plugins/sub) | +0.00 (1.0×) | −13.1 (0.9×) | −0.03 (1.0×) |
| [sup](/guide/plugins/sup) | −0.31 (1.0×) | −13.3 (0.9×) | −0.00 (1.0×) |
| [tabs](/guide/plugins/tabs) | +4.22 (1.2×) | +10.6 (1.0×) | +57.8 (19×) |
| [tags](/guide/plugins/tags) | +0.43 (1.0×) | −9.90 (1.0×) | +26.9 (9.3×) |
| [tabIcons](/guide/plugins/tab-icons) | −0.46 (1.0×) ¹ | +3.40 (1.0×) ¹ | +37.4 (13×) ¹ |
| [taskLists](/guide/plugins/task-lists) | −0.30 (1.0×) | −7.70 (1.0×) | +2.80 (1.9×) |
| [unwrapImages](/guide/plugins/unwrap-images) | −0.28 (1.0×) | −2.30 (1.0×) | +9.11 (3.8×) |

<!-- benchmarks:features:end -->

Read the small differences with care. A difference smaller than the round-to-round spread (under [How it was measured](#how-it-was-measured)) is noise, which is why some are below zero. The guide pages are each feature's documentation, so they hold more of each feature's syntax than a typical page does, and a feature's cost here depends on how much of it they hold.

¹ Measured alone, this feature did not change its own sample input in this engine: it works on what another feature makes ([autolinkHeadings](/guide/plugins/autolink-headings) links headings that have ids, which [slug](/guide/plugins/slug) gives them; [tabIcons](/guide/plugins/tab-icons) adds icons to [tabs](/guide/plugins/tabs)). Its time is the cost of looking, not of working.

### Scaling

One shape repeated 2,500 times and then 10,000 times, in one document, with the engine alone and GFM on. Each cell gives both times and, in brackets, how many times the first the second is. An engine whose time grows in step with the input shows 4×; above that, its time grows faster than the input.

<!-- benchmarks:scaling:start -->

| Shape | markdown-it | remark | Sätteri |
| --- | ---: | ---: | ---: |
| Paragraphs | 19.0 → 93.8 (4.9×) | 398 → 1,688 (4.2×) | 2.54 → 11.3 (4.5×) |
| Items of one list | 4.73 → 26.1 (5.5×) | 187 → 1,356 (7.2×) | 0.84 → 3.77 (4.5×) |
| Table rows | 5.13 → 34.5 (6.7×) | 592 → 6,638 (11×) | 0.70 → 3.50 (5.0×) |
| Emphasis runs in one paragraph | 8.24 → 43.4 (5.3×) | 189 → 2,827 (15×) | 0.88 → 4.36 (5.0×) |
| Bare URLs | 55.6 → 229 (4.1×) | 250 → 1,120 (4.5×) | 1.95 → 8.93 (4.6×) |

<!-- benchmarks:scaling:end -->

The shapes: a paragraph with emphasis, code and a link; items of one list; rows of one table; `*a* **b** ` repeated in one paragraph; and paragraphs that each hold a `www.` URL and an `https://` URL.

### What you install

The packages each engine needs to turn Markdown into HTML, with everything they depend on, as installed in this repository, each package counted once. Sätteri's native code is the binary for the machine measured; other platforms install a different binary, whose size is not measured here.

<!-- benchmarks:install:start -->

| Engine | Packages you add | Packages installed | Size on disk | Native code |
| --- | --- | ---: | ---: | --- |
| markdown-it | markdown-it 14.2.0 | 7 | 1.5 MB | None |
| remark | unified 11.0.5, remark-parse 11.0.0, remark-gfm 4.0.1, remark-rehype 11.1.2, rehype-stringify 10.0.1 | 84 | 2.9 MB | None |
| Sätteri | satteri 0.11.7 | 7 | 3.9 MB | `@bruits/satteri-win32-x64-msvc`, 3.5 MB |

<!-- benchmarks:install:end -->

## How it was measured

<!-- benchmarks:method:start -->

- Measured on 2026-12-18 with `node scripts/benchmark.mjs`.
- AMD Ryzen Threadripper 3970X 32-Core Processor, 64 logical cores, 128 GB; Windows 10 Pro 10.0.19045; Node v26.12.1.
- Input: 33 guide pages, 279 kB in all. Scaling shapes are generated by the script.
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
