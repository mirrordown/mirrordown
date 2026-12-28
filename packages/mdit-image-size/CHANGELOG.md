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
