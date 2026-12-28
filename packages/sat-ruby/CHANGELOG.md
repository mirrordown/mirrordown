# Changelog






## 0.2.4
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.2.3
<sub>2026-12-22</sub>

- *(patch)*
  Works with Sätteri 0.12.

  - **The peer range accepts `satteri` 0.12 beside 0.11.3 and later.** Sätteri 0.12 replaces its parser; the whole suite renders the same on it, in all three engines. Astro's integration still asks for 0.11, so 0.11 stays supported.
- *(patch)*
  Six places where the same Markdown rendered differently in markdown-it, remark and Sätteri now render alike. In each, the engines that were wrong follow the one that was right.

  - **`abbr`: a definition line written against other text** is read and removed in remark and Sätteri, as in markdown-it. It was read only in a paragraph of definitions alone.

    ```markdown
    The HTML spec.
    *[HTML]: Hyper Text
    ```

    Was `<p>The HTML spec.\n*[HTML]: Hyper Text</p>` in remark and Sätteri. Now `<p>The <abbr title="Hyper Text">HTML</abbr> spec.</p>` in all three. The same holds in a quote, a list item, a step's body, a tab's panel and an alert. After a task's box the line is the task's text: `- [x] *[L]: r` keeps its box and its text, where remark dropped the line and Sätteri the box too.

  - **`del`, `ins`, `mark`, `kbd`, `spoiler`: an image's alt** has the text without the markers in remark and Sätteri, as in markdown-it.

    ```markdown
    ![==a==](x.png)
    ```

    Was `alt="==a=="` in remark and Sätteri. Now `alt="a"`. In markdown-it, an escaped character in a description stays in the alt when one of these plugins is loaded: `![\==a==](x.png)` had `alt="=a=="`, and now has `alt="==a=="` as the other two engines do.

  - **Presets: `spoiler` runs before `image-size`** in the remark and Sätteri presets, so a size written inside a spoiler's pipes is read as markdown-it reads it. `![||a|100||](u.jpg)` was `alt="||a|100||"` with no width, and is now `alt="a" width="100"`.

  - **`steps`, `tabs`: the text after a task's box starts no steps or tabs** in remark and Sätteri, as in markdown-it. A header on the task's next line does, in all three.

    ```markdown
    - [x] @1. Step
    ```

    Was a step inside the item in remark and Sätteri. Now a task whose text is `@1. Step`.

  - **`caption`: a task's box goes before the figure its caption makes** in markdown-it, as in the other two.

    ```markdown
    - [ ] Task
      ~: cap
    ```

    Was `<figure class="markdown-caption"><p><input type="checkbox" disabled> Task</p>…` in markdown-it. Now `<input type="checkbox" disabled><figure class="markdown-caption"><p>Task</p><figcaption>cap</figcaption></figure>`.

  - **`steps`: a step header directly under a tab group's last panel starts steps** in remark and Sätteri, as in markdown-it.

    ```markdown
    % Tab
    > t
    @1. A
    > body
    ```

    Was a paragraph and a quote inside the panel in remark and Sätteri. Now the tab group, then the steps.

  - **Span plugins keep the lines of what they build**, so syntax read by lines finds it. In remark, an attribute block on the line after a span that ends a panel went on the panel's paragraph, and now goes on the group:

    ```markdown
    % e
    > ==s==
    {.k}
    ```

    Now `<div class="markdown-tabs k" …>` in all three. In remark and Sätteri, a caption line that ends in a span is found before a header on the next line (`p`, `~: ==a==`, `% b` makes a figure, then the tabs), and a block id on the line after an `abbr` definition line names the paragraph before it (`a`, `*[L]: r`, `^d` gives `<p id="^d">a</p>`).

  - **`sat-ruby`, only when listed after a span plugin:** it re-reads its blocks from source, so `{==a==|b}` with `satteriMark` listed first is a ruby whose base shows `==a==`, where it was `{<mark>a</mark>|b}`. List `satteriRuby` first, as the guide says and the preset does: then it is `<ruby><mark>a</mark><rt>b</rt></ruby>`.

  - **`@mirrordown/core`** has new exports for this: `cutDefinitionLines`, `paragraphRange`, `startsBlock`, and `alt` on a span transform.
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
  A second pass over the Sätteri plugins. With every plugin on (diagrams aside), rendering Mirrordown's 34 guide pages took 172 ms and now takes 146. The output is the same. Times below are what each plugin adds to rendering those pages when it is the only one on. Most of these plugins now give Sätteri no plugin at all for a document without their syntax: the factory returns `null`, so the exported factory types say `| null`. Code that calls a factory itself, to read the plugin's name for example, has to allow for that.

  - **`sat-ruby`**: 7.1 ms, now 2.2. Link and footnote labels are listed only when there is a ruby to parse. The exported `RubyPlugin` type no longer has a `before`. A paragraph with a `{` and no ruby is left as it is in a document without a ruby, so it keeps its source positions for the plugins after this one.
  - **`sat-abbr`**: 7.3 ms, now 3.8. No text is visited in a document that defines no abbreviation.
  - **`sat-ins`**: 3.5 ms, now 0.9; **`sat-spoiler`**: 4.0 ms, now 1.6; **`sat-kbd`**: 4.1 ms, now 2.0; **`sat-mark`**: 4.0 ms, now 2.5; **`sat-del`**: 3.5 ms, now 2.7. No text is visited in a document without the marker.
  - **`sat-cjk-breaks`**: 6.0 ms, now 3.7. Only the innermost block around a CJK character is read, not the whole list or quote it is in. The exported `CjkBreaksPlugin` type no longer has a `before`, which did nothing.
  - **`sat-caption`**: 5.8 ms, now 3.5. The tree is read only for a document with a line that starts a caption, not for any `~:`.
  - **`sat-lightbox`**: 4.2 ms, now 2.2. No element is visited in a document without a marked image.
  - **`sat-steps`**: 4.7 ms, now 2.9. The tree comes from one read instead of a lookup for each field.
  - **`sat-github-alerts`**: 6.1 ms, now 4.8. The blocks after an alert are read only in a document with a line that starts with an attribute block.
  - **`sat-tabs`**: 41 ms, now 38. Header lines are listed once, and a paragraph of one line is no longer split into lines to look for a header in a later one.

