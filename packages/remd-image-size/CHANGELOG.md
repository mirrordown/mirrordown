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

## 0.1.0
<sub>2026-11-24</sub>

- *(minor)*
  Add the image-size plugin set: the size Obsidian reads from an image's description becomes `width` and `height` on the `<img>`, the same in markdown-it, remark and Sätteri.

  - **A description that ends in `|W` or `|WxH` sizes the image.**

    ```markdown
    ![Engelbart|100x145](engelbart.jpg)
    ![Engelbart|100](engelbart.jpg)
    ```

    Renders `<img src="engelbart.jpg" alt="Engelbart" width="100" height="145">` and `<img src="engelbart.jpg" alt="Engelbart" width="100">`. The size leaves the alt text. Only the last `|` is read, so `![a|b|100](…)` has the alt `a|b`.

  - **A description that is only a size leaves the alt empty.**

    ```markdown
    ![250](engelbart.jpg)
    ```

    Renders `<img src="engelbart.jpg" alt="" width="250">`. So an alt text cannot be only a number, or end in `|` and a number.

  - **Nothing else is a size:** `|100px`, `|50%`, `|0`, `|100X145` and a size followed by a space stay in the alt text. A width and a height are one to five digits.

  - **In a GFM table cell, write the pipe as `\|`:** `![chart\|60](chart.png)`.

  - **An attribute block wins.** With the attrs plugin or Sätteri's `attributes` feature, `![a|100](…){width=50}` has `width="50"`.

  The set only writes the two attributes. A host's image pipeline does the rest: Astro's Markdown processors pass them to its image pipeline, which resizes at build time. On a plain page they reserve the image's space; keep `height: auto` in your CSS for images given a width alone.

  `@mirrordown/core` gains `parseImageSize`.
