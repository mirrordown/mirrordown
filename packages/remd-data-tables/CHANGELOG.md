# Changelog



## 0.1.2
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.1
<sub>2026-12-26</sub>

- *(patch)*
  Now on JSR as well. The previous version reached npm only: the `@mirrordown` scope had hit JSR's limit of 100 packages, so `@mirrordown/remd-data-tables` and `@mirrordown/sat-data-tables` could not be claimed there, and the remark and Sätteri presets, which include them, waited with them. The limit has been raised. Nothing in the packages changed.

## 0.1.0
<sub>2026-12-22</sub>

- *(minor)*
  New plugin set `data-tables`: the numbers of a GFM table are colored when a header cell holds a direction arrow, and the table gets a frame, a legend and an optional sort script. The presets turn it on by default.

  - **New: `@mirrordown/mdit-data-tables`, `@mirrordown/remd-data-tables`, `@mirrordown/sat-data-tables`.** A benchmark or a model comparison is a table of numbers that a reader has to compare cell by cell. Put `⬆️` (higher is better), `⬇️` (lower is better) or `↕️` (neither) in a header cell, and each number gets a step on a color scale, with the best value marked.

    ```markdown
    | Model | Acc@1 ⬆️ |
    | --- | --- |
    | ResNet18 | 69.8 |
    | ConvNeXt | 82.5 |
    ```

    Renders as `<div class="markdown-data-table">` holding a scroll region (`<div class="markdown-data-table-scroll" role="region" tabindex="0" aria-label="Data table">`) around the table, and a legend (`<div class="markdown-data-table-legend" aria-hidden="true">`) with `Worse`, a ramp and `Better`, and the outlined `best`. The arrow is `<span class="markdown-data-arrow" data-arrow="up" role="img" aria-label="higher is better">⬆️</span>`, and the cells are `<td data-numeric="" data-value="69.8" data-scale="sequential" data-step="0">69.8</td>` and `<td data-numeric="" data-value="82.5" data-scale="sequential" data-step="15" data-best="">82.5<span class="markdown-data-best"> (best)</span></td>`. The three engines write the same bytes.

  - **The cells pick the scale.** Ratios (`2.5x`) diverge around 1× on a log scale, signed or negative values (`−12%`) around 0, a whole table of times or sizes is compared with each row's first value, and anything else is a range, percentages over 0 to 100%. An arrow in the corner covers the table, in a header its column, in a row's first cell that row. With `↕️` the scale is the neutral kind, so there are four: `sequential`, `sequential-neutral`, `diverging` and `diverging-neutral`.

  - **One ramp to a table.** When a table's arrows would take different kinds of scale, they all take the plainest one any of them needs, so one legend explains every color: ranges when only some would diverge, and low to high when only some have a better end.

    ```markdown
    |  | one | two | three |
    | --- | --- | --- | --- |
    | Time ⬇️ | 20 ms | 300 ms | 4 ms |
    | Against the first ⬇️ | 1x | 15x | 0.2x |
    ```

    Both rows are `data-scale="sequential"`, each with its best value marked, under a legend of one ramp: the ratios do not diverge around 1× beside the times.

  - **Columns of numbers and gaps.** A column holding numbers and otherwise only `—`, `–`, `-`, `n/a` or empty cells is marked `data-numeric`, its numbers right-aligned in tabular figures, and its gaps `data-missing`, drawn hatched. A column you aligned keeps your alignment. Each number carries its value in its unit's base in `data-value`, so `5 ms` sorts before `2 s`.

  - **The stylesheet.** Soft fills in each palette's hue, the number on a fill and a best value's outline tinted in the same hue, a dashed baseline for the middle of a diverging scale, arrow icons over the emoji, a sticky first column, and the emoji back in forced colors. Each kind has its own palette, Spectrum's cerulean, viridis, red-blue and orange-yellow-seafoam by default, every step a custom property (`--markdown-data-tables-sequential-neutral-3`), and the frame's surface, header, hover, border, muted text and focus ring are custom properties too. Any CSS color notation works, and each falls back to its default on its own. Only a step's hue is used, so for any palette, on the default surface and at about 16px, a number on its fill reaches APCA Lc 75 in light and Lc 68 in dark.

  - **An optional sort script**, `@mirrordown/{mdit,remd,sat}-data-tables/client`. Each header becomes a button that sorts ascending, descending, then back to the written order, with `aria-sort` and a polite announcement. Without it the table reads and scrolls the same, and nothing looks clickable.

    ```ts
    import "@mirrordown/sat-data-tables/client";
    ```

  - **A table without an arrow is untouched.** It renders byte for byte as it would without the plugin, and so does one whose arrows color nothing:

    ```markdown
    | Model | Acc@1 |
    | --- | --- |
    | ResNet18 | 69.8 |
    ```

    Renders as `<table><thead><tr><th>Model</th><th>Acc@1</th></tr></thead><tbody><tr><td>ResNet18</td><td>69.8</td></tr></tbody></table>`.

  - **Presets: `dataTables`, on by default.** Turn it off with `dataTables: false`, or pass `{ labels }` to translate what screen readers hear and the legend's words. In remark it reads remark-gfm's tables.

  - **`@mirrordown/core`** exports `readDataTable`, `readDataNumber`, `findDataArrow` and `dataLegend`, the reading and the legend the three plugins share, with the class names and default labels.
