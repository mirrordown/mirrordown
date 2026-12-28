# Changelog





## 0.1.4
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.3
<sub>2026-12-22</sub>

- *(patch)*
  Eleven remark plugins no longer walk the document several times to find that it holds nothing for them. The output is the same; with every plugin but diagrams on, Mirrordown's 34 guide pages render in about 470 ms where they took about 720 ms.

  Most of what these plugins cost was `unist-util-visit`, which builds and names a function for every node it passes. They now look once, in a plain walk, for the characters their syntax needs, and stop there when a page has none. Times are what each plugin adds to rendering the 34 guide pages when it is the only one on; they vary by about 5 ms from run to run, so a cost below that is given as "under 5".

  - **`remd-del`**: 35 ms, now under 5. **`remd-ins`**: 28 ms, now under 5. **`remd-spoiler`**: 39 ms, now under 5. Each reads a page further only when a text or an image's alt holds its doubled marker.
  - **`remd-mark`**: 31 ms, now 5. The same, for `==`.
  - **`remd-kbd`**: 43 ms, now 8. The same, for a `[[`, one of whose brackets may be a link's.
  - **`remd-attrs`**: 28 ms, now under 5. Runs its rules only when a text, a code block's info string or a container item's title holds the opening delimiter.
  - **`remd-lightbox`**: 24 ms, now under 5. Looks for links and ids only when an image is marked with `!`.
  - **`remd-slug`**: 25 ms, now under 5. Lists the headings in one walk.
  - **`remd-ruby`**: 28 ms, now under 5. Collects the document's definitions only when it holds an annotation.
  - **`remd-prompt`**: 20 ms, now 5. Walks the tree without `unist-util-visit`.
  - **`remd-abbr`**: 16 ms, now under 5. Reads the paragraphs only when a line can be a definition.

  A long document full of spans, rendered a second time from an equal string that is not the same object, took quadratic time in the span plugins: 160,000 highlights in one paragraph took 41 s, and now take 1.4 s.

## 0.1.2
<sub>2026-11-17</sub>

- *(patch)*
  Fixes for heading ids that could repeat, and for two places where markdown-it gave a heading a different id than remark and Sätteri.

  - **A generated id never repeats an id written by hand** (all engines).

    ```markdown
    ## B {#b}

    ## B
    ```

    Was `id="b"` on both headings. Now `id="b"` and `id="b-1"`. The hand-written ids are collected first, so the order of the headings doesn't matter, and the `prefix` option is taken into account.

  - **An empty id counts as no id** (markdown-it).

    ```markdown
    ## E {id=""}
    ```

    Was `<h2 id="">`. Now `<h2 id="e">`, as in remark and Sätteri.

  - **The id is built from all the text a heading shows** (markdown-it). Text that another plugin renders from its own syntax was left out. With the ruby plugin's `rp` set to `["open", "close"]`:

    ```markdown
    ## {漢字|kanji} ruby
    ```

    Was `id="漢字kanji-ruby"`. Now `id="漢字openkanjiclose-ruby"`, as in remark and Sätteri. With the usual `(` and `)` the id is unchanged.

## 0.1.1
<sub>2026-10-12</sub>

- *(patch)*
  Stop bundling `@types/hast`/`@types/unist` into the published type declarations. Both packages listed only `unified` in `pack.deps.neverBundle`, so tsdown inlined a private copy of the hast and unist declarations into `dist/index.d.mts` instead of emitting `import … from "hast"` like every other rehype package. The plugins' `Root` type was then distinct from the consumer's `hast.Root`, so passing them to Astro's `unified({ rehypePlugins })` (typed as `Plugin<any[], hast.Root>`) failed to type-check even though the plugins work at runtime. Both now mark `hast` and `unist` as never-bundle, matching `remd-lightbox`.

## 0.1.0
<sub>2026-07-01</sub>

- *(minor)*
  Add the `slug` plugin set: rehype and markdown-it plugins that add GitHub-style `id` slugs to headings (via `github-slugger`), so headings can be linked to. Both engines emit identical ids, repeated headings de-duplicate with a numeric suffix, and headings that already have an `id` (e.g. from `attrs`) are preserved.
