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
<sub>2026-12-22</sub>

- *(patch)*
  Works with Sätteri 0.12.

  - **The peer range accepts `satteri` 0.12 beside 0.11.3 and later.** Sätteri 0.12 replaces its parser; the whole suite renders the same on it, in all three engines. Astro's integration still asks for 0.11, so 0.11 stays supported.
- *(patch)*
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

## 0.1.0
<sub>2026-11-24</sub>

- *(minor)*
  Add the block-ids plugin set: an Obsidian block identifier, `^` and a name at the end of a block, is removed from the text and becomes the block's HTML `id`, so a link to `#^name` finds it in a browser.

  - **A marker at the end of a paragraph names the paragraph** (all engines). It also names it from a last line of its own.

    ```markdown
    The quick purple gem dashes through the paragraph. ^37066d
    ```

    Was `<p>The quick purple gem dashes through the paragraph. ^37066d</p>`. Now `<p id="^37066d">The quick purple gem dashes through the paragraph.</p>`. The `id` keeps the caret: it is the fragment Obsidian writes, and a heading's slug never has one, so the two cannot collide.

  - **In a list item it names the item, in a quote or an alert the outermost quote or alert, and at the end of a heading the heading** (all engines).

    ```markdown
    - Gemmy ^item-1

    ## Setup ^setup
    ```

    Renders `<ul><li id="^item-1">Gemmy</li></ul>` and `<h2 id="^setup">Setup</h2>`. With the slug plugin the heading keeps the marker's id, as it keeps one written as `{#name}`, and that heading's slug is not counted as used.

  - **Alone in its own paragraph it names the block before it** (all engines): a list, a table, a code block, a quote, an alert, a tab group. The marker's paragraph is removed.

    ```markdown
    - list item 1
    - list item 2

    ^my-list
    ```

    Was `<ul>…</ul><p>^my-list</p>`. Now `<ul id="^my-list"><li>list item 1</li><li>list item 2</li></ul>`. With no block before it, the marker is removed and names nothing, as in Obsidian.

  - **Only a marker written as plain text at the very end counts.** It needs a space, a tab or a line start before it and nothing after it, and its name is letters, digits and hyphens. `E = mc^2`, `not-a-marker^abc`, `\^abc`, `*x ^abc*` and a marker followed by a space are text. This is stricter than Obsidian, which also reads `x\[^1` and `*^blk*` as naming a block.

  - **Each element has one id and each identifier one element.** Two markers on one element: the last is its id. One identifier on two blocks: the last block keeps it, as Obsidian resolves a duplicate. An id written with the attrs plugin (`{#name}`) wins over a marker, which is then only removed.

  - **Order matters in remark and Sätteri.** List the plugin after tabs and steps (and, in remark, after attrs): before they run, a tab panel's body is still a plain quote, and a marker in it would name that quote. The presets do this.

  Known cost: a paragraph, heading or list item cannot end in a space and `^word`. `Stop it with ^C` loses `^C` and gets `id="^C"`; write it as code (`` `^C` ``) to keep it.

  `@mirrordown/remd-github-alerts`: an alert's title node records the title its options give the type (`data.defaultTitle`), so `> [!note] ^blk`, whose title was only a marker, is titled by the `titles` option in remark as in the other engines. No output changes on its own.

  `@mirrordown/core` gains `processBlockIds`, `resolveBlockIds`, `trailingMarker`, `cutMarker`, `trimBlankEnd`, `blankAfterMarker`, `titleMarkerWritten` and the `BlockIdEdits` and `BlockMarker` types.
