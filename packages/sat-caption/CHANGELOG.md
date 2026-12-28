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
  Fixes for `~:` caption lines the three engines found in different places, or not at all.

  - **A caption is found after emphasis or a code span that spans lines** (all engines).

    ```markdown
    *emph
    more* text
    ~: caption
    ```

    Was, in remark and Sätteri, one paragraph ending in the text `~: caption`. Now a figure around the paragraph with `<figcaption>caption</figcaption>`, as in markdown-it. After a code span that spans lines (`` `a `` then `` b` text ``) no engine found the caption; all three do now.

  - **A `~:` inside emphasis or a link's text is text** (markdown-it).

    ```markdown
    ![i](a.jpg) *foo
    ~: bar*
    ```

    Was unbalanced HTML: `<p>… <em>foo</p><figcaption>bar</em></figcaption>`. Now the paragraph `<p><img …> <em>foo\n~: bar</em></p>`, as in remark and Sätteri. The same goes for a link whose text holds the line break.

  - **A caption in a task-list item captions the task, not the list** (remark, Sätteri).

    ```markdown
    - [ ] Task
      ~: cap
    - [ ] Two
    ```

    Was one figure around the whole list. Now a figure in the first item, `<figure class="markdown-caption"><p>Task</p><figcaption>cap</figcaption></figure>`, as a caption in any other list item renders. The same was wrong for an item whose content starts on the line after its marker.

  - **A `text-align` style written on a caption is kept** (markdown-it), with the attrs plugin.

    ```markdown
    ![x](a.jpg)
    ~: cap {style="text-align:center"}
    ```

    Was `<figure class="markdown-caption">`, the style dropped. Now `<figure class="markdown-caption" style="text-align:center">`, as in remark and Sätteri. A style on a table's caption is kept as well.

  - **A caption after a `prompt` block wraps the whole prompt** (markdown-it), with the prompt plugin.

    ````markdown
    ```prompt
    Do the thing
    ```
    ~: A prompt
    ````

    Was a `<figure>` opened inside the prompt's preview and closed outside the prompt. Now `<figure class="markdown-caption"><div class="markdown-prompt">…</div><figcaption>A prompt</figcaption></figure>`, as in remark and Sätteri.

  - **A caption line after a link reference definition captions nothing, however the definition is written** (markdown-it).

    ````markdown
    ```
    code
    ```
    [a]:
    b
    ~: cap
    ````

    Was a figure around the code block. Now the code block followed by `<p>~: cap</p>`, as in remark and Sätteri, because the definition stands between the two.

  - **Indented code that looks like a link reference definition takes its caption** (markdown-it).

    ```markdown
    Indented:

        [home]: x
    ~: A caption
    ```

    Was the code block followed by `<p>~: A caption</p>`. Now a figure around the code block, as in remark and Sätteri.

  - **A backslash ending an inner caption, before an outer caption line, is not a line break** (remark, Sätteri).

    ```markdown
    > > Inner
    > ~: inner\
    ~: outer
    ```

    Was `<figcaption>inner<br></figcaption>`. Now `<figcaption>inner</figcaption>`, as in markdown-it.

  - **Carriage returns never reach the output** (remark, Sätteri). In a document with CRLF line endings, a captioned paragraph of several lines ended in a carriage return; in one with lone CR line endings, no caption was found. Both now render as they do with LF.

  The guide now says where a caption's rules stop holding.

## 0.2.0
<sub>2026-11-11</sub>

- *(minor)*
  Require Sätteri 0.11.3 or later, which Astro ships from 7.4.7 (`@astrojs/markdown-satteri` 0.4.7). The plugins now read the document's features from Sätteri itself, so in Astro `satteriRuby()` needs no `features` passed to it, and tabs and steps no longer allow for a Sätteri that passes none. On Astro 7.4.6 or earlier, update Astro first.

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  Add the caption plugin set: a `~:` line written right after a block captions it, wrapping the block in `<figure class="markdown-caption">` with a `<figcaption>`. Any block can take a caption (an image, paragraph, quote, code, table, list, or the containers other plugins add); a heading, thematic break, raw HTML or another caption can't. An image alone in its paragraph becomes the figure's content, and its alt text stays its alt text. The caption runs to the end of its paragraph and holds inline markdown; the `>` markers and indentation a caption line is written with decide which block it captions, as attrs places a line of attributes, and attributes ending a caption go on the figure. The markdown-it, remark and Sätteri plugins emit identical HTML.
- *(patch)*
  Captioned lightbox images: a lightbox image (`!![alt](src)`) followed by a `~:` caption is now the figure's content, so its trigger sits directly in the `<figure>` without unwrap-images. The lightbox plugins take a `caption` option (off by default) that shows a captioned image's caption under it in the dialog; repeated images share one dialog, which shows the first caption any of them has. The presets pass lightbox options through (`lightbox: { caption: true }`). The lightbox READMEs are now generated from its guide.
