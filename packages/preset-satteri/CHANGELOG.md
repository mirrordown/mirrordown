# Changelog











## 0.8.2
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.8.1
<sub>2026-12-26</sub>

- *(patch)*
  Now on JSR as well. The previous version reached npm only: the `@mirrordown` scope had hit JSR's limit of 100 packages, so `@mirrordown/remd-data-tables` and `@mirrordown/sat-data-tables` could not be claimed there, and the remark and Sätteri presets, which include them, waited with them. The limit has been raised. Nothing in the packages changed.

## 0.8.0
<sub>2026-12-22</sub>

- *(minor)*
  New plugin set `cjk-breaks`: a line break inside Chinese or Japanese text is no longer a space on the page. The presets turn it on by default.

  - **New: `@mirrordown/mdit-cjk-breaks`, `@mirrordown/remd-cjk-breaks`, `@mirrordown/sat-cjk-breaks`.** Authors wrap long paragraphs in their editor, and a browser shows each line break as a space: right between Latin words, wrong in the middle of a sentence written without spaces. The plugins remove a soft line break when the characters on both sides have East Asian Width W, F or H and neither is Hangul, or when either is the zero-width space U+200B.

    ```markdown
    吾輩は猫である。
    名前はまだ無い。
    ```

    Was `<p>吾輩は猫である。⏎名前はまだ無い。</p>`, which a browser shows as `吾輩は猫である。 名前はまだ無い。`. Now `<p>吾輩は猫である。名前はまだ無い。</p>`.

    Korean, which puts spaces between words, keeps its breaks, and so does a break with a Latin word on either side:

    ```markdown
    한국어 문장은
    띄어쓰기를 합니다.

    日本語
    English
    ```

    Both render as before.

  - **The character on each side is the one the reader sees.** Emphasis, links and the Mirrordown spans are read through, and a code span counts by its own content. An image, raw HTML or a hard break is not a character, so the break beside it stays.

    ```markdown
    **日本**
    **語**

    日本語`foo`
    日本語
    ```

    Now `<p><strong>日本</strong><strong>語</strong></p>` and, unchanged, `<p>日本語<code>foo</code>⏎日本語</p>`. This differs from `markdown-it-cjk-breaks`, which looks for the nearest text on each side and steps over what lies between: it removes the second break, joining `foo` to `日本語`.

  - **Presets: `cjkBreaks`, on by default.** All three presets remove CJK breaks, after every plugin that reads lines, so tabs, steps, alerts, captions and the rest find their syntax first. A document with no soft break between two wide characters renders byte for byte as before. Turn it off with `cjkBreaks: false`.

  - **`@mirrordown/core`** exports `cjkBreakRemoved`, the rule the three plugins share, and `removeCjkBreaks`, the mdast transform behind the remark and Sätteri plugins.
- *(minor)*
  The CJK-friendly rule reaches Sätteri, with Sätteri 0.12.

  - **Emphasis and every other delimiter open and close beside Chinese, Japanese and Korean punctuation in Sätteri too.** The rule is a feature of Sätteri's parser, `cjkFriendlyEmphasis`, from version 0.12.0. `@mirrordown/preset-satteri` turns it on by default; `cjkFriendly: false` turns it off.

    ```markdown
    **テスト。**テスト

    これは~~「削除」~~です
    ```

    Was `<p>**テスト。**テスト</p>` and `<p>これは~~「削除」~~です</p>`. Now `<p><strong>テスト。</strong>テスト</p>` and `<p>これは<del>「削除」</del>です</p>`, as the markdown-it and remark presets render them.

  - **`==`, `++`, `--` and `||` follow the same feature.** `@mirrordown/sat-mark`, `@mirrordown/sat-ins`, `@mirrordown/sat-del` and `@mirrordown/sat-spoiler` read whether the document has `cjkFriendlyEmphasis` on. Without it they render as before.

    ```markdown
    これは==「重要」==です
    ```

    Was text. Now `<p>これは<mark>「重要」</mark>です</p>`.

  - **Every Sätteri package accepts Sätteri 0.12 as well as 0.11.3 and later.** Sätteri 0.11 has no `cjkFriendlyEmphasis`, so with it the rule applies to Mirrordown's delimiters only, and `**テスト。**テスト` stays text.
