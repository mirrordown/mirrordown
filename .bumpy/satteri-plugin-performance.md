---
"@mirrordown/sat-slug": patch
"@mirrordown/sat-tab-icons": patch
"@mirrordown/sat-lightbox": patch
"@mirrordown/sat-abbr": patch
"@mirrordown/sat-tags": patch
"@mirrordown/sat-cjk-breaks": patch
"@mirrordown/sat-block-ids": patch
"@mirrordown/sat-tabs": patch
"@mirrordown/sat-squeeze-paragraphs": patch
"@mirrordown/sat-unwrap-images": patch
"@mirrordown/sat-mermaid-pele": patch
"@mirrordown/sat-file-tree": patch
"@mirrordown/sat-github-alerts": patch
"@mirrordown/sat-copy-code": patch
"@mirrordown/sat-autolink-headings": patch
---

Fifteen Sätteri plugins no longer read the whole document tree to find the few nodes they change. The output is the same; with every plugin on, Mirrordown's 34 guide pages render in 157 ms where they took 343 ms.

Reading a node of Sätteri's tree from JavaScript builds it, and that is most of what a plugin costs. These plugins now ask Sätteri for the nodes they need (a visitor filtered to headings, images or code blocks), or look at the source or a node's text first and read the tree only when there is something to do. Times are what each plugin adds to rendering the 34 guide pages when it is the only one on.

- **`sat-slug`**: 37 ms, now 4. Visits the headings instead of walking the tree for ids written by hand first. An id written by hand further down than a generated id it clashes with still wins, as before.
- **`sat-lightbox`**: 35 ms, now 4. Walks the tree only on a page where an image is marked with `!`.
- **`sat-abbr`**: 34 ms, now 8. Walks the tree for definitions only when a line of the source can be one.
- **`sat-tab-icons`**: 33 ms, now 3. Visits the tab groups instead of walking the tree for them.
- **`sat-tags`**: 24 ms, now 4. Lists the tags as it makes them instead of reading the finished tree again. `data.tags` is in document order, as before.
- **`sat-cjk-breaks`**: 19 ms, now 6. Reads only the blocks that hold a wide character or a zero-width space.
- **`sat-tabs`**: 50 ms, now 41. Blocks that cannot be part of a tab group are no longer copied.
- **`sat-github-alerts`**: 9 ms, now 6. **`sat-squeeze-paragraphs`**: 8 ms, now 4. **`sat-unwrap-images`**: 9 ms, now 4. Each checks a quote's or a paragraph's text before reading its children.
- **`sat-mermaid-pele`**: 10 ms, now 7. **`sat-file-tree`**: 7 ms, now 5. Each finds its blocks by the class of the `<code>` element before reading a `<pre>`.
- **`sat-block-ids`**: 7 ms, now 4. Reads nothing in a document without a `^`, and walks the tree only when a text ends in a marker.
- **`sat-copy-code`**: 13 ms, now 10. Reads a block's code when its `<code>` element is visited, not from the `<pre>` around it.

Three plugins cost more beside the others than alone, because they read what other plugins built. That reading is what changed, and it accounts for most of the last 27 ms of the whole-preset figure.

- **`sat-tab-icons`**: beside the tabs plugin, pairs each label with its panel as the two are visited, and reads a label's children only when its text starts with a `[!` marker. The icon markup for a label matched by its name is kept for the life of the plugin, up to 512 names.
- **`sat-cjk-breaks`**: under a tab panel, a step or an alert, reads the block the wide character is in, where it read the whole tree.
- **`sat-autolink-headings`**: looks up a heading's index and parent only when `test` is a function, the one case that is given them.

The exported `LightboxPlugin`, `TabIconsPlugin`, `CjkBreaksPlugin` and `BlockIdsPlugin` types name the visitors these plugins now define. No option changed.
