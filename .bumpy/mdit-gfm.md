---
"@mirrordown/mdit-gfm": minor
"@mirrordown/preset-markdown-it": minor
"@mirrordown/mdit-block-ids": patch
"@mirrordown/mdit-tabs": patch
---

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
