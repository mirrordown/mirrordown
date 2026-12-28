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
  The other remark and rehype plugins no longer walk the document with `unist-util-visit`, which builds and names a function for every node it passes. The output is the same; with every plugin but diagrams on, Mirrordown's 34 guide pages render in about 390 ms where they took about 475 ms.

  Times are what each plugin takes by itself to go through the 34 guide pages, already parsed.

  - **`remd-copy-code`**: 12 ms, now 2 to 3.
  - **`remd-mermaid-pele`**: 11.5 ms, now 2.5, about half of it drawing the pages' diagrams.
  - **`remd-file-tree`**: 10.7 ms, now 1.4.
  - **`remd-autolink-headings`**: 10.5 ms, now 1.1.
  - **`remd-squeeze-paragraphs`**: 10.4 ms, now 1.2.
  - **`remd-unwrap-images`**: 10.4 ms, now 1.2.
  - **`remd-tab-icons`**: 10.3 ms, now 1.2.
  - **`remd-github-alerts`**: 6.3 ms, now 1.1.
  - **`remd-steps`**: 5.7 ms, now 1.1. Reads a page further only when a line starts as a step does (`@1.`).
  - **`remd-task-lists`**: 5.7 ms, now 0.6.
  - **`remd-image-size`**: 5.7 ms, now 0.7.
  - **`remd-ruby`**: 2.2 ms, now 1.2.
  - **`remd-tabs`**: 7.6 ms, now 6.4. Nearly every guide page has tabs, so most of this is the work of building them. It lays out the lines of a paragraph only when one starts as a tab does (`% `, `%+ `), and leaves a page with no such line after one walk (the same pages without their tabs: 4.7 ms, now 0.9).

## 0.1.2
<sub>2026-11-17</sub>

- *(patch)*
  Fixes for the link markdown-it writes, and for options the three engines read differently.

  - **The heading's id is escaped in the link** (markdown-it). With the attrs plugin a heading can be given any id:

    ```markdown
    ## T {id='a"b'}
    ```

    Was `<a class="anchor" … href="#a"b">`: the quote ended the `href` early, so the rest of the id was read as a new attribute. Now `href="#a&quot;b"`, as in remark and Sätteri. The `class` option is escaped the same way.

  - **An unknown `behavior` throws** (all engines). A value that is none of `prepend`, `append`, `wrap`, `before` and `after` used to give no link in markdown-it and, in remark and Sätteri, a link placed as `append` without its `aria-hidden` and `tabindex`.

  - **`behavior: null` means the default, `prepend`** (Sätteri). It used to place the link as `append`, without its `aria-hidden` and `tabindex`.

  - **The link points at an id set through `headingProperties`** (Sätteri). With `headingProperties: { id: "other" }`, `## T` used to get `<h2 id="other">` with a link to `#t`; the link is now `href="#other"`, as in remark, and the `properties`, `content` and `group` callbacks see the new properties.

## 0.1.1
<sub>2026-10-12</sub>

- *(patch)*
  Stop bundling `@types/hast`/`@types/unist` into the published type declarations. Both packages listed only `unified` in `pack.deps.neverBundle`, so tsdown inlined a private copy of the hast and unist declarations into `dist/index.d.mts` instead of emitting `import … from "hast"` like every other rehype package. The plugins' `Root` type was then distinct from the consumer's `hast.Root`, so passing them to Astro's `unified({ rehypePlugins })` (typed as `Plugin<any[], hast.Root>`) failed to type-check even though the plugins work at runtime. Both now mark `hast` and `unist` as never-bundle, matching `remd-lightbox`.

## 0.1.0
<sub>2026-07-01</sub>

- *(minor)*
  Add the `autolink-headings` plugin set: rehype and markdown-it plugins that add self-referential anchor links to headings that have an `id` (pair with `slug`). Ships a JavaScript-free CSS `#` marker that reveals on hover, supports the `prepend`/`append`/`wrap`/`before`/`after` behaviors, and — on the rehype side — the full `content`/`properties`/`headingProperties`/`group`/`test` option surface.
