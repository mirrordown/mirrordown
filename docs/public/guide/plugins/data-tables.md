---
title: data-tables
description: Color-codes the numbers of an ordinary GFM table when a header cell holds a direction arrow, from the cells' own units.
---

<style>
  @import url("../../markdown.css");
</style>

## Overview

The `data-tables` plugin colors the numbers of an ordinary GFM table when you put a direction arrow in a header cell: `⬆️` when higher is better, `⬇️` when lower is better, `↕️` when neither is. There is no other syntax. The cells themselves say what kind of scale they're on: ratios such as `2.5x` diverge around 1×, signed changes such as `−12%` diverge around 0, and plain magnitudes such as `120ms` or `85%` run from light to dark.

% Demo
> | Weights | Acc@1 ⬆️ | Params ⬇️ |
> | --- | ---: | ---: |
> | ResNet18 V1 | 69.758 | 11.7M |
> | ResNet50 V2 | 80.858 | 25.6M |
> | ConvNeXt Tiny V1 | 82.52 | 28.6M |
% Code
> ````markdown
> | Weights | Acc@1 ⬆️ | Params ⬇️ |
> | --- | ---: | ---: |
> | ResNet18 V1 | 69.758 | 11.7M |
> | ResNet50 V2 | 80.858 | 25.6M |
> | ConvNeXt Tiny V1 | 82.52 | 28.6M |
> ````

The HTML carries no colors. Each colored cell gets the scale it is on and its step, and the stylesheet maps the steps to colors, so a page can restyle them. The arrow is wrapped so screen readers say what it means, and the best value is outlined and named:

```html
<table class="markdown-data-table">
  <thead>
    <tr>
      <th>Weights</th>
      <th>Acc@1 <span class="markdown-data-arrow" role="img" aria-label="higher is better">⬆️</span></th>
      …
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>ResNet18 V1</td>
      <td data-scale="sequential" data-step="0">69.758</td>
      <td data-scale="sequential" data-step="15" data-best="">11.7M<span class="markdown-data-best"> (best)</span></td>
    </tr>
    …
  </tbody>
</table>
```

Where the plugin isn't installed, such as on GitHub, the table is an ordinary table with arrows in its header, which still says which way is better. A table with no arrow is left exactly as it was, byte for byte.