- *(minor)*
  An attribute block (`{.name #id key=value}`) lands on the same element in markdown-it, remark and Sätteri when it is written on an alert, steps, tabs, a definition list, a superscript or a subscript.

  - **After a blank line, on Sätteri.** A block in a paragraph of its own after an alert, steps or tabs goes on that container, as it did in the other two engines.

    ```markdown
    > [!NOTE]
    > body

    {.wide}
    ```

    Was, on Sätteri: `<div class="markdown-alert" …>`, the block lost. Now: `<div class="markdown-alert wide" …>`.

  - **An alert's title takes a block that ends its line**, in remark and Sätteri as in markdown-it, and the title's text and `aria-label` leave the block out.

    ```markdown
    > [!NOTE] Title {.wide}
    > body
    ```

    Was: `Title {.wide}` as the title. Now: `<p class="markdown-alert-title wide" aria-label="Title">…Title</p>`. With no title text (`> [!NOTE] {.wide}`), the default title is shown.

  - **An alert with no body takes a block from the next line**, in markdown-it and remark as on Sätteri: `> [!NOTE]` then `{.wide}`. Was: an empty paragraph inside the alert. Now: `<div class="markdown-alert wide" …>`.

  - **A block touching an alert's marker makes no alert**, on Sätteri as in the other two: `> [!NOTE]{.wide}` is a blockquote whose paragraph has the class. Was, on Sätteri: an alert, the block lost.

  - **Definition lists, in markdown-it and remark.** A block that ends a definition goes on the `<dd>`, and one on a line of its own after the list goes on the `<dl>`.

    ```markdown
    Apple
    : A red fruit {.fruit}
    {#glossary}
    ```

    Was: both blocks lost. Now: `<dl id="glossary"><dt>Apple</dt><dd class="fruit">A red fruit</dd></dl>`.

  - **Superscript, subscript and definition lists on Sätteri, with the preset.** `x^2^{.k}` was `<p class="k">x<sup>2</sup></p>` and is now `<p>x<sup class="k">2</sup></p>`; `x~2~{.k} tail` kept its braces as text and is now `<p>x<sub class="k">2</sub> tail</p>`; a block after a definition list and a blank line goes on the `<dl>`.

  - **A line after steps or tabs in a blockquote, written without the `>`**, goes on the blockquote, as it does after any other content of a quote: `> @1. A` then `{.k}`. Was: lost in markdown-it, on the steps in remark, on the blockquote on Sätteri. Now: `<blockquote class="k">` in all three. After a group in a list item (`- @1. A` then `{.k}`) it goes on the list.

  - **A tab group whose last tab has no panel**, on Sätteri: `% A` then `{.k}` put the class on the tab's label, and now puts it on the group.

  - **markdown-it no longer drops text after a block.** A block followed by a line of text, after a list, table, rule or container, is an ordinary paragraph.

    ```markdown
    - a

    {.k}
    x
    ```

    Was: `<ul class="k">`, and `x` was gone. Now: `<ul><li>a</li></ul><p>{.k}⏎x</p>`, as in remark and Sätteri.

  - **remark keeps an escaped block as text** on the line after a steps or tabs header: `@1. A` then `\{.k}`. Was: the class on the list. Now: `{.k}` as text.
