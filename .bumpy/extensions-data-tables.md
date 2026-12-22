---
"markdown-data-tables": minor
"markdown-preview-extended-syntax": minor
---

A new preview extension, for the `data-tables` plugin, and the pack includes it.

- **Markdown Data Tables** (`saeris.markdown-data-tables`). A table whose header holds `⬆️`, `⬇️` or `↕️` has its numbers colored in the preview, in a frame with a legend under it, the best value outlined, in the editor's light or dark theme. The preview's own table borders, padding and alignment are kept off these tables, so they look as they do on a page. The sort script isn't part of the extension: the preview's tables keep their written order.

  ```markdown
  | Model | Acc@1 ⬆️ |
  | --- | --- |
  | ResNet18 | 69.8 |
  | ConvNeXt | 82.5 |
  ```

  Renders with 69.8 on the faintest fill and 82.5 on the strongest, bold and outlined as the best, and a legend reading "Worse, Better, best". A table with no arrow is left as it is.

- **The pack lists it**, 31 extensions in all.
