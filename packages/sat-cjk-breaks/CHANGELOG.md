# Changelog


## 0.1.1
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.0
<sub>2026-12-22</sub>

- *(minor)*
  New plugin set `cjk-breaks`: a line break inside Chinese or Japanese text is no longer a space on the page. The presets turn it on by default.

  - **New: `@mirrordown/mdit-cjk-breaks`, `@mirrordown/remd-cjk-breaks`, `@mirrordown/sat-cjk-breaks`.** Authors wrap long paragraphs in their editor, and a browser shows each line break as a space: right between Latin words, wrong in the middle of a sentence written without spaces. The plugins remove a soft line break when the characters on both sides have East Asian Width W, F or H and neither is Hangul, or when either is the zero-width space U+200B.

    ```markdown
    吾輩は猫である。
    名前はまだ無い。
    ```

    Was `<p>吾輩は猫である。⏎名前はまだ無い。</p>`, which a browser shows as `吾輩は猫である。 名前はまだ無い。`. Now `<p>吾輩は猫である。名前はまだ無い。</p>`.

    Korean, which puts spaces between words, keeps its breaks, and so does a break with a Latin word on either side:

    ```markdown
    한국어 문장은
    띄어쓰기를 합니다.

    日本語
    English
    ```

    Both render as before.

  - **The character on each side is the one the reader sees.** Emphasis, links and the Mirrordown spans are read through, and a code span counts by its own content. An image, raw HTML or a hard break is not a character, so the break beside it stays.

    ```markdown
    **日本**
    **語**

    日本語`foo`
    日本語
    ```

    Now `<p><strong>日本</strong><strong>語</strong></p>` and, unchanged, `<p>日本語<code>foo</code>⏎日本語</p>`. This differs from `markdown-it-cjk-breaks`, which looks for the nearest text on each side and steps over what lies between: it removes the second break, joining `foo` to `日本語`.

  - **Presets: `cjkBreaks`, on by default.** All three presets remove CJK breaks, after every plugin that reads lines, so tabs, steps, alerts, captions and the rest find their syntax first. A document with no soft break between two wide characters renders byte for byte as before. Turn it off with `cjkBreaks: false`.

  - **`@mirrordown/core`** exports `cjkBreakRemoved`, the rule the three plugins share, and `removeCjkBreaks`, the mdast transform behind the remark and Sätteri plugins.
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
