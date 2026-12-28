# Changelog






## 0.2.4
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.2.3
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

## 0.2.2
<sub>2026-11-24</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.3.0

## 0.2.1
<sub>2026-11-17</sub>

- *(patch)*
  Fixes that bring the markdown-it plugin in line with the rehype and Sätteri plugins, whose output is unchanged.

  - **A paragraph holding only a non-breaking space or another Unicode space is kept** (markdown-it).

    ```markdown
    a

    &nbsp;

    b
    ```

    Was `<p>a</p><p>b</p>`: the spacer paragraph was removed. Now all three paragraphs render, as in remark and Sätteri. Only a space, tab, line feed, form feed and carriage return count as empty.

  - **An empty `<p>` written by another plugin is removed** (markdown-it). Only paragraphs from Markdown itself used to be. With the steps plugin, a step whose title renders nothing:

    ```markdown
    @1. &#32;
    > Body
    ```

    Was an empty `<p class="markdown-steps-title"> </p>` left in the step. Now it is removed, as in remark and Sätteri.

  - **With `breaks: true`, a paragraph that renders a line break is kept** (markdown-it).

    ```markdown
    &#32;
    &#32;
    ```

    Was removed, although with that option its line ending renders as a `<br>`. Now `<p> <br> </p>`. Without `breaks` it is still removed, in every engine.

  The guide now lists the differences between engines that remain.

## 0.2.0
<sub>2026-11-11</sub>

- *(minor)*
  Require Sätteri 0.11.3 or later, which Astro ships from 7.4.7 (`@astrojs/markdown-satteri` 0.4.7). The plugins now read the document's features from Sätteri itself, so in Astro `satteriRuby()` needs no `features` passed to it, and tabs and steps no longer allow for a Sätteri that passes none. On Astro 7.4.6 or earlier, update Astro first.

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  Sätteri ports of the hast plugins: `@mirrordown/sat-squeeze-paragraphs`, `sat-unwrap-images`, `sat-sectionize`, `sat-lightbox` and `sat-autolink-headings`, all included in `@mirrordown/preset-satteri` (whose stylesheet now also imports the lightbox and autolink-headings styles). Their output is identical to the markdown-it and rehype plugins'. `sat-autolink-headings` takes the same options as `remd-autolink-headings`, including the hast-node ones (`content`, `group`, `properties`, `headingProperties`, `test`).

  The rules these engines must compute identically move into `@mirrordown/core` (`isEmptyParagraph`, `isImageParagraph`, `sectionize`, `headingRank`, and the lightbox's marker, ids and markup), which the rehype plugins now use too; their output is unchanged, and squeeze-paragraphs and unwrap-images drop `hast-util-whitespace`.
- *(patch)*
  Sätteri 0.11 reads attribute blocks and definition lists the way Mirrordown's other engines do, so the Sätteri suite now covers every feature:

  - `preset-satteri` has `attrs` and `definitionList` options, on by default like the other presets, which turn on Sätteri's own `attributes` and `definitionList` features. With them, the preset renders every shared fixture as `preset-remark` and `preset-markdown-it` do.
  - The `sat-*` packages accept Sätteri 0.11 as well as 0.10 (`^0.10.5 || ^0.11.0`); Astro's Sätteri integration is still on 0.10, where the plugins work as before.
  - An attribute block ending a tab or step header (`% Tab {.tab}`, `@1. Step {.step}`) now goes on the item in `sat-tabs` and `sat-steps`, as in the other engines: Sätteri read it off the header's paragraph before recognition, and the item didn't get it.
  - `sat-ruby` parses a ruby's base and reading with the document's features, which Sätteri 0.11.3 and later tell plugins; its `features` option is only needed with an older Sätteri.
