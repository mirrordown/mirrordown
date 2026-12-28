# Changelog





## 0.2.1
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.2.0
<sub>2026-12-22</sub>

- *(minor)*
  markdown-it 15 support.

  - Supports markdown-it 15 as well as 14. `npm install markdown-it` installs 15 today, and the plugins only allowed 14: installed beside 15 anyway, the preset and `mdit-sectionize` failed to load.

    ```ts
    import MarkdownIt from "markdown-it";
    import { mirrordown } from "@mirrordown/preset-markdown-it";

    new MarkdownIt().use(mirrordown).render("# Hello");
    ```

    Was, with markdown-it 15: `Package subpath './lib/token.mjs' is not defined by "exports"`. Now: the same HTML as with 14.

  - The type declarations work with both versions: with the types markdown-it 15 ships, and with `@types/markdown-it` for 14.

## 0.1.2
<sub>2026-11-17</sub>

- *(patch)*
  One fix, which changes the output of documents where a deeper heading comes before a shallower one that is not its parent: a document that opens with `####` before its first `##`, or `# A`, `#### D`, `## B`. Documents whose headings follow outline order (`#`, `##`, `###`, back to `##`) render as before.

  - **A heading that comes before a shallower one gets its own section** (all engines).

    ```markdown
    #### Deep

    text

    ## Shallow

    body
    ```

    Was `<h4>Deep</h4><p>text</p>` left bare, followed by `<section data-depth="2">…</section>`. Now `<section data-depth="4"><h4>Deep</h4><p>text</p></section>` followed by the same section.

  - **The same inside another section** (all engines).

    ```markdown
    # A

    #### D

    d

    ## B

    b
    ```

    Was `<h4>D</h4><p>d</p>` bare inside A's section. Now `<section data-depth="4">` around them, closed before B's section opens.

## 0.1.1
<sub>2026-10-28</sub>

- *(patch)*
  Fixes for steps that show up with nesting or other plugins:

  - The steps stylesheet lays out nested steps correctly. Its nested-list rule targeted `.markdown-steps` instead of the `.markdown-steps-list` class nested lists carry, so a nested list fell into the number column and overlapped the step body.
  - `remd-steps` keeps a step's title in the tree, so remark plugins that run after it, such as `remd-spoiler` in `@mirrordown/preset-remark`, also apply to the title: `@1. A ||secret||` rendered its spoiler in markdown-it but not in remark.
  - `mdit-sectionize` only wraps top-level headings in sections, as `remd-sectionize` does, and `mdit-steps` nests its body tokens inside the step: a heading in a step body, blockquote or list item opened a `<section>` that closed outside its container, which is invalid HTML.

## 0.1.0
<sub>2026-07-02</sub>

- *(minor)*
  Add the sectionize plugin set: wraps each heading and the content beneath it — up to the next heading of equal or shallower depth — in a semantic `<section data-depth="N">` element, nesting deeper headings inside their ancestors' sections to mirror the document outline. Skipped heading levels nest gracefully (an `<h3>` under an `<h1>` becomes `data-depth="3"` with no invented `<h2>` section) and content before the first heading stays unwrapped. It only wraps and never touches heading ids, so it composes with `slug`/`autolink-headings` when run first. The markdown-it and remark plugins emit identical HTML. Also bundles the `markdown-sectionize` VSCode preview extension in the extension pack.
