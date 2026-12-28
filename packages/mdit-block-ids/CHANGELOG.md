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
  New package `@mirrordown/mdit-gfm`: GitHub Flavored Markdown's footnotes, bare-URL links and `<del>` strikethrough for markdown-it, with the HTML remark-gfm and Sätteri's `gfm` feature write. The markdown-it preset turns it on by default, so a page renders the same GFM in all three presets. remark and Sätteri have GFM of their own, so there is only a markdown-it package.

  - **New: footnotes.** A reference is `[^label]`, a definition `[^label]:` at the start of a line. The notes are written at the end of the page, numbered in the order they are first referenced, with a back-link for each reference.

    ```markdown
    Text[^1] and more.

    [^1]: A note.
    ```

    Was `<p>Text[^1] and more.</p><p>[^1]: A note.</p>` in the markdown-it preset. Now `<p>Text<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup> and more.</p>` and a `<section data-footnotes class="footnotes">` at the end that holds the note, as in the other two presets. The section's heading has the class `sr-only`, which GFM leaves to the page's stylesheet to hide.

  - **New: bare URLs.** A `www.`, `http://` or `https://` URL and an email address become links without `<…>` around them, by GFM's rules for where one ends.

    ```markdown
    See www.example.com, https://example.com/a_b and me@example.com.
    ```

    Was text. Now `<p>See <a href="http://www.example.com">www.example.com</a>, <a href="https://example.com/a_b">https://example.com/a_b</a> and <a href="mailto:me@example.com">me@example.com</a>.</p>`. The plugin turns markdown-it's own `linkify` off, which links by different rules (`ftp://` URLs, a bare `example.com`); `autolinks: false` leaves it as you set it.

  - **Changed: strikethrough is `<del>`**, and a run of three or more tildes is text, as GFM reads it.

    ```markdown
    ~~struck~~ and ~~~not~~~
    ```

    Was `<p><s>struck</s> and ~<s>not</s>~</p>`. Now `<p><del>struck</del> and ~~~not~~~</p>`. A stylesheet that selects `s` for strikethrough needs `del` beside it.

  - **Preset: `gfm`, on by default** in `@mirrordown/preset-markdown-it`. Turn it off with `gfm: false`, or one part with `gfm: { footnotes: false }`, `{ autolinks: false }` or `{ strikethrough: false }`.

  - **`mdit-block-ids`: a marker alone after a footnote's definition** names the block before the definition, which is not in the page where it is written.

    ```markdown
    para

    text[^1]

    [^1]: note

    ^after
    ```

    Now `<p id="^after">text…</p>`, as in remark and Sätteri. Without `mdit-gfm` nothing changes.

  - **`mdit-tabs`: a footnote reference in a tab's label** is no text of the label, so the panel's name and the group's id match the other engines'.

    ```markdown
    % One[^1]
    > a

    [^1]: n
    ```

    Now `<section class="markdown-tabs-panel" aria-label="One">`, where the reference's number would have been read into the name (`One1`). Without `mdit-gfm` nothing changes.

## 0.1.0
<sub>2026-11-24</sub>

- *(minor)*
  Add the block-ids plugin set: an Obsidian block identifier, `^` and a name at the end of a block, is removed from the text and becomes the block's HTML `id`, so a link to `#^name` finds it in a browser.

  - **A marker at the end of a paragraph names the paragraph** (all engines). It also names it from a last line of its own.

    ```markdown
    The quick purple gem dashes through the paragraph. ^37066d
    ```

    Was `<p>The quick purple gem dashes through the paragraph. ^37066d</p>`. Now `<p id="^37066d">The quick purple gem dashes through the paragraph.</p>`. The `id` keeps the caret: it is the fragment Obsidian writes, and a heading's slug never has one, so the two cannot collide.

  - **In a list item it names the item, in a quote or an alert the outermost quote or alert, and at the end of a heading the heading** (all engines).

    ```markdown
    - Gemmy ^item-1

    ## Setup ^setup
    ```

    Renders `<ul><li id="^item-1">Gemmy</li></ul>` and `<h2 id="^setup">Setup</h2>`. With the slug plugin the heading keeps the marker's id, as it keeps one written as `{#name}`, and that heading's slug is not counted as used.

  - **Alone in its own paragraph it names the block before it** (all engines): a list, a table, a code block, a quote, an alert, a tab group. The marker's paragraph is removed.

    ```markdown
    - list item 1
    - list item 2

    ^my-list
    ```

    Was `<ul>…</ul><p>^my-list</p>`. Now `<ul id="^my-list"><li>list item 1</li><li>list item 2</li></ul>`. With no block before it, the marker is removed and names nothing, as in Obsidian.

  - **Only a marker written as plain text at the very end counts.** It needs a space, a tab or a line start before it and nothing after it, and its name is letters, digits and hyphens. `E = mc^2`, `not-a-marker^abc`, `\^abc`, `*x ^abc*` and a marker followed by a space are text. This is stricter than Obsidian, which also reads `x\[^1` and `*^blk*` as naming a block.

  - **Each element has one id and each identifier one element.** Two markers on one element: the last is its id. One identifier on two blocks: the last block keeps it, as Obsidian resolves a duplicate. An id written with the attrs plugin (`{#name}`) wins over a marker, which is then only removed.

  - **Order matters in remark and Sätteri.** List the plugin after tabs and steps (and, in remark, after attrs): before they run, a tab panel's body is still a plain quote, and a marker in it would name that quote. The presets do this.

  Known cost: a paragraph, heading or list item cannot end in a space and `^word`. `Stop it with ^C` loses `^C` and gets `id="^C"`; write it as code (`` `^C` ``) to keep it.

  `@mirrordown/remd-github-alerts`: an alert's title node records the title its options give the type (`data.defaultTitle`), so `> [!note] ^blk`, whose title was only a marker, is titled by the `titles` option in remark as in the other engines. No output changes on its own.

  `@mirrordown/core` gains `processBlockIds`, `resolveBlockIds`, `trailingMarker`, `cutMarker`, `trimBlankEnd`, `blankAfterMarker`, `titleMarkerWritten` and the `BlockIdEdits` and `BlockMarker` types.