- *(minor)*
  New plugin set `data-tables`: the numbers of a GFM table are colored when a header cell holds a direction arrow, and the table gets a frame, a legend and an optional sort script. The presets turn it on by default.

  - **New: `@mirrordown/mdit-data-tables`, `@mirrordown/remd-data-tables`, `@mirrordown/sat-data-tables`.** A benchmark or a model comparison is a table of numbers that a reader has to compare cell by cell. Put `⬆️` (higher is better), `⬇️` (lower is better) or `↕️` (neither) in a header cell, and each number gets a step on a color scale, with the best value marked.

    ```markdown
    | Model | Acc@1 ⬆️ |
    | --- | --- |
    | ResNet18 | 69.8 |
    | ConvNeXt | 82.5 |
    ```

    Renders as `<div class="markdown-data-table">` holding a scroll region (`<div class="markdown-data-table-scroll" role="region" tabindex="0" aria-label="Data table">`) around the table, and a legend (`<div class="markdown-data-table-legend" aria-hidden="true">`) with `Worse`, a ramp and `Better`, and the outlined `best`. The arrow is `<span class="markdown-data-arrow" data-arrow="up" role="img" aria-label="higher is better">⬆️</span>`, and the cells are `<td data-numeric="" data-value="69.8" data-scale="sequential" data-step="0">69.8</td>` and `<td data-numeric="" data-value="82.5" data-scale="sequential" data-step="15" data-best="">82.5<span class="markdown-data-best"> (best)</span></td>`. The three engines write the same bytes.

  - **The cells pick the scale.** Ratios (`2.5x`) diverge around 1× on a log scale, signed or negative values (`−12%`) around 0, a whole table of times or sizes is compared with each row's first value, and anything else is a range, percentages over 0 to 100%. An arrow in the corner covers the table, in a header its column, in a row's first cell that row. With `↕️` the scale is the neutral kind, so there are four: `sequential`, `sequential-neutral`, `diverging` and `diverging-neutral`.

  - **One ramp to a table.** When a table's arrows would take different kinds of scale, they all take the plainest one any of them needs, so one legend explains every color: ranges when only some would diverge, and low to high when only some have a better end.

    ```markdown
    |  | one | two | three |
    | --- | --- | --- | --- |
    | Time ⬇️ | 20 ms | 300 ms | 4 ms |
    | Against the first ⬇️ | 1x | 15x | 0.2x |
    ```

    Both rows are `data-scale="sequential"`, each with its best value marked, under a legend of one ramp: the ratios do not diverge around 1× beside the times.

  - **Columns of numbers and gaps.** A column holding numbers and otherwise only `—`, `–`, `-`, `n/a` or empty cells is marked `data-numeric`, its numbers right-aligned in tabular figures, and its gaps `data-missing`, drawn hatched. A column you aligned keeps your alignment. Each number carries its value in its unit's base in `data-value`, so `5 ms` sorts before `2 s`.

  - **The stylesheet.** Soft fills in each palette's hue, the number on a fill and a best value's outline tinted in the same hue, a dashed baseline for the middle of a diverging scale, arrow icons over the emoji, a sticky first column, and the emoji back in forced colors. Each kind has its own palette, Spectrum's cerulean, viridis, red-blue and orange-yellow-seafoam by default, every step a custom property (`--markdown-data-tables-sequential-neutral-3`), and the frame's surface, header, hover, border, muted text and focus ring are custom properties too. Any CSS color notation works, and each falls back to its default on its own. Only a step's hue is used, so for any palette, on the default surface and at about 16px, a number on its fill reaches APCA Lc 75 in light and Lc 68 in dark.

  - **An optional sort script**, `@mirrordown/{mdit,remd,sat}-data-tables/client`. Each header becomes a button that sorts ascending, descending, then back to the written order, with `aria-sort` and a polite announcement. Without it the table reads and scrolls the same, and nothing looks clickable.

    ```ts
    import "@mirrordown/sat-data-tables/client";
    ```

  - **A table without an arrow is untouched.** It renders byte for byte as it would without the plugin, and so does one whose arrows color nothing:

    ```markdown
    | Model | Acc@1 |
    | --- | --- |
    | ResNet18 | 69.8 |
    ```

    Renders as `<table><thead><tr><th>Model</th><th>Acc@1</th></tr></thead><tbody><tr><td>ResNet18</td><td>69.8</td></tr></tbody></table>`.

  - **Presets: `dataTables`, on by default.** Turn it off with `dataTables: false`, or pass `{ labels }` to translate what screen readers hear and the legend's words. In remark it reads remark-gfm's tables.

  - **`@mirrordown/core`** exports `readDataTable`, `readDataNumber`, `findDataArrow` and `dataLegend`, the reading and the legend the three plugins share, with the class names and default labels.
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

