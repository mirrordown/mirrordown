---
"@mirrordown/core": minor
"@mirrordown/mdit-gfm": patch
"@mirrordown/remd-mark": patch
"@mirrordown/sat-mark": patch
"@mirrordown/remd-ins": patch
"@mirrordown/sat-ins": patch
"@mirrordown/remd-del": patch
"@mirrordown/sat-del": patch
"@mirrordown/remd-spoiler": patch
"@mirrordown/sat-spoiler": patch
"@mirrordown/remd-kbd": patch
"@mirrordown/sat-kbd": patch
"@mirrordown/sat-ruby": patch
"@mirrordown/preset-markdown-it": patch
"@mirrordown/preset-remark": patch
"@mirrordown/preset-satteri": patch
---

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