The colors are [Spectrum](https://spectrum.adobe.com/page/color-for-data-visualization/)'s data visualization palettes, and the benchmark tables follow [Vocs](https://vocs.dev)' benchmark tables.

## Syntax

### The arrows

| Arrow | Also written | Meaning |
| --- | --- | --- |
| `⬆️` | `⬆`, `↑` | higher is better |
| `⬇️` | `⬇`, `↓` | lower is better |
| `↕️` | `↕` | no better or worse: the color shows only how large a value is |

The emoji work with or without their variation selector, as emoji pickers and keyboards give them. Only the first arrow in a cell counts, and only in the cell's text: an arrow in a code span (`` `⬆️` ``) is text.

### Where the arrow goes

Where you put the arrow decides which cells it covers:

- **In the first header cell** (the corner): the whole table except its first column, on one scale.
- **In any other header cell**: that column.
- **In the first cell of a body row**: that row, except its first cell.

The first column holds the rows' names and is never colored. A cell covered by more than one arrow belongs to the narrowest alone: a column's over a row's, a row's over the table's. Each arrow's scale is read only from the cells that belong to it, so a column with its own arrow takes no part in the table's scale and can hold another unit: a table of build times can end with a `Size ⬇️` column.

If the cells that belong to an arrow hold no number, or numbers of different kinds (sizes and times, say), that arrow colors nothing and stays as you wrote it. A table whose arrows color nothing is left exactly as it was.

## How the cells are read

A cell is a number when its text, trimmed, is an optional sign (`+`, `-` or `−`), digits with optional `,` between groups of three and an optional decimal part, then an optional unit. Spaces may follow the sign and come before the unit. Units are case-sensitive and belong to families:

| Family | Units |
| --- | --- |
| ratio | `x`, `×` |
| percent | `%` |
| time | `ns`, `µs` (the micro sign or the Greek letter mu) or `us`, `ms`, `s` |
| size | `B`, `kB` or `KB`, `MB`, `GB` |
| number | no unit, `K` (thousands), `M` (millions) |

Anything else is text and is left alone, including the marks for a missing value: `—`, `–`, `-`, `n/a` and an empty cell. A code span counts by its text, so `` `1,024` `` is a number; an image's description doesn't count.

The numbers an arrow covers are colored only when they are all of one family. Then the first of these rules that fits decides the scale:

1. **Ratios, all above zero,** diverge around 1×, on a log scale, so 0.5× and 2× sit equally far from the middle.
2. **Any value written with a sign, or any negative value,** diverges around 0.
3. **A whole-table arrow `⬆️` or `⬇️` over times or sizes** compares each cell with the first number of its own row, on a log scale. The first column of numbers lands in the middle, and every other cell shows how much faster or slower it is. A zero, or a row whose first number is zero, is left uncolored.
4. **Anything else** is sequential, from the smallest value to the largest. Percentages without a sign run from 0 to 100% instead, since a share is read against the whole. When every value is the same (outside percentages), nothing is colored.

**Diverging scales** have 15 steps, from the worst end (0) to the best (14), with "no change" in the middle (7). The largest difference from the middle reaches an end, and the steps are spaced evenly from there, so data that only improves uses only the good half: the palette is cropped, never stretched. With `↕️`, the higher side is the blue one.

**Sequential scales** have 16 steps, from the lightest (0) to the darkest (15). With `⬇️` the ramp is flipped, so darker always means better when there is a direction; with `↕️`, darker means larger. In a sequential scale with `⬆️` or `⬇️`, every cell holding the best value is marked best: bold, outlined, and named for screen readers. Ties are all best. Diverging scales mark no best: the side already says it.

## Examples

### Benchmarks

[esbuild](https://esbuild.github.io/)'s published benchmark: a production bundle of 10 copies of three.js, with minification and source maps. The arrow in the corner covers the whole table, and the times are compared with the first column, esbuild's.

% Demo
> | Bundle time ⬇️ | esbuild | parcel 2 | rollup 4 + terser | webpack 5 |
> | --- | ---: | ---: | ---: | ---: |
> | 10 × three.js | 0.39s | 14.91s | 34.10s | 41.21s |
% Code
> ````markdown
> | Bundle time ⬇️ | esbuild | parcel 2 | rollup 4 + terser | webpack 5 |
> | --- | ---: | ---: | ---: | ---: |
> | 10 × three.js | 0.39s | 14.91s | 34.10s | 41.21s |
> ````

The same kind of table written as ratios, as Vocs' benchmark docs show it. On a log scale, 0.4× and 2.5× are about as far from 1× as each other.

% Demo
> | suite ⬇️ | Octane | React 19 | Preact 10 | Solid 2.0 |
> | --- | --- | --- | --- | --- |
> | js-framework | 1x | 2.5x | 2.4x | 1.1x |
> | chat-stream | 1x | 3.7x | 2.5x | 1.4x |
> | memo-wall | 1x | 6.1x | 7.6x | 0.40x |
> | signal-favoring | 1x | 5.9x | 3.3x | 0.69x |
> | async-waterfall | 1x | 12x | 9.0x | — |
> | bundle-size | 1x | 0.97x | 0.59x | 0.70x |
% Code
> ````markdown
> | suite ⬇️ | Octane | React 19 | Preact 10 | Solid 2.0 |
> | --- | --- | --- | --- | --- |
> | js-framework | 1x | 2.5x | 2.4x | 1.1x |
> | chat-stream | 1x | 3.7x | 2.5x | 1.4x |
> | memo-wall | 1x | 6.1x | 7.6x | 0.40x |
> | signal-favoring | 1x | 5.9x | 3.3x | 0.69x |
> | async-waterfall | 1x | 12x | 9.0x | — |
> | bundle-size | 1x | 0.97x | 0.59x | 0.70x |
> ````

### Release changes: the notation picks the scale

TypeScript 5.0's performance table, "Time or Size Relative to TS 4.9", from its [announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-5-0/). The same data, written three ways, gets three scales.

As published, unsigned percentages are shares: a sequential scale from 0 to 100%, where 59% is simply the smallest, and the best with `⬇️`.

% Demo
> | Scenario | Relative to TS 4.9 ⬇️ |
> | --- | ---: |
> | material-ui build time | 90% |
> | TypeScript Compiler startup time | 89% |
> | Playwright build time | 88% |
> | TypeScript Compiler self-build time | 87% |
> | Outlook Web build time | 82% |
> | VS Code build time | 80% |
> | typescript npm Package Size | 59% |
% Code
> ````markdown
> | Scenario | Relative to TS 4.9 ⬇️ |
> | --- | ---: |
> | material-ui build time | 90% |
> | TypeScript Compiler startup time | 89% |
> | Playwright build time | 88% |
> | TypeScript Compiler self-build time | 87% |
> | Outlook Web build time | 82% |
> | VS Code build time | 80% |
> | typescript npm Package Size | 59% |
> ````

As ratios, they diverge around 1×. Every value is an improvement, so only the good half of the palette is used.

% Demo
> | Scenario | Relative to TS 4.9 ⬇️ |
> | --- | ---: |
> | material-ui build time | 0.90x |
> | TypeScript Compiler startup time | 0.89x |
> | Playwright build time | 0.88x |
> | TypeScript Compiler self-build time | 0.87x |
> | Outlook Web build time | 0.82x |
> | VS Code build time | 0.80x |
> | typescript npm Package Size | 0.59x |
% Code
> ````markdown
> | Scenario | Relative to TS 4.9 ⬇️ |
> | --- | ---: |
> | material-ui build time | 0.90x |
> | TypeScript Compiler startup time | 0.89x |
> | Playwright build time | 0.88x |
> | TypeScript Compiler self-build time | 0.87x |
> | Outlook Web build time | 0.82x |
> | VS Code build time | 0.80x |
> | typescript npm Package Size | 0.59x |
> ````

As signed changes, they diverge around 0, again on the good side only.

% Demo
> | Scenario | Change from TS 4.9 ⬇️ |
> | --- | ---: |
> | material-ui build time | −10% |
> | TypeScript Compiler startup time | −11% |
> | Playwright build time | −12% |
> | TypeScript Compiler self-build time | −13% |
> | Outlook Web build time | −18% |
> | VS Code build time | −20% |
> | typescript npm Package Size | −41% |
% Code
> ````markdown
> | Scenario | Change from TS 4.9 ⬇️ |
> | --- | ---: |
> | material-ui build time | −10% |
> | TypeScript Compiler startup time | −11% |
> | Playwright build time | −12% |
> | TypeScript Compiler self-build time | −13% |
> | Outlook Web build time | −18% |
> | VS Code build time | −20% |
> | typescript npm Package Size | −41% |
> ````

### Model evaluation

torchvision's ImageNet-1K classification weights, single crop, from its [models table](https://docs.pytorch.org/vision/stable/models.html). Each column is its own metric with its own unit and direction, so each has its own arrow, its own scale and its own best.

% Demo
> | Weights | Acc@1 ⬆️ | Acc@5 ⬆️ | Params ⬇️ | GFLOPS ⬇️ |
> | --- | ---: | ---: | ---: | ---: |
> | ResNet18 V1 | 69.758 | 89.078 | 11.7M | 1.81 |
> | ResNet50 V2 | 80.858 | 95.434 | 25.6M | 4.09 |
> | MobileNet V3 Large V2 | 75.274 | 92.566 | 5.5M | 0.22 |
> | EfficientNet B0 V1 | 77.692 | 93.532 | 5.3M | 0.39 |
> | ConvNeXt Tiny V1 | 82.52 | 96.146 | 28.6M | 4.46 |
> | ViT B/16 V1 | 81.072 | 95.318 | 86.6M | 17.56 |
> | Swin T V1 | 81.474 | 95.776 | 28.3M | 4.49 |
> | RegNet Y 1.6GF V2 | 80.876 | 95.444 | 11.2M | 1.61 |
% Code
> ````markdown
> | Weights | Acc@1 ⬆️ | Acc@5 ⬆️ | Params ⬇️ | GFLOPS ⬇️ |
> | --- | ---: | ---: | ---: | ---: |
> | ResNet18 V1 | 69.758 | 89.078 | 11.7M | 1.81 |
> | ResNet50 V2 | 80.858 | 95.434 | 25.6M | 4.09 |
> | MobileNet V3 Large V2 | 75.274 | 92.566 | 5.5M | 0.22 |
> | EfficientNet B0 V1 | 77.692 | 93.532 | 5.3M | 0.39 |
> | ConvNeXt Tiny V1 | 82.52 | 96.146 | 28.6M | 4.46 |
> | ViT B/16 V1 | 81.072 | 95.318 | 86.6M | 17.56 |
> | Swin T V1 | 81.474 | 95.776 | 28.3M | 4.49 |
> | RegNet Y 1.6GF V2 | 80.876 | 95.444 | 11.2M | 1.61 |
> ````

### Correlation

Pearson correlation between the four measurements of Fisher's Iris dataset (150 flowers), computed from [seaborn-data](https://github.com/mwaskom/seaborn-data)'s `iris.csv`. Nobody writes `+0.87`, so a single negative value is enough to make the scale diverge around 0. The corner cell is usually empty, which makes it a natural place for `↕️`.

% Demo
> | ↕️ | Sepal length | Sepal width | Petal length | Petal width |
> | --- | ---: | ---: | ---: | ---: |
> | Sepal length | 1.00 | −0.12 | 0.87 | 0.82 |
> | Sepal width | −0.12 | 1.00 | −0.43 | −0.37 |
> | Petal length | 0.87 | −0.43 | 1.00 | 0.96 |
> | Petal width | 0.82 | −0.37 | 0.96 | 1.00 |
% Code
> ````markdown
> | ↕️ | Sepal length | Sepal width | Petal length | Petal width |
> | --- | ---: | ---: | ---: | ---: |
> | Sepal length | 1.00 | −0.12 | 0.87 | 0.82 |
> | Sepal width | −0.12 | 1.00 | −0.43 | −0.37 |
> | Petal length | 0.87 | −0.43 | 1.00 | 0.96 |
> | Petal width | 0.82 | −0.37 | 0.96 | 1.00 |
> ````

### Heat map

Monthly npm downloads of six bundlers in 2025, in millions, summed from the [npm downloads API](https://github.com/npm/registry/blob/main/docs/download-counts.md). Where the arrow goes changes the story.

In the corner, one scale covers the whole table and compares the bundlers. Vite's August spike (473M, against about 160M on either side) washes out every other cell: on a linear scale, one outlier takes most of the range.

% Demo
> | 2025 ↕️ | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
> | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
> | vite | 80.4M | 85.4M | 97.7M | 112.9M | 118.8M | 128.5M | 142.9M | 473.0M | 161.9M | 168.6M | 162.6M | 168.2M |
> | webpack | 112.9M | 116.5M | 124.8M | 127.6M | 131.6M | 150.6M | 152.7M | 131.7M | 139.0M | 153.0M | 141.0M | 134.9M |
> | rollup | 115.9M | 122.7M | 135.2M | 150.2M | 160.2M | 182.6M | 192.4M | 194.2M | 203.5M | 220.3M | 215.0M | 216.2M |
> | esbuild | 186.1M | 196.6M | 220.0M | 241.1M | 250.7M | 264.8M | 287.5M | 296.4M | 301.1M | 306.8M | 302.3M | 321.9M |
> | @rspack/core | 2.4M | 3.1M | 4.1M | 5.2M | 5.9M | 6.5M | 7.6M | 7.8M | 9.2M | 10.3M | 9.8M | 10.0M |
> | parcel | 0.8M | 0.8M | 1.0M | 1.1M | 1.0M | 1.2M | 1.2M | 1.0M | 1.0M | 1.2M | 1.1M | 1.0M |
% Code
> ````markdown
> | 2025 ↕️ | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
> | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
> | vite | 80.4M | 85.4M | 97.7M | 112.9M | 118.8M | 128.5M | 142.9M | 473.0M | 161.9M | 168.6M | 162.6M | 168.2M |
> | webpack | 112.9M | 116.5M | 124.8M | 127.6M | 131.6M | 150.6M | 152.7M | 131.7M | 139.0M | 153.0M | 141.0M | 134.9M |
> | rollup | 115.9M | 122.7M | 135.2M | 150.2M | 160.2M | 182.6M | 192.4M | 194.2M | 203.5M | 220.3M | 215.0M | 216.2M |
> | esbuild | 186.1M | 196.6M | 220.0M | 241.1M | 250.7M | 264.8M | 287.5M | 296.4M | 301.1M | 306.8M | 302.3M | 321.9M |
> | @rspack/core | 2.4M | 3.1M | 4.1M | 5.2M | 5.9M | 6.5M | 7.6M | 7.8M | 9.2M | 10.3M | 9.8M | 10.0M |
> | parcel | 0.8M | 0.8M | 1.0M | 1.1M | 1.0M | 1.2M | 1.2M | 1.0M | 1.0M | 1.2M | 1.1M | 1.0M |
> ````

In each row's first cell, each row gets a scale of its own and shows that package's year instead.

% Demo
> | 2025 | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
> | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
> | vite ↕️ | 80.4M | 85.4M | 97.7M | 112.9M | 118.8M | 128.5M | 142.9M | 473.0M | 161.9M | 168.6M | 162.6M | 168.2M |
> | webpack ↕️ | 112.9M | 116.5M | 124.8M | 127.6M | 131.6M | 150.6M | 152.7M | 131.7M | 139.0M | 153.0M | 141.0M | 134.9M |
> | rollup ↕️ | 115.9M | 122.7M | 135.2M | 150.2M | 160.2M | 182.6M | 192.4M | 194.2M | 203.5M | 220.3M | 215.0M | 216.2M |
> | esbuild ↕️ | 186.1M | 196.6M | 220.0M | 241.1M | 250.7M | 264.8M | 287.5M | 296.4M | 301.1M | 306.8M | 302.3M | 321.9M |
> | @rspack/core ↕️ | 2.4M | 3.1M | 4.1M | 5.2M | 5.9M | 6.5M | 7.6M | 7.8M | 9.2M | 10.3M | 9.8M | 10.0M |
> | parcel ↕️ | 0.8M | 0.8M | 1.0M | 1.1M | 1.0M | 1.2M | 1.2M | 1.0M | 1.0M | 1.2M | 1.1M | 1.0M |
% Code
> ````markdown
> | 2025 | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec |
> | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
> | vite ↕️ | 80.4M | 85.4M | 97.7M | 112.9M | 118.8M | 128.5M | 142.9M | 473.0M | 161.9M | 168.6M | 162.6M | 168.2M |
> | webpack ↕️ | 112.9M | 116.5M | 124.8M | 127.6M | 131.6M | 150.6M | 152.7M | 131.7M | 139.0M | 153.0M | 141.0M | 134.9M |
> | rollup ↕️ | 115.9M | 122.7M | 135.2M | 150.2M | 160.2M | 182.6M | 192.4M | 194.2M | 203.5M | 220.3M | 215.0M | 216.2M |
> | esbuild ↕️ | 186.1M | 196.6M | 220.0M | 241.1M | 250.7M | 264.8M | 287.5M | 296.4M | 301.1M | 306.8M | 302.3M | 321.9M |
> | @rspack/core ↕️ | 2.4M | 3.1M | 4.1M | 5.2M | 5.9M | 6.5M | 7.6M | 7.8M | 9.2M | 10.3M | 9.8M | 10.0M |
> | parcel ↕️ | 0.8M | 0.8M | 1.0M | 1.1M | 1.0M | 1.2M | 1.2M | 1.0M | 1.0M | 1.2M | 1.1M | 1.0M |
> ````

## What isn't read

The plugin reads arrows and numbers, nothing else:

- **States** such as `✅`, `🚩` and `❌` are text. In a support table they mean good and bad, but in a license table `✅` only means "applies", so they are not colored.
- **Targets and bands** (a 5 kB budget, Lighthouse's 50 and 90) can't be said in a cell, so a scale always runs over the data, or 0 to 100% for percentages.
- **A table without an arrow** is left exactly as it was, byte for byte, and so is one whose arrows color nothing.

Alignment is yours: the plugin doesn't right-align numbers, so write `---:` under a column of them as usual.

## Accessibility

The colors never carry meaning alone. The arrow stays in the header, as an image whose label says what it means (`higher is better`), and the numbers stay in their cells. The best values are bold and outlined, and each ends with a visually hidden ` (best)`, so a screen reader announces it. The text on every step of the default palettes reaches a contrast of at least 4.5:1, in light and dark.

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `labels` | `{ up?, down?, neutral?, best? }` | `higher is better`, `lower is better`, `no better or worse`, ` (best)` | What screen readers hear for each arrow, and the hidden text ending a best cell (leading space included), for sites in another language. Each falls back to its default on its own. |

```ts
dataTables({
  labels: {
    up: "plus haut, mieux c'est",
    down: "plus bas, mieux c'est",
    neutral: "ni mieux ni pire",
    best: " (le meilleur)",
  },
});
```

## Customization

The stylesheet keeps its rules in `@layer markdown-data-tables`, so any unlayered CSS you write overrides them. Each step's color, and the color of the text on it, is a custom property you can set on the table or any ancestor:

```css
.content {
  /* Sequential steps, 0 (lightest) to 15 (darkest) */
  --markdown-data-tables-sequential-0: oklch(98.08% 0.0286 156.66);
  --markdown-data-tables-sequential-0-text: #000;
  /* Diverging steps, 0 (worst) to 14 (best), 7 in the middle */
  --markdown-data-tables-diverging-14: oklch(24.45% 0.0914 266.35);
  --markdown-data-tables-diverging-14-text: #fff;
}
```

Any CSS color notation works, and each color falls back to its default on its own: set some steps and the others keep theirs, and an invalid value is ignored. The defaults are Spectrum's cerulean for sequential steps and red-blue for diverging ones. The text is black or white, whichever reaches 4.5:1 on the step.

On a dark page (`color-scheme: dark`), each fill is mixed 28% of the way toward the page's canvas color, so the lightest steps don't glare; the steps keep their order. The default text colors account for it.

The best cells are styled with `td[data-best]`, and the cells of each scale with `td[data-scale="sequential"]` and `td[data-scale="diverging"]`:

```css
.markdown-data-table td[data-best] {
  box-shadow: none;
  text-decoration: underline;
}
```

### Other palettes

Spectrum has more palettes. Each block below sets one, with the text colors that differ from the defaults' so every step keeps 4.5:1 in light and dark. Spectrum's rose has a stray purple at rose-700 (`#8967b4`), step 6 here; the block uses `#ed66b4`, between its neighbors.

```css
/* viridis */
.markdown-data-table {
  --markdown-data-tables-sequential-0: oklch(91.77% 0.1859 102.11);
  --markdown-data-tables-sequential-1: oklch(87.12% 0.1927 114.89);
  --markdown-data-tables-sequential-2: oklch(82.49% 0.1930 126.57);
  --markdown-data-tables-sequential-3: oklch(77.90% 0.1842 137.01);
  --markdown-data-tables-sequential-4: oklch(73.61% 0.1667 147.17);
  --markdown-data-tables-sequential-5: oklch(69.43% 0.1447 157.82);
  --markdown-data-tables-sequential-6: oklch(65.42% 0.1225 169.39);
  --markdown-data-tables-sequential-7: oklch(61.40% 0.1020 183.82);
  --markdown-data-tables-sequential-8: oklch(57.43% 0.0884 200.98);
  --markdown-data-tables-sequential-9: oklch(53.50% 0.0816 220.20);
  --markdown-data-tables-sequential-10: oklch(49.73% 0.0842 241.41);
  --markdown-data-tables-sequential-11: oklch(45.70% 0.0952 261.93);
  --markdown-data-tables-sequential-12: oklch(41.95% 0.1095 278.63);
  --markdown-data-tables-sequential-13: oklch(37.76% 0.1264 293.62);
  --markdown-data-tables-sequential-14: oklch(33.42% 0.1354 305.83);
  --markdown-data-tables-sequential-15: oklch(28.50% 0.1366 318.11);
}

/* magma */
.markdown-data-table {
  --markdown-data-tables-sequential-0: oklch(97.85% 0.0790 108.55);
  --markdown-data-tables-sequential-1: oklch(91.21% 0.0859 84.24);
  --markdown-data-tables-sequential-2: oklch(84.93% 0.1045 63.79);
  --markdown-data-tables-sequential-3: oklch(78.88% 0.1310 47.92);
  --markdown-data-tables-sequential-4: oklch(73.02% 0.1580 36.01);
  --markdown-data-tables-sequential-5: oklch(67.45% 0.1797 24.34);
  --markdown-data-tables-sequential-6: oklch(62.06% 0.1849 12.08);
  --markdown-data-tables-sequential-7: oklch(56.91% 0.1784 358.85);
  --markdown-data-tables-sequential-8: oklch(51.71% 0.1717 345.72);
  --markdown-data-tables-sequential-9: oklch(46.59% 0.1672 332.74);
  --markdown-data-tables-sequential-10: oklch(41.62% 0.1659 321.01);
  --markdown-data-tables-sequential-11: oklch(36.53% 0.1639 308.54);
  --markdown-data-tables-sequential-12: oklch(30.90% 0.1493 296.80);
  --markdown-data-tables-sequential-13: oklch(24.07% 0.1007 288.27);
  --markdown-data-tables-sequential-14: oklch(16.24% 0.0543 281.88);
  --markdown-data-tables-sequential-15: oklch(4.82% 0.0334 264.05);
  --markdown-data-tables-sequential-5-text: light-dark(#000, #fff);
  --markdown-data-tables-sequential-7-text: #fff;
  --markdown-data-tables-sequential-8-text: #fff;
}

/* rose */
.markdown-data-table {
  --markdown-data-tables-sequential-0: oklch(97.00% 0.0312 84.59);
  --markdown-data-tables-sequential-1: oklch(92.44% 0.0385 27.76);
  --markdown-data-tables-sequential-2: oklch(88.04% 0.0666 4.49);
  --markdown-data-tables-sequential-3: oklch(83.50% 0.0961 355.88);
  --markdown-data-tables-sequential-4: oklch(79.05% 0.1259 351.39);
  --markdown-data-tables-sequential-5: oklch(74.54% 0.1557 348.98);
  --markdown-data-tables-sequential-6: oklch(69.97% 0.1861 347.23);
  --markdown-data-tables-sequential-7: oklch(65.67% 0.2130 346.06);
  --markdown-data-tables-sequential-8: oklch(60.61% 0.2064 343.87);
  --markdown-data-tables-sequential-9: oklch(55.66% 0.1960 340.86);
  --markdown-data-tables-sequential-10: oklch(50.52% 0.1859 336.55);
  --markdown-data-tables-sequential-11: oklch(45.53% 0.1746 331.01);
  --markdown-data-tables-sequential-12: oklch(40.57% 0.1622 323.23);
  --markdown-data-tables-sequential-13: oklch(35.33% 0.1505 312.26);
  --markdown-data-tables-sequential-14: oklch(30.29% 0.1417 294.98);
  --markdown-data-tables-sequential-15: oklch(25.02% 0.1467 264.04);
}

/* forest */
.markdown-data-table {
  --markdown-data-tables-sequential-0: oklch(99.20% 0.0402 107.11);
  --markdown-data-tables-sequential-1: oklch(94.22% 0.0757 123.07);
  --markdown-data-tables-sequential-2: oklch(89.14% 0.1125 128.45);
  --markdown-data-tables-sequential-3: oklch(84.07% 0.1509 131.80);
  --markdown-data-tables-sequential-4: oklch(79.34% 0.1495 135.71);
  --markdown-data-tables-sequential-5: oklch(74.68% 0.1479 139.26);
  --markdown-data-tables-sequential-6: oklch(69.97% 0.1468 142.91);
  --markdown-data-tables-sequential-7: oklch(65.09% 0.1425 146.39);
  --markdown-data-tables-sequential-8: oklch(60.40% 0.1350 148.94);
  --markdown-data-tables-sequential-9: oklch(55.96% 0.1210 151.68);
  --markdown-data-tables-sequential-10: oklch(51.49% 0.1060 155.23);
  --markdown-data-tables-sequential-11: oklch(46.88% 0.0923 159.82);
  --markdown-data-tables-sequential-12: oklch(42.26% 0.0772 167.33);
  --markdown-data-tables-sequential-13: oklch(37.86% 0.0644 176.57);
  --markdown-data-tables-sequential-14: oklch(33.41% 0.0538 193.01);
  --markdown-data-tables-sequential-15: oklch(28.79% 0.0506 213.85);
  --markdown-data-tables-sequential-6-text: #000;
  --markdown-data-tables-sequential-9-text: light-dark(#000, #fff);
}

/* red-yellow-blue */
.markdown-data-table {
  --markdown-data-tables-diverging-0: oklch(26.29% 0.1025 4.97);
  --markdown-data-tables-diverging-1: oklch(37.13% 0.1303 7.80);
  --markdown-data-tables-diverging-2: oklch(48.19% 0.1580 10.79);
  --markdown-data-tables-diverging-3: oklch(58.71% 0.1462 20.12);
  --markdown-data-tables-diverging-4: oklch(69.15% 0.1335 32.57);
  --markdown-data-tables-diverging-5: oklch(79.15% 0.0968 47.12);
  --markdown-data-tables-diverging-6: oklch(89.22% 0.0640 66.85);
  --markdown-data-tables-diverging-7: oklch(99.22% 0.0390 107.09);
  --markdown-data-tables-diverging-8: oklch(88.12% 0.0460 164.38);
  --markdown-data-tables-diverging-9: oklch(77.23% 0.0555 201.94);
  --markdown-data-tables-diverging-10: oklch(66.67% 0.0789 223.62);
  --markdown-data-tables-diverging-11: oklch(56.02% 0.0931 241.00);
  --markdown-data-tables-diverging-12: oklch(45.81% 0.1128 252.32);
  --markdown-data-tables-diverging-13: oklch(35.30% 0.1029 260.05);
  --markdown-data-tables-diverging-14: oklch(24.82% 0.0913 269.71);
  --markdown-data-tables-diverging-3-text: light-dark(#000, #fff);
}

/* orange-yellow-seafoam */
.markdown-data-table {
  --markdown-data-tables-diverging-0: oklch(28.91% 0.1186 29.23);
  --markdown-data-tables-diverging-1: oklch(39.30% 0.1212 36.96);
  --markdown-data-tables-diverging-2: oklch(49.70% 0.1305 46.02);
  --markdown-data-tables-diverging-3: oklch(59.81% 0.1386 54.59);
  --markdown-data-tables-diverging-4: oklch(69.80% 0.1461 61.91);
  --markdown-data-tables-diverging-5: oklch(79.98% 0.1355 69.93);
  --markdown-data-tables-diverging-6: oklch(89.53% 0.0955 79.95);
  --markdown-data-tables-diverging-7: oklch(99.20% 0.0402 107.11);
  --markdown-data-tables-diverging-8: oklch(88.44% 0.0501 165.44);
  --markdown-data-tables-diverging-9: oklch(77.52% 0.0809 186.57);
  --markdown-data-tables-diverging-10: oklch(67.11% 0.0955 193.35);
  --markdown-data-tables-diverging-11: oklch(55.57% 0.0860 201.19);
  --markdown-data-tables-diverging-12: oklch(46.68% 0.0777 197.21);
  --markdown-data-tables-diverging-13: oklch(36.79% 0.0626 197.93);
  --markdown-data-tables-diverging-14: oklch(26.59% 0.0452 197.14);
  --markdown-data-tables-diverging-3-text: light-dark(#000, #fff);
  --markdown-data-tables-diverging-11-text: light-dark(#000, #fff);
}
```

## Usage

% Remark
> A rehype plugin. It reads tables, which come from [remark-gfm](https://github.com/remarkjs/remark-gfm).
>
> ```sh
> npm install @mirrordown/remd-data-tables
> ```
%% Unified
> ```ts
> import { unified } from "unified";
> import remarkParse from "remark-parse";
> import remarkGfm from "remark-gfm";
> import remarkRehype from "remark-rehype";
> import rehypeStringify from "rehype-stringify";
> import { rehypeDataTables } from "@mirrordown/remd-data-tables";
> import "@mirrordown/remd-data-tables/data-tables.css";
>
> const processor = unified()
>   .use(remarkParse)
>   .use(remarkGfm)
>   .use(remarkRehype)
>   .use(rehypeDataTables)
>   .use(rehypeStringify);
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { rehypeDataTables } from "@mirrordown/remd-data-tables";
>
> export default defineConfig({
>   markdown: {
>     rehypePlugins: [rehypeDataTables],
>   },
> });
>
> // In your layout:
> import "@mirrordown/remd-data-tables/data-tables.css";
> ```
% Markdown-It
> ```sh
> npm install @mirrordown/mdit-data-tables
> ```
>
> markdown-it reads GFM tables by itself. The plugin runs last among the core rules, so the order you install it in doesn't matter: attributes have already left their cells when it reads them.
%% Standalone
> ```ts
> import MarkdownIt from "markdown-it";
> import { dataTables } from "@mirrordown/mdit-data-tables";
> import "@mirrordown/mdit-data-tables/styles";
>
> const md = new MarkdownIt().use(dataTables);
> ```
%% VitePress
> ```ts
> // .vitepress/config.ts
> import { defineConfig } from "vitepress";
> import { dataTables } from "@mirrordown/mdit-data-tables";
> import "@mirrordown/mdit-data-tables/styles";
>
> export default defineConfig({
>   markdown: {
>     config: (md) => md.use(dataTables),
>   },
> });
> ```
% Sätteri
> ```sh
> npm install @mirrordown/sat-data-tables
> ```
>
> A hast plugin. Tables come from Sätteri's `gfm` feature, on by default. A document whose source holds no arrow (and no `&`, which could spell one) gets no plugin at all, so its tables are never read from JavaScript.
%% Standalone
> ```ts
> import { markdownToHtml } from "satteri";
> import { satteriDataTables } from "@mirrordown/sat-data-tables";
> import "@mirrordown/sat-data-tables/data-tables.css";
>
> const { html } = markdownToHtml(source, {
>   hastPlugins: [satteriDataTables()],
> });
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { satteri } from "@astrojs/markdown-satteri";
> import { satteriDataTables } from "@mirrordown/sat-data-tables";
>
> export default defineConfig({
>   markdown: {
>     processor: satteri({ hastPlugins: [satteriDataTables()] }),
>   },
> });
>
> // In your layout:
> import "@mirrordown/sat-data-tables/data-tables.css";
> ```