## 0.7.0
<sub>2026-11-24</sub>

- *(minor)*
  Add `tags`, on by default like every other feature: `#tag` in text becomes `<a class="tag" href="#tag">#tag</a>`. Pages rendered with a preset change where their text holds such a word.

  - **A word that starts with `#` is now a link.**

    ```markdown
    Set the colour to #fff and see #todo below.
    ```

    Was plain text. Now `#fff` and `#todo` are tag links. A hash followed only by digits (`#1984`, `#000`), one inside a word (`abc#def`), and one in code or in a link are still text. Write `\#fff` to keep a single word as text, or pass `tags: false` to turn the feature off.

  - **`tags: { href }` sets where a tag links to,** for a site with tag pages: `mirrordown({ tags: { href: (name) => "/tags/" + name } })`.
- *(minor)*
  Highlights take variants from a marker emoji, the presets' stylesheets include the mark set's new one, and `mark` takes options.

  - **A highlight that starts with a marker emoji is a coloured pill.**

    ```markdown
    ==🔴Important== ==🐛 Bug==
    ```

    Was `<mark>🔴Important</mark>` and `<mark>🐛 Bug</mark>`. Now `<mark data-highlight="red">Important</mark>` and `<mark data-highlight="bug">🐛 Bug</mark>`, each drawn as a pill by the preset's stylesheet. The colour emoji 🔴🟠🟡🟢🔵🟣 and the squares 🟥🟧🟨🟩🟦🟪 are removed; the label emoji 🐛 📖 ✨ ❓ 🙋 🌱 👯 🚫 ⛔ ⚠️ are kept. Put any character before the emoji, or a backslash before the opening `==`, to keep a plain highlight.

  - **`mark` takes the plugin's options**, as well as `true` and `false`: `mirrordown({ mark: { markers: { "🚀": "release", "🟡": false } } })` adds a marker and turns one off.
- *(minor)*
  Add `imageSize`, on by default like every other feature: an image's description can end in a size, as in Obsidian. Pages rendered with a preset change where an image's description ends that way.

  - **`![alt|100x145](…)` and `![alt|100](…)` size the image.**

    ```markdown
    ![Engelbart|100x145](engelbart.jpg)
    ```

    Was `<img src="engelbart.jpg" alt="Engelbart|100x145">`. Now `<img src="engelbart.jpg" alt="Engelbart" width="100" height="145">`.

  - **A description that is only a number is a width.**

    ```markdown
    ![2024](chart.png)
    ```

    Was `<img src="chart.png" alt="2024">`. Now `<img src="chart.png" alt="" width="2024">`. Write more than the number (`![Chart for 2024](chart.png)`), or pass `imageSize: false`.
- *(minor)*
  Add `taskLists`, on by default like every other feature, and its stylesheet to each preset's `styles.css`. Pages rendered with a preset change where a list item starts with a box.

  - **The markdown-it preset renders GFM's task lists**, as the remark and Sätteri presets already did.

    ```markdown
    - [x] done
    ```

    Was `<ul><li>[x] done</li></ul>`. Now `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> done</li></ul>`, the same HTML as the other two presets.

  - **Six more markers are tasks in every preset**: `/` in progress, `-` cancelled, `>` forwarded, `<` scheduled, `?` question, `!` important.

    ```markdown
    - [?] which licence
    ```

    Was `<ul><li>[?] which licence</li></ul>`. Now `<ul class="contains-task-list"><li class="task-list-item" data-task="?"><input type="checkbox" disabled aria-label="Question"> which licence</li></ul>`, drawn with an icon by the preset's stylesheet. The box is not checked: only `x` is a done task.

  - **Any other marker is unchanged.** `- [b] text` and `- [1] reference` stay text.

  - **`taskLists` takes the plugin's options**, as well as `true` and `false`: `mirrordown({ taskLists: { markers: { b: "Bookmark" }, fallback: true } })` adds a marker and reads any single character as a task, as Obsidian does. `taskLists: false` leaves the markdown-it preset without task lists and the other two with GFM's.
