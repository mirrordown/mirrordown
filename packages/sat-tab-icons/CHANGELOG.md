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
  Fixes for labels whose `[!keyword]` marker sits next to other markup, and for the `icons` and `containerClass` options.

  - **A marker followed by inline markup no longer repeats the label** (all engines).

    ```markdown
    % [!npm] **Install**
    > Body.
    ```

    Was the label `<svg…/>Install<strong>Install</strong>`. Now `<svg…/><strong>Install</strong>`. The same happened with a code span: ``% [!npm] `npm i` `` rendered `npm i<code>npm i</code>`.

  - **A marker is read only at the start of the label's text** (all engines).

    ```markdown
    % **[!npm]** Install
    > Body.
    ```

    Was the label as written but the panel's `aria-label` cut down to `Install` (and in markdown-it an extra `Install` before the `<strong>`). Now the label as written with `aria-label="[!npm] Install"`; the label still gets the npm icon, matched by its text. The same goes for a marker in a code span, and for one split by emphasis (`[!n**p**m]`), which rendered `Install<strong>p</strong>m] Install`.

  - **A marker whose keyword is a defined abbreviation is still a marker** (all engines), with the abbr plugin.

    ```markdown
    *[npm]: Node Package Manager

    % [!npm] Install
    > Body.
    ```

    Was the label `<svg…/>Install<abbr title="Node Package Manager">npm</abbr>] Install`. Now `<svg…/>Install`.

  - **The markdown-it plugin honours `containerClass`.** It added icons to every tab group whatever the option said, where remark and Sätteri only touch groups that carry the class. If you give the tabs plugin a `containerClass`, pass the same value to tab-icons, in every engine: without it markdown-it now leaves those labels alone, as the other two always did.

  - **An icon of yours wins a tie with a built-in keyword of the same length** (all engines), here with `icons: { cargo: … }`.

    ```markdown
    % cargo and react
    > Body.
    ```

    Was the built-in React icon. Now your `cargo` icon. A longer keyword still wins over a shorter one.

  - **A key in `icons` replaces a built-in icon whatever its case** (all engines). With `icons: { NPM: … }`, a `[!npm]` marker got your icon while a label reading `npm` kept the built-in one; both now get yours.

  - **Your SVG markup keeps its attributes** (all engines). An icon written with single-quoted attributes (`<svg viewBox='0 0 24 24'>`) or unquoted ones (`<svg width=24 height=24>`) lost them, and with them its size; they are now kept, written back in double quotes. A `>` inside an attribute value no longer cuts the tag short.

  - **A self-closing `<svg … />` icon is closed** (all engines). It was written without its end, so the label's text became the icon's content; it is now `<svg …></svg>` followed by the label.

  - **An icon whose markup does not start with `<svg` is refused when the plugin is created** (all engines). `icons: { cargo: '<img src="cargo.png" alt="">' }` used to be emitted as it was, without the icon's class or `aria-hidden`; it now throws a `TypeError` naming the key. A `{ light, dark }` pair missing one variant throws at the same point instead of at render.

  - **The ids inside the built-in icons are named after the icon** (all engines). Icons that carry gradients or clip paths had short random ids such as `SVGgudELdDz`; they are now `markdown-tab-icon-<collection>-<name>-<n>`, so they cannot collide with another inline SVG on the page. An icon used twice in a document still repeats its ids, which the guide now says.

## 0.2.0
<sub>2026-11-11</sub>

- *(minor)*
  Require Sätteri 0.11.3 or later, which Astro ships from 7.4.7 (`@astrojs/markdown-satteri` 0.4.7). The plugins now read the document's features from Sätteri itself, so in Astro `satteriRuby()` needs no `features` passed to it, and tabs and steps no longer allow for a Sätteri that passes none. On Astro 7.4.6 or earlier, update Astro first.

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  Add the tab-icons plugin set, a port of vitepress-plugin-group-icons for Mirrordown's tabs: each tab label gets the icon its text matches (a keyword such as `npm`, `pnpm` or `vite` as a whole word, the longest winning, else a file name or extension such as `package.json` or `.ts`), or the one a `[!keyword]` marker at its start names; `[!none]` turns matching off for one label. The icon is an inline `<svg class="markdown-tab-icon" aria-hidden="true">` before the label's text, and the marker comes out of the label and its panel's `aria-label`. It ships group-icons' built-in icons (from VSCode Icons and SVG Logos); the `icons` option adds or replaces them, with light and dark pairs, and `builtin` and `match` turn the built-in icons and matching off. The markdown-it, remark and Sätteri plugins emit identical HTML.