## 0.2.2
<sub>2026-11-24</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.3.0

## 0.2.1
<sub>2026-11-17</sub>

- *(patch)*
  Fixes for edge cases where the three engines read `{base|reading}` differently. Most are in markdown-it, which matched too much, and in Sätteri, which lost text and attributes around a ruby.

  - **A ruby stays on one line and inside one pair of braces** (markdown-it).

    ```markdown
    Use {name} as a placeholder.
    Then a | b or {x}.
    ```

    Was one ruby from `{name` to `x}`, with `name} as a placeholder. Then a` as its base. Now the text as written, as in remark and Sätteri.

  - **An attribute block before a ruby is no longer swallowed by it** (markdown-it, with the attrs plugin).

    ```markdown
    *a*{.x} and {漢字|かんじ} here
    ```

    Was `<em>a</em><ruby>.x} and {漢字<rt>かんじ</rt></ruby> here`. Now `<em class="x">a</em> and <ruby>漢字<rt>かんじ</rt></ruby> here`, as in remark.

  - **The space between a ruby and the element beside it is kept** (Sätteri).

    ```markdown
    *x* {a|b}
    ```

    Was `<em>x</em><ruby>a<rt>b</rt></ruby>`. Now `<em>x</em> <ruby>a<rt>b</rt></ruby>`.

  - **An attribute block written right after a ruby goes on the `<ruby>`** (Sätteri, with its `attributes` feature on).

    ```markdown
    {漢字|かんじ}{.x}
    ```

    Was `<p class="x"><ruby>…</ruby></p>`, and mid-paragraph the block stayed on the page as text. Now `<p><ruby class="x">…</ruby></p>`, as in markdown-it and remark.

  - **Attributes on an element that holds or follows a ruby are kept** (Sätteri, with its `attributes` feature on).

    ```markdown
    *{漢字|かんじ}*{.x}
    ```

    Was `<em><ruby>…</ruby></em>`, the class lost. Now `<em class="x"><ruby>…</ruby></em>`. A block with no element to go on, as in `{a|b} word{.r} *em*`, used to vanish from the page and now stays as text, as in the other engines.

  - **Spaces and tabs around the base and the reading are dropped** (all engines).

    ```markdown
    { a | b }
    ```

    Was `<ruby> a <rt> b </rt></ruby>` in markdown-it. Now `<ruby>a<rt>b</rt></ruby>`, as in remark and Sätteri. A base indented four or more spaces, `{    a|b}`, kept its spaces in every engine and no longer does.

  - **Emphasis markers directly against a ruby inside a word stay text** (Sätteri). This changes documents that relied on it.

    ```markdown
    これは**{漢字|かんじ}**です
    ```

    Was `これは<strong><ruby>…</ruby></strong>です`. Now `これは**<ruby>…</ruby>**です`, as in markdown-it and remark, where a brace is punctuation to the asterisks beside it.

  - **A reference link in a base or a reading resolves** (remark, Sätteri).

    ```markdown
    {[foo]|bar}

    [foo]: /url
    ```

    Was `<ruby>[foo]<rt>bar</rt></ruby>`. Now `<ruby><a href="/url">foo</a><rt>bar</rt></ruby>`, as in markdown-it. Image and footnote references resolve too.

  - **An escaped delimiter after a ruby stays text** (Sätteri, with a span plugin such as mark).

    ```markdown
    {漢字|かんじ} \==b==
    ```

    Was `<ruby>…</ruby> <mark>b</mark>`. Now `<ruby>…</ruby> ==b==`.

  - **An indented continuation line that starts like a block keeps its text** (Sätteri).

    ```markdown
    a
        - b {x|y}
    ```

    Was `<p>a</p>`: the rest of the paragraph, ruby included, was dropped. Now `a` and `- b <ruby>x<rt>y</rt></ruby>` in one paragraph. A line starting with `>` used to lose the `>`.

  - **A backslash before the bar is removed only in a table cell** (remark, Sätteri).

    ```markdown
    {a\|b}
    ```

    Was `<ruby>a<rt>b</rt></ruby>`. Now `<ruby>a\<rt>b</rt></ruby>`, as in markdown-it. In a table cell, where the bar has to be escaped, the backslash is still removed.

  - **A ruby holding a `]` works inside a link's text** (markdown-it).

    ```markdown
    [{a|b]c}](/url)
    ```

    Was no link: `[<ruby>a<rt>b]c</rt></ruby>](/url)`. Now `<a href="/url"><ruby>a<rt>b]c</rt></ruby></a>`, as in remark and Sätteri.

  - **A base or a reading that opens with an HTML tag is inline HTML** (remark, Sätteri, with raw HTML allowed).

    ```markdown
    {<b>|x}
    ```

    Was the tag escaped and shown as text. Now `<ruby><b><rt>x</rt></ruby>`, as in markdown-it.

  - **An `rp` that is not a pair of strings is refused** (all engines). `rp: ["("]` used to print `<rp>undefined</rp>` in markdown-it and remark and no `<rp>` at all in Sätteri; it now throws a `TypeError`.

  - **Running the remark transformer twice on one tree no longer throws** (remark).

  - **Private Use characters you typed are never taken for the plugin's own placeholders** (Sätteri). Such a character before a digit could be replaced by a copy of a ruby, or deleted.

  `@mirrordown/sat-ruby` now depends on `@mirrordown/core`. The guide now says where Sätteri still differs.