- *(minor)*
  Add `blockIds`, on by default like every other feature. Pages rendered with a preset change where a block ends in a space and `^name`.

  - **A block identifier becomes the block's `id`.**

    ```markdown
    The quick purple gem dashes through the paragraph. ^37066d
    ```

    Was `<p>The quick purple gem dashes through the paragraph. ^37066d</p>`. Now `<p id="^37066d">The quick purple gem dashes through the paragraph.</p>`.

  - **A heading that ends in a marker takes the marker's id instead of a slug.**

    ```markdown
    ## Setup ^setup
    ```

    Was `<h2 id="setup-setup">Setup ^setup</h2>`. Now `<h2 id="^setup">Setup</h2>`, and its anchor link points at `#^setup`.

  - **A paragraph that is only a marker is removed**, naming the block before it when there is one.

    ```markdown
    | a |
    | - |
    | b |

    ^results
    ```

    Was a table and `<p>^results</p>`. Now `<table id="^results">…</table>`.

  - **Text that happens to end this way changes too.** `Stop it with ^C` was `<p>Stop it with ^C</p>` and is now `<p id="^C">Stop it with</p>`. Write the key as code, or pass `blockIds: false`.

## 0.6.1
<sub>2026-11-17</sub>

- *(patch)*
  The remark and Sätteri presets now list their plugins in the order markdown-it applies them (ruby first, kbd before del and ins, alerts after the inline plugins and after steps and tabs, abbr after alerts and attrs), which fixes the cases below; the markdown-it preset renders as before.

  - **Marks in an alert's title are formatted, and its label is the title's text** (remark, Sätteri).

    ```markdown
    > [!NOTE] Press [[Ctrl]] ==m== ++i++
    > body
    ```

    Was, in remark, the title left as the text `Press [[Ctrl]] ==m== ++i++`; in Sätteri the title was formatted but its `aria-label` still read `Press [[Ctrl]] ==m== ++i++`. Now the title `Press <kbd>Ctrl</kbd> <mark>m</mark> <ins>i</ins>` with `aria-label="Press Ctrl m i"`, as in markdown-it.

  - **The inline plugins apply inside a ruby** (remark).

    ```markdown
    {==漢字==|かんじ}
    ```

    Was `<ruby>==漢字==<rt>かんじ</rt></ruby>`. Now `<ruby><mark>漢字</mark><rt>かんじ</rt></ruby>`, as in markdown-it and Sätteri. The same goes for a reading (`{a|--c-- [[K]]}`), for an abbreviation in a base or a reading, and for a ruby in an alert's title, which rendered as `<ruby>{漢字|かんじ}</ruby>`.

  - **A key's brackets keep the delimiters inside it from pairing with ones outside** (remark, Sätteri).

    ```markdown
    --[[a--]]--
    ```

    Was `<del>[[a</del>]]--`. Now `<del><kbd>a--</kbd></del>`, as in markdown-it. The same goes for `++`: `++[[a++]]++` is an inserted key.

  - **An abbreviation equal to an alert's keyword leaves the alert an alert** (remark, Sätteri).

    ```markdown
    *[NOTE]: A note abbr

    > [!NOTE]
    > body NOTE
    ```

    Was a plain blockquote starting `[!<abbr title="A note abbr">NOTE</abbr>]`. Now a note alert whose body reads `body <abbr title="A note abbr">NOTE</abbr>`, as in markdown-it.

  - **A term inside an attribute block is part of the block** (remark).

    ```markdown
    *[HTML]: Hyper Text

    Text HTML {.HTML}
    ```

    Was the block left as text with the term wrapped inside it: `Text <abbr …>HTML</abbr> {.<abbr …>HTML</abbr>}`. Now `<p class="HTML">Text <abbr title="Hyper Text">HTML</abbr></p>`, as in markdown-it and Sätteri. A heading such as `## HTML {#HTML}` gets its id the same way.

  - **An abbreviation's definition is read even when its title holds a ruby** (remark, Sätteri).

    ```markdown
    *[a]: Hyper {x|y}

    a z
    ```

    Was the definition printed as a paragraph, `*[a]: Hyper <ruby>x<rt>y</rt></ruby>`, and `a` left alone. Now `<abbr title="Hyper {x|y}">a</abbr> z`, as in markdown-it.

  - **An alert marker directly under a step or tab header is the first line of the body** (remark, Sätteri).

    ```markdown
    @1. Step
    > [!TIP]
    > A tip.
    ```

    Was a step without a body, followed by a tip alert. Now the step's body `<p>[!TIP]\nA tip.</p>`, as in markdown-it. Under a tab header (`% Demo`) the marker line was dropped from the panel in remark and the alert followed the tabs in Sätteri; it is now the panel's first line. Write an alert inside a body as a nested quote (`> > [!TIP]`).

  - **tab-icons follows the tabs plugin's `containerClass`** (remark, Sätteri). With `tabs: { containerClass: "my-tabs" }`, no label got an icon and a `[!yarn]` marker stayed in its label; icons and markers now work as with the default class. A `containerClass` given to `tabIcons` itself still wins. The markdown-it preset passes the class on as well, so it keeps rendering icons now that the markdown-it tab-icons plugin honours the option.

  The READMEs now list every option the presets take (`copyCode`, `fileTree`, `prompt` and `tabIcons` were missing) and say which GFM features the markdown-it preset does not have: footnotes, task lists and bare URLs.

