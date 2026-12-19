---
"@mirrordown/mdit-data-tables": minor
"@mirrordown/remd-data-tables": minor
"@mirrordown/sat-data-tables": minor
"@mirrordown/preset-markdown-it": minor
"@mirrordown/preset-remark": minor
"@mirrordown/preset-satteri": minor
"@mirrordown/core": minor
---

New plugin set `data-tables`: the numbers of a GFM table are colored when a header cell holds a direction arrow. The presets turn it on by default.

- **New: `@mirrordown/mdit-data-tables`, `@mirrordown/remd-data-tables`, `@mirrordown/sat-data-tables`.** A benchmark or a model comparison is a table of numbers that a reader has to compare cell by cell. Put `⬆️` (higher is better), `⬇️` (lower is better) or `↕️` (neither) in a header cell, and each number gets a step on a color scale, with the best value marked.

  ```markdown
  | Model | Acc@1 ⬆️ |
  | --- | --- |
  | ResNet18 | 69.8 |
  | ConvNeXt | 82.5 |
  ```

  Was a plain table. Now `<table class="markdown-data-table">`, the arrow as `<span class="markdown-data-arrow" role="img" aria-label="higher is better">⬆️</span>`, and the cells `<td data-scale="sequential" data-step="0">69.8</td>` and `<td data-scale="sequential" data-step="15" data-best="">82.5<span class="markdown-data-best"> (best)</span></td>`. The stylesheet maps the steps to Spectrum's cerulean and red-blue palettes, each step a custom property you can set.

- **The cells pick the scale.** Ratios (`2.5x`) diverge around 1× on a log scale, signed or negative values (`−12%`) around 0, a whole table of times or sizes is compared with each row's first value, and anything else runs from light to dark, percentages over 0 to 100%. An arrow in the corner covers the table, in a header its column, in a row's first cell that row.

- **A table without an arrow is untouched.** It renders byte for byte as before, and so does one whose arrows color nothing:

  ```markdown
  | Model | Acc@1 |
  | --- | --- |
  | ResNet18 | 69.8 |
  ```

  Now, as before, `<table><thead><tr><th>Model</th><th>Acc@1</th></tr></thead><tbody><tr><td>ResNet18</td><td>69.8</td></tr></tbody></table>`.

- **Presets: `dataTables`, on by default.** Turn it off with `dataTables: false`, or pass `{ labels }` to translate what screen readers hear. In remark it reads remark-gfm's tables.

- **`@mirrordown/core`** exports `readDataTable`, `readDataNumber` and `findDataArrow`, the reading the three plugins share.