## 0.2.0
<sub>2026-11-11</sub>

- *(minor)*
  Require Sätteri 0.11.3 or later, which Astro ships from 7.4.7 (`@astrojs/markdown-satteri` 0.4.7). The plugins now read the document's features from Sätteri itself, so in Astro `satteriRuby()` needs no `features` passed to it, and tabs and steps no longer allow for a Sätteri that passes none. On Astro 7.4.6 or earlier, update Astro first.

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  New `@mirrordown/sat-ruby`: ruby annotations (`{base|reading}`) for Sätteri, with the same output as `remd-ruby` and `mdit-ruby`, and no parser changes. It finds rubies in each block's source and re-parses the content around them with each ruby held as a placeholder, so `|` stays a hard delimiter (the base and reading are parsed on their own) and constructs around a ruby wrap it whole. Pass it the document's `features`. In `@mirrordown/preset-satteri` it runs first among the mdast plugins and gets the preset's features.
- *(patch)*
  Sätteri 0.11 reads attribute blocks and definition lists the way Mirrordown's other engines do, so the Sätteri suite now covers every feature:

  - `preset-satteri` has `attrs` and `definitionList` options, on by default like the other presets, which turn on Sätteri's own `attributes` and `definitionList` features. With them, the preset renders every shared fixture as `preset-remark` and `preset-markdown-it` do.
  - The `sat-*` packages accept Sätteri 0.11 as well as 0.10 (`^0.10.5 || ^0.11.0`); Astro's Sätteri integration is still on 0.10, where the plugins work as before.
  - An attribute block ending a tab or step header (`% Tab {.tab}`, `@1. Step {.step}`) now goes on the item in `sat-tabs` and `sat-steps`, as in the other engines: Sätteri read it off the header's paragraph before recognition, and the item didn't get it.
  - `sat-ruby` parses a ruby's base and reading with the document's features, which Sätteri 0.11.3 and later tell plugins; its `features` option is only needed with an older Sätteri.