## 0.6.0
<sub>2026-11-11</sub>

- *(minor)*
  Require Sätteri 0.11.3 or later, which Astro ships from 7.4.7 (`@astrojs/markdown-satteri` 0.4.7). The plugins now read the document's features from Sätteri itself, so in Astro `satteriRuby()` needs no `features` passed to it, and tabs and steps no longer allow for a Sätteri that passes none. On Astro 7.4.6 or earlier, update Astro first.

## 0.5.0
<sub>2026-11-03</sub>

- *(minor)*
  Add `fileTree`, on by default like every other feature: ` ```filetree ` fences render as file trees, and an options object passes a theme or icons to the plugin. The presets' stylesheets include its styles. Hosts that highlight code first, such as Astro with Shiki, need `filetree` in their excluded languages, as with `mermaid`.
- *(minor)*
  Add `prompt`, on by default like every other feature: ` ```prompt ` fences render as AI prompts to copy or open in AI services, and an options object passes services, text or a highlighter to the plugin. The presets' stylesheets include its styles. Hosts that highlight code first, such as Astro with Shiki, should alias `prompt` to `markdown` and keep each fence's meta on its `<pre>`.

## 0.4.0
<sub>2026-11-02</sub>

- *(minor)*
  Add `copyCode`, on by default like every other feature: every code block gets a copy button, shown once the page loads the plugin's client script. An options object sets the button's icons and text. The presets' stylesheets include its styles.

## 0.3.0
<sub>2026-10-28</sub>

- *(minor)*
  Add `tabIcons`, on by default like every other feature: tab labels get the icon their text matches or a `[!keyword]` marker names. The presets' stylesheets include its styles.

## 0.2.0
<sub>2026-10-28</sub>

