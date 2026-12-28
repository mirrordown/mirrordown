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
<sub>2026-11-24</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.3.0

## 0.1.1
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

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  Add the tab-icons plugin set, a port of vitepress-plugin-group-icons for Mirrordown's tabs: each tab label gets the icon its text matches (a keyword such as `npm`, `pnpm` or `vite` as a whole word, the longest winning, else a file name or extension such as `package.json` or `.ts`), or the one a `[!keyword]` marker at its start names; `[!none]` turns matching off for one label. The icon is an inline `<svg class="markdown-tab-icon" aria-hidden="true">` before the label's text, and the marker comes out of the label and its panel's `aria-label`. It ships group-icons' built-in icons (from VSCode Icons and SVG Logos); the `icons` option adds or replaces them, with light and dark pairs, and `builtin` and `match` turn the built-in icons and matching off. The markdown-it, remark and Sätteri plugins emit identical HTML.
