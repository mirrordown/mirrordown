# Changelog


## 0.1.1
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.0
<sub>2026-12-22</sub>

- *(minor)*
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
- *(patch)*
  A highlight, insert, delete or spoiler around a bare URL now works, in markdown-it, remark and Sätteri alike. GFM reads a span's closing delimiter as part of a URL that comes right before it, so the span was lost; inside an open span the delimiter now means what it means after any other text. A document with none of these spans renders as before.

  - **A closing `==`, `++`, `--` or `||` ends a bare URL** when it closes a span opened before the URL.

    ```markdown
    ==see www.example.com==
    ```

    Was `<p>==see <a href="http://www.example.com==">www.example.com==</a></p>` in all three. Now `<p><mark>see <a href="http://www.example.com">www.example.com</a></mark></p>`. The same holds for `||https://example.com||`, `++http://example.com++` and `--see www.example.com/p--`, and an attribute block may follow the closer (`==see www.example.com=={.k}`). With no span open the URL keeps the characters: `see https://example.com/?t=YWJj==` is one link as before. To keep such a URL whole inside a span, write it in angle brackets: `==<https://example.com/?t=YWJj==>==`.

  - **`ins`, `del`: a `++` or `--` before an email address opens the span** when it closes, where the address used to take the characters as part of its name.

    ```markdown
    ++a@example.com++
    ```

    Was `<p><a href="mailto:++a@example.com">++a@example.com</a>++</p>` in all three. Now `<p><ins><a href="mailto:a@example.com">a@example.com</a></ins></p>`.

  - **`mark`, `ins`, `del`, `spoiler`, `kbd`: no span starts inside a bare URL** in remark and Sätteri, as in markdown-it.

    ```markdown
    see www.example.com/==x== now
    ```

    Was `<a href="http://www.example.com/==x==">www.example.com/<mark>x</mark></a>` in remark and Sätteri. Now `<a href="http://www.example.com/==x==">www.example.com/==x==</a>` in all three.

  - **`del` and the other spans: text a span holds is read for bare URLs again** in remark and Sätteri, where GFM had refused an address that still ended in the delimiter.

    ```markdown
    --a@example.com--
    ```

    Was `<p><del>a@example.com</del></p>` in remark and Sätteri. Now `<p><del><a href="mailto:a@example.com">a@example.com</a></del></p>` in all three. Only where the document has GFM's bare URLs: a pipeline without them gains no link.

  - **`kbd`: a URL in parentheses after a key is linked** in remark and Sätteri.

    ```markdown
    [[k]](www.example.com)
    ```

    Was `<p><kbd>k</kbd>(www.example.com)</p>` in remark and Sätteri. Now `<p><kbd>k</kbd>(<a href="http://www.example.com">www.example.com</a>)</p>` in all three.

  - **`ruby` on Sätteri: a URL in a ruby is one link**, as in remark.

    ```markdown
    {www.example.com/==x==|r}
    ```

    Was a highlight inside the link. Now `<a href="http://www.example.com/==x==">www.example.com/==x==</a>` in the base, in remark and Sätteri. markdown-it still ends the link at the slash and forms the highlight after it; that difference is pinned.

  - **`mdit-gfm`: a paragraph of many bare URLs renders in linear time.** 20,000 of them took 7 s and now take about 0.1 s; the output is the same.

  - **`core`: GFM's bare URL rules are exported** (`segments` and the readers beside it), for `mdit-gfm` and the span plugins to share.
- *(patch)*
  GFM's bare URLs in markdown-it now cost about what markdown-it's own `linkify` does. The rule read every word of every text for an address, a `www.` or a scheme, and the pass after it tested every character for a URL's start; text that holds none is now found with one search and skipped. The output is the same. The span plugins of remark and Sätteri share the second of these readers, and skip such text too.

  - **`mdit-gfm`: bare URLs add about 2.5 ms to rendering Mirrordown's 34 guide pages, where they added 14.** markdown-it alone renders them in 18 ms, with `linkify` in 20.5, and with `gfm`'s bare URLs in 32 before and 20.5 now.
