# Changelog







## 0.3.4
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.3.3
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
- *(patch)*
  A second pass over the Sätteri plugins. With every plugin on (diagrams aside), rendering Mirrordown's 34 guide pages took 172 ms and now takes 146. The output is the same. Times below are what each plugin adds to rendering those pages when it is the only one on. Most of these plugins now give Sätteri no plugin at all for a document without their syntax: the factory returns `null`, so the exported factory types say `| null`. Code that calls a factory itself, to read the plugin's name for example, has to allow for that.

  - **`sat-ruby`**: 7.1 ms, now 2.2. Link and footnote labels are listed only when there is a ruby to parse. The exported `RubyPlugin` type no longer has a `before`. A paragraph with a `{` and no ruby is left as it is in a document without a ruby, so it keeps its source positions for the plugins after this one.
  - **`sat-abbr`**: 7.3 ms, now 3.8. No text is visited in a document that defines no abbreviation.
  - **`sat-ins`**: 3.5 ms, now 0.9; **`sat-spoiler`**: 4.0 ms, now 1.6; **`sat-kbd`**: 4.1 ms, now 2.0; **`sat-mark`**: 4.0 ms, now 2.5; **`sat-del`**: 3.5 ms, now 2.7. No text is visited in a document without the marker.
  - **`sat-cjk-breaks`**: 6.0 ms, now 3.7. Only the innermost block around a CJK character is read, not the whole list or quote it is in. The exported `CjkBreaksPlugin` type no longer has a `before`, which did nothing.
  - **`sat-caption`**: 5.8 ms, now 3.5. The tree is read only for a document with a line that starts a caption, not for any `~:`.
  - **`sat-lightbox`**: 4.2 ms, now 2.2. No element is visited in a document without a marked image.
  - **`sat-steps`**: 4.7 ms, now 2.9. The tree comes from one read instead of a lookup for each field.
  - **`sat-github-alerts`**: 6.1 ms, now 4.8. The blocks after an alert are read only in a document with a line that starts with an attribute block.
  - **`sat-tabs`**: 41 ms, now 38. Header lines are listed once, and a paragraph of one line is no longer split into lines to look for a header in a later one.

## 0.3.2
<sub>2026-11-24</sub>

- *(patch)*
  The dialog shows the image at full size whatever size it has on the page.

  - **A `width` or `height` on a lightbox image is left off the dialog's copy** (all engines), whether an attribute block gave it or the image-size plugin read it from the description.

    ```markdown
    !![A photo](photo.jpg){width=120}
    ```

    Was `<img src="photo.jpg" alt="A photo" width="120">` in the trigger and in the dialog. Now the trigger keeps `width="120"` and the dialog's image has none. The stylesheet already showed the dialog's image at its natural size, so a page looks the same; the difference is for a host that resizes images from these attributes, such as Astro's image pipeline, which would have made the full-size view as small as the thumbnail.

## 0.3.1
<sub>2026-11-17</sub>

- *(patch)*
  Fixes for lightbox images whose hand-written ids clash, and for the caption copied into the dialog.

  - **An id already used by another lightbox image falls back to the generated one** (all engines), with the attrs plugin or Sätteri's `attributes` feature.

    ```markdown
    !![a](x.jpg){#same} !![b](y.jpg){#same}
    ```

    Was one dialog, `same`, holding `x.jpg`, with both triggers pointing at it: the second image opened the first. Now the second trigger and its own dialog use the generated id (`markdown-lightbox-…`), so each image opens itself.

  - **An id that another element already has is not reused** (all engines).

    ```markdown
    # Title {#fig1}

    !![a](x.jpg){#fig1}
    ```

    Was a trigger with `commandfor="fig1"` and a second element with `id="fig1"`; the browser resolves that to the heading, so the image never opened. Now the heading keeps `fig1` and the image uses its generated id. Only ids that exist when the plugin runs are seen.

  - **Two ids on the same image give two dialogs** (all engines).

    ```markdown
    !![a](x.jpg){#one} !![b](x.jpg){#two}
    ```

    Was one dialog, `two`, with both triggers pointing at it; the id `one` vanished from the page, breaking any link to it. Now a dialog `one` and a dialog `two`, each opened by its own trigger.

  - **With `caption: true`, a lightbox image inside a caption is a trigger in the dialog's copy too** (remark, Sätteri), with the caption plugin.

    ```markdown
    !![a](x.jpg)
    ~: cap with !![b](y.jpg)
    ```

    Was a dialog caption reading `cap with !<img src="y.jpg" alt="b">`, a literal `!` before a plain image. Now `cap with <button class="markdown-lightbox-trigger" …><img src="y.jpg" alt="b"></button>`, the same as the `<figcaption>` and as in markdown-it.

  - **With `caption: true`, a caption that renders nothing leaves no caption in the dialog** (all engines).

    ```markdown
    !![a](a.png)
    ~: &#32;
    ```

    Was an empty `<p class="markdown-lightbox-caption"></p>` in the dialog. Now no caption element. A non-breaking space is content and is kept.

  - **The markdown-it plugin escapes the id it writes.** An id put on the image token by another plugin was written into `id` and `commandfor` as it was; a `"` or `<` in it is now escaped like any other attribute value.

  The guide now states which order to list lightbox in beside inline-svg and unwrap-images, that dialog ids are unique per document rather than per page, and that the `!` marker cannot be escaped (for a literal `!` before a plain image, write `! ![…](…)`).

## 0.3.0
<sub>2026-11-11</sub>

- *(minor)*
  Require Sätteri 0.11.3 or later, which Astro ships from 7.4.7 (`@astrojs/markdown-satteri` 0.4.7). The plugins now read the document's features from Sätteri itself, so in Astro `satteriRuby()` needs no `features` passed to it, and tabs and steps no longer allow for a Sätteri that passes none. On Astro 7.4.6 or earlier, update Astro first.

## 0.2.0
<sub>2026-10-28</sub>

- *(minor)*
  Captioned lightbox images: a lightbox image (`!![alt](src)`) followed by a `~:` caption is now the figure's content, so its trigger sits directly in the `<figure>` without unwrap-images. The lightbox plugins take a `caption` option (off by default) that shows a captioned image's caption under it in the dialog; repeated images share one dialog, which shows the first caption any of them has. The presets pass lightbox options through (`lightbox: { caption: true }`). The lightbox READMEs are now generated from its guide.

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
