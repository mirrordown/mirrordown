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
- *(patch)*
  Updated dependencies.

  - Updates the libraries these packages use: svgo 4.1 (which fixes two security issues in its `removeScripts` plugin), Pele 1.13 (its series colors follow Mermaid's palette theme variables), and mdast-util-to-hast 13.2.2.

## 0.1.2
<sub>2026-11-24</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.3.0

## 0.1.1
<sub>2026-11-17</sub>

- *(patch)*
  Fixes for two fences the three engines did not render alike.

  - **A fence in another language given the class `language-mermaid` stays a code block** (remark, Sätteri), with the attrs plugin or Sätteri's `attributes` feature.

    ````markdown
    ```js {.language-mermaid}
    flowchart LR
      A --> B
    ```
    ````

    Was drawn as a diagram. Now `<pre><code class="language-mermaid language-js">…</code></pre>`, as in markdown-it: the language is the first word of the info string. A `mermaid` fence given another language's class is still a diagram.

  - **A diagram in a fence left open at the end of the input gets the same ids as in the other engines** (markdown-it).

    ````markdown
    ```mermaid
    flowchart LR
      accTitle: T
      A --> B
    ````

    Was `<title id="mermaid-1gsv8jj-title">`, a prefix no other engine gave. Now `mermaid-11v4lnz-title`, the ids remark and Sätteri give and the ids of the same diagram with its fence closed.

  The guide now says to list the plugin before copy-code in remark and Sätteri, and that a diagram's ids are unique per document rather than per page.

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  Add the mermaid-pele plugin set: ` ```mermaid ` code blocks render to inline SVG at build time with [Pele](https://pele.run), so diagrams need no JavaScript on the page and no headless browser in the build, and they render in VSCode's preview. The API follows rehype-mermaid's (`prefix`, `errorFallback`, Mermaid `config` as `config`), with Pele's render options passed through; a diagram that fails to render fails the build at its line unless `errorFallback` handles it. Each diagram's ids are prefixed with a hash of its source (and a count for repeats), attributes on the fence (`{#id .class}`) go on the `<svg>`, and the stylesheet themes Pele's CSS variables from the page's `color-scheme`. The markdown-it, rehype and Sätteri plugins emit identical HTML.
