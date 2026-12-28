# Changelog






## 0.1.5
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.4
<sub>2026-12-22</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.4.0

## 0.1.3
<sub>2026-11-24</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.3.0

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
  Sätteri ports of the hast plugins: `@mirrordown/sat-squeeze-paragraphs`, `sat-unwrap-images`, `sat-sectionize`, `sat-lightbox` and `sat-autolink-headings`, all included in `@mirrordown/preset-satteri` (whose stylesheet now also imports the lightbox and autolink-headings styles). Their output is identical to the markdown-it and rehype plugins'. `sat-autolink-headings` takes the same options as `remd-autolink-headings`, including the hast-node ones (`content`, `group`, `properties`, `headingProperties`, `test`).

  The rules these engines must compute identically move into `@mirrordown/core` (`isEmptyParagraph`, `isImageParagraph`, `sectionize`, `headingRank`, and the lightbox's marker, ids and markup), which the rehype plugins now use too; their output is unchanged, and squeeze-paragraphs and unwrap-images drop `hast-util-whitespace`.

## 0.1.0
<sub>2026-07-02</sub>

- *(minor)*
  Add the sectionize plugin set: wraps each heading and the content beneath it — up to the next heading of equal or shallower depth — in a semantic `<section data-depth="N">` element, nesting deeper headings inside their ancestors' sections to mirror the document outline. Skipped heading levels nest gracefully (an `<h3>` under an `<h1>` becomes `data-depth="3"` with no invented `<h2>` section) and content before the first heading stays unwrapped. It only wraps and never touches heading ids, so it composes with `slug`/`autolink-headings` when run first. The markdown-it and remark plugins emit identical HTML. Also bundles the `markdown-sectionize` VSCode preview extension in the extension pack.