- *(minor)*
  Add `mermaidPele`, on by default like every other feature: ` ```mermaid ` code blocks render to inline SVG with Pele, and the presets' stylesheets include its theme. With remark, stringify with `allowDangerousHtml: true` (Astro already does); in Astro, leave `mermaid` out of highlighting with `syntaxHighlight: { type: "shiki", excludeLangs: ["mermaid"] }`, since Astro highlights code blocks before the plugins run.
- *(minor)*
  Add `caption`, on by default like every other feature: a `~:` line right after a block captions it, wrapping the block in a `<figure>`. The presets' stylesheets include its styles.
- *(patch)*
  Captioned lightbox images: a lightbox image (`!![alt](src)`) followed by a `~:` caption is now the figure's content, so its trigger sits directly in the `<figure>` without unwrap-images. The lightbox plugins take a `caption` option (off by default) that shows a captioned image's caption under it in the dialog; repeated images share one dialog, which shows the first caption any of them has. The presets pass lightbox options through (`lightbox: { caption: true }`). The lightbox READMEs are now generated from its guide.

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  First Sätteri plugins, for Astro 7's default markdown processor, rendering the same HTML as the markdown-it and remark plugins:

  - `@mirrordown/sat-slug`: heading ids, shared slugging with `mdit-slug` and `remd-slug`.
  - `@mirrordown/sat-github-alerts`: GitHub-style alerts, with the alert logic shared through `@mirrordown/core`, and the same stylesheet as the other engines.
  - `@mirrordown/sat-mark`: `==highlight==`, using the same scan as `remd-mark` from `@mirrordown/core`.
  - `@mirrordown/preset-satteri`: the Sätteri suite in one call, `markdownToHtml(source, mirrordown())` or Astro's `satteri(mirrordown())`, with Sätteri's built-in subscript and superscript turned on and smart punctuation off.
- *(minor)*
  `==mark==`, `++ins++` and `--del--` now pair delimiters the same way in every engine. `@mirrordown/core`'s `createDelimitedTransform` ports markdown-it's delimiter algorithm (the one markdown-it-mark and markdown-it-ins use), and the remark and Sätteri plugins run on it:

  - A closer pairs with the nearest opener: `==a ==b==` highlights only `b`, as markdown-it does.
  - Spans nest: `==a ==b== c==` is a highlight inside a highlight.
  - The extra marker of an odd-length run stays outside the span (`===a===` → `=<mark>a</mark>=`); `mdit-del` compared against `+` instead of `-` here, so its marker ended up inside.
  - `remd-del` no longer mishandles runs such as `--a --- b--` or `--+a+--`, which came from patterns copied from the ins plugin.

  New Sätteri plugins `@mirrordown/sat-ins` and `@mirrordown/sat-del`, also included in `@mirrordown/preset-satteri`. The `del` guide notes that smart punctuation, on by default in Astro, turns `--` into an en dash before the plugin runs.
- *(minor)*
  `[[key]]` now scans the same way in every engine. `@mirrordown/core`'s new `createKbdTransform` ports markdown-it-kbd's tokenizer, and `remd-kbd` and the new `@mirrordown/sat-kbd` run on it:

  - Keys nest: `[[a [[b]] c]]`.
  - A single `]` stays inside a key: `[[a]b]]`.
  - A line ending before the closing `]]` cancels the key even when formatting sits in between.
  - `[[[a]]` keeps the extra `[` outside the key.

  `remd-kbd` drops its `unist-util-find-*` and `unist-builder` dependencies. One difference is inherent to the engines and documented in the guide: markdown-it reads `[[*a]]*` as a key, while remark and Sätteri have already read the emphasis.

  `@mirrordown/sat-kbd` is included in `@mirrordown/preset-satteri`.
- *(minor)*
  `||spoiler||` now pairs delimiters with markdown-it's rules in every engine: `remd-spoiler` runs on `@mirrordown/core`'s delimiter scan (which gains the `|` marker), so a closer pairs with the nearest opener, spoilers nest, and an odd-length run's extra `|` stays outside; it drops its `unist-util-find-*` and `unist-builder` dependencies.

  New `@mirrordown/sat-spoiler` renders the same JavaScript-free click-to-reveal markup, ships the same stylesheet, and is included in `@mirrordown/preset-satteri`.
- *(minor)*
  Sätteri ports of the hast plugins: `@mirrordown/sat-squeeze-paragraphs`, `sat-unwrap-images`, `sat-sectionize`, `sat-lightbox` and `sat-autolink-headings`, all included in `@mirrordown/preset-satteri` (whose stylesheet now also imports the lightbox and autolink-headings styles). Their output is identical to the markdown-it and rehype plugins'. `sat-autolink-headings` takes the same options as `remd-autolink-headings`, including the hast-node ones (`content`, `group`, `properties`, `headingProperties`, `test`).

  The rules these engines must compute identically move into `@mirrordown/core` (`isEmptyParagraph`, `isImageParagraph`, `sectionize`, `headingRank`, and the lightbox's marker, ids and markup), which the rehype plugins now use too; their output is unchanged, and squeeze-paragraphs and unwrap-images drop `hast-util-whitespace`.
- *(minor)*
  New `@mirrordown/sat-ruby`: ruby annotations (`{base|reading}`) for Sätteri, with the same output as `remd-ruby` and `mdit-ruby`, and no parser changes. It finds rubies in each block's source and re-parses the content around them with each ruby held as a placeholder, so `|` stays a hard delimiter (the base and reading are parsed on their own) and constructs around a ruby wrap it whole. Pass it the document's `features`. In `@mirrordown/preset-satteri` it runs first among the mdast plugins and gets the preset's features.
- *(minor)*
  New `@mirrordown/sat-abbr`: abbreviations (`*[term]: definition`) for Sätteri, with the same output as `remd-abbr` and `mdit-abbr`, and included in `@mirrordown/preset-satteri`. The definition and term rules move into `@mirrordown/core` (`parseAbbreviations`, `createAbbreviationScan`), which `remd-abbr` now uses too; its output is unchanged.
- *(minor)*
  New `@mirrordown/sat-steps`: numbered step sequences (`@1. Title` with `>` bodies) for Sätteri, with the same output as `remd-steps` and `mdit-steps`, and included in `@mirrordown/preset-satteri` along with its stylesheet. Step recognition moves into `@mirrordown/core` (`processSteps`), which `remd-steps` now uses too; its output is unchanged.
- *(minor)*
  New `@mirrordown/sat-tabs`: tabbed content blocks (`% Label` with `>` bodies) for Sätteri, with the same output as `remd-tabs` and `mdit-tabs`, and included in `@mirrordown/preset-satteri` along with its stylesheet. Recognition is shared with `remd-tabs` through `@mirrordown/core`. A panel's `aria-label` is its label's text when tabs renders, so list `satteriTabs()` after the plugins for inline syntax (the preset does).
- *(minor)*
  Sätteri 0.11 reads attribute blocks and definition lists the way Mirrordown's other engines do, so the Sätteri suite now covers every feature:

  - `preset-satteri` has `attrs` and `definitionList` options, on by default like the other presets, which turn on Sätteri's own `attributes` and `definitionList` features. With them, the preset renders every shared fixture as `preset-remark` and `preset-markdown-it` do.
  - The `sat-*` packages accept Sätteri 0.11 as well as 0.10 (`^0.10.5 || ^0.11.0`); Astro's Sätteri integration is still on 0.10, where the plugins work as before.
  - An attribute block ending a tab or step header (`% Tab {.tab}`, `@1. Step {.step}`) now goes on the item in `sat-tabs` and `sat-steps`, as in the other engines: Sätteri read it off the header's paragraph before recognition, and the item didn't get it.
  - `sat-ruby` parses a ruby's base and reading with the document's features, which Sätteri 0.11.3 and later tell plugins; its `features` option is only needed with an older Sätteri.
- *(patch)*
  New `@mirrordown/sat-inline-svg`: inlines referenced local `.svg` images as `<svg>` elements in Sätteri, resolving them against the `fileURL` compile option, with the same output as `mdit-inline-svg` and `remd-inline-svg`. The size limits, deduplication and markup move into `@mirrordown/core` (`inlineSvgMarkup`, `svgSpriteId`), which the markdown-it and rehype plugins now use too; their output is unchanged. Like the other presets, `@mirrordown/preset-satteri` leaves it out because it reads files from disk.
