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
  Fifteen Sätteri plugins no longer read the whole document tree to find the few nodes they change. The output is the same; with every plugin on, Mirrordown's 34 guide pages render in 157 ms where they took 343 ms.

  Reading a node of Sätteri's tree from JavaScript builds it, and that is most of what a plugin costs. These plugins now ask Sätteri for the nodes they need (a visitor filtered to headings, images or code blocks), or look at the source or a node's text first and read the tree only when there is something to do. Times are what each plugin adds to rendering the 34 guide pages when it is the only one on.

  - **`sat-slug`**: 37 ms, now 4. Visits the headings instead of walking the tree for ids written by hand first. An id written by hand further down than a generated id it clashes with still wins, as before.
  - **`sat-lightbox`**: 35 ms, now 4. Walks the tree only on a page where an image is marked with `!`.
  - **`sat-abbr`**: 34 ms, now 8. Walks the tree for definitions only when a line of the source can be one.
  - **`sat-tab-icons`**: 33 ms, now 3. Visits the tab groups instead of walking the tree for them.
  - **`sat-tags`**: 24 ms, now 4. Lists the tags as it makes them instead of reading the finished tree again. `data.tags` is in document order, as before.
  - **`sat-cjk-breaks`**: 19 ms, now 6. Reads only the blocks that hold a wide character or a zero-width space.
  - **`sat-tabs`**: 50 ms, now 41. Blocks that cannot be part of a tab group are no longer copied.
  - **`sat-github-alerts`**: 9 ms, now 6. **`sat-squeeze-paragraphs`**: 8 ms, now 4. **`sat-unwrap-images`**: 9 ms, now 4. Each checks a quote's or a paragraph's text before reading its children.
  - **`sat-mermaid-pele`**: 10 ms, now 7. **`sat-file-tree`**: 7 ms, now 5. Each finds its blocks by the class of the `<code>` element before reading a `<pre>`.
  - **`sat-block-ids`**: 7 ms, now 4. Reads nothing in a document without a `^`, and walks the tree only when a text ends in a marker.
  - **`sat-copy-code`**: 13 ms, now 10. Reads a block's code when its `<code>` element is visited, not from the `<pre>` around it.

  Three plugins cost more beside the others than alone, because they read what other plugins built. That reading is what changed, and it accounts for most of the last 27 ms of the whole-preset figure.

  - **`sat-tab-icons`**: beside the tabs plugin, pairs each label with its panel as the two are visited, and reads a label's children only when its text starts with a `[!` marker. The icon markup for a label matched by its name is kept for the life of the plugin, up to 512 names.
  - **`sat-cjk-breaks`**: under a tab panel, a step or an alert, reads the block the wide character is in, where it read the whole tree.
  - **`sat-autolink-headings`**: looks up a heading's index and parent only when `test` is a function, the one case that is given them.

  The exported `LightboxPlugin`, `TabIconsPlugin`, `CjkBreaksPlugin` and `BlockIdsPlugin` types name the visitors these plugins now define. No option changed.
- *(patch)*
  The Sätteri plugins for tabs and sections read less of the document. The output is the same. Times are what each plugin adds to rendering Mirrordown's 34 guide pages when it is the only one on.

  - **`sat-tabs`**: 45 ms, now 38. Runs of blocks that cannot be part of a tab group are left out of what recognition is given, and the blocks that are read come from one read of the tree instead of a lookup for each field.
  - **`sat-sectionize`**: 13 ms, now 10. Visits the headings instead of reading the tag name of every top-level element, and changes nothing in a document without a top-level heading. The exported `SectionizePlugin` type names the visitor the plugin now defines.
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
  Fixes for edge cases where the three engines read `% Tab` headers and their `>` panels differently; the first one changes what markdown-it renders for a panel, inside another block, that holds a blank line written without `>`.

  - **Inside a list item, blockquote or step, a blank line without `>` in a panel ends the blocks before it** (markdown-it).

    ```markdown
    - % A
      > - a

      > - b
    ```

    Was one loose list in the panel, `<ul><li><p>a</p></li><li><p>b</p></li></ul>`. Now two lists, `<ul><li>a</li></ul><ul><li>b</li></ul>`, as in remark and Sätteri. This can change an existing document: a list or a code fence in such a panel no longer continues across the blank line (a fence ends there, and the lines after it are read as new blocks). Write the blank line as a lone `>` to keep the list or fence together, which works in every engine. A panel made of paragraphs renders as before, and at the top level of a document a blank line ends the tabs, as it always did.

  - **A header ends at the end of its line: a trailing backslash or trailing spaces make no line break** (all engines).

    ```markdown
    % A\
    % B
    > Body.
    ```

    Was, in remark and Sätteri, the paragraph `<p>% A<br></p>` followed by a group holding only B. Now one group with the labels `A\` and `B`, as in markdown-it. Two trailing spaces did the same and are now dropped; markdown-it used to keep a header's trailing spaces in the label and its `aria-label`, and read `%` followed only by a space as a tab with an empty label (it is now the text `%`). A panel line directly before a header no longer ends in `<br>` either.

  - **A line that is neither a header nor a `>` line ends the tabs wherever it is written** (remark, Sätteri).

    ```markdown
    % A
    text
    ```

    Was the paragraph `<p>% A\ntext</p>`, with no tabs. Now a group with the tab A, followed by `<p>text</p>`, as in markdown-it.

  - **Such a line between a panel and the next header ends the group there** (remark, Sätteri).

    ```markdown
    % A
    > a
    text
    % B
    > b
    ```

    Was one group, with `text` in A's panel. Now a group holding A, then `<p>text</p>`, then a second group holding B, as in markdown-it. Directly after a header that follows a panel (`% Two` then `text`), the line was that tab's panel and now follows the group.

  - **Every line of a nested tab's panel stays in the panel** (remark, Sätteri).

    ```markdown
    % A
    %% B
    > one
    > two
    ```

    Was `one` in B's panel and `two` moved out of it, into A's. Now `<p>one\ntwo</p>` in B's panel, as in markdown-it.

  - **The lines after the tabs are read as the blocks they are written as** (remark, Sätteri).

    ```markdown
    % One
    > First
    After
    > quoted
    ```

    Was `<p>After\nquoted</p>` after the group. Now `<p>After</p><blockquote><p>quoted</p></blockquote>`, as in markdown-it. With the steps plugin, a tab group written directly under a step's body (`@1. A`, `> body`, `% Tab`, `> t`) is recognised for the same reason; it was the text `% Tab\nt`.

  - **A header is found after emphasis, a code span or a link that spans lines** (remark, Sätteri).

    ```markdown
    % A
    > *emph
    > more* text
    % B
    > b
    ```

    Was `<p>% B\nb</p>` at the end of A's panel. Now B is the group's second tab, as in markdown-it.

  - **Carriage returns never reach the output** (remark, Sätteri). In a document with CRLF line endings, a panel paragraph followed by a header ended in a carriage return. It now renders as it does with LF.

  - **Tabs in a list item end where the item ends** (markdown-it).

    ```markdown
    - % One
    > First.
    ```

    Was `First.` as the tab's panel, inside the item. Now the item holds the tab and `<blockquote><p>First.</p></blockquote>` follows the list, as in remark and Sätteri. A header written outside the item after a blank line likewise starts a group of its own instead of becoming the item's next tab.

  - **A header written in a list item after text starts tabs** (remark, Sätteri).

    ```markdown
    - text
      % A
      > a
    ```

    Was the text `% A` and a blockquote. Now `<li>text` followed by the tabs, as in markdown-it.

  - **A line written short of a list item's content continues the item** (markdown-it).

    ```markdown
    - item
    % A
    ```

    Was a list followed by a tab group. Now `<li>item\n% A</li>`, as in remark and Sätteri and as CommonMark reads the line; indent the header to the item's content to start tabs there. In the same way `para` after `- % A` and `  > a` was a paragraph after the list and is now text in the item, after the tabs.

  - **Inside a list item or blockquote, tabs that a plain line ended are not continued after a blank line** (remark, Sätteri).

    ```markdown
    - % A
      > a
      text

      % B
      > b
    ```

    Was one group, with `text` in A's panel and B as its second tab. Now a group holding A, `<p>text</p>`, and a second group holding B, as in markdown-it.

  - **A `>` indented four columns or more is not a panel line** (all engines).

    ```markdown
    % A
        > Body.
    ```

    Was a tab with the panel `<p>Body.</p>` in markdown-it, and the paragraph `<p>% A\n> Body.</p>` with no tabs in remark and Sätteri. Now the tab A with an empty panel, followed by `<p>> Body.</p>`, in every engine. In markdown-it, such a line after a panel line stays in the panel as the text `> b`, and after a blank `>` line it is indented code after the tabs.

  - **A header indented four columns or more after text continues the paragraph** (remark, Sätteri).

    ```markdown
    text
        % A
    ```

    Was `<p>text</p>` followed by a tab group. Now `<p>text\n% A</p>`, as in markdown-it.

  - **An escaped header is text** (remark, Sätteri).

    ```markdown
    \% A
    > b
    ```

    Was a tab A with the panel `b`. Now `<p>% A</p><blockquote><p>b</p></blockquote>`, as in markdown-it. In remark `%\+ A` and `&#37; A` were tabs too, and are now text.

  - **A label that links through a reference definition gives the same `aria-label` and ids as its text** (markdown-it).

    ```markdown
    % [text][foo]
    > Body.

    [foo]: https://example.com
    ```

    Was `aria-label="[text][foo]"`, with a `data-tabs-group` and input ids built from that bracketed text. Now `aria-label="text"` and the ids remark and Sätteri give, which are those of a tab labelled `text`.

  - **Tab groups are numbered in the order they are written** (markdown-it, remark). A group's input `name` and `id` include its place among the document's groups, and the engines counted it differently when a group sits in a footnote definition (remark counted it last) or in a `prompt` block's preview (markdown-it counted it last).

    ````markdown
    ```prompt
    % A
    > a
    ```

    % B
    > b
    ````

    Was `name="tabs-4aafe540"` for A and `name="tabs-fdb5a880"` for B in markdown-it. Now `tabs-fdb5a87f` and `tabs-4aafe541`, the ids these two groups have without the prompt block around the first, and the same ids in every engine.

  - **`md.parse(src)` without an `env` no longer throws** (markdown-it).

  - **A code fence left open at the end of a panel keeps its last line ending** (markdown-it).

    ````markdown
    % A
    > ```
    > code
    % B
    > b
    ````

    Was `<code>code</code>`. Now `<code>code\n</code>`, as in remark and Sätteri.

  - **A tab character after a panel's `>` is the marker's space** (markdown-it). A panel line written as `>`, a tab character, then text was indented code; it is now a paragraph, as in remark and Sätteri.

  - **A line without any `>` after tabs in a blockquote leaves the blockquote** (remark, Sätteri).

    ```markdown
    > % A
    > > body
    plain
    ```

    Was `<p>plain</p>` inside the blockquote, after the group. Now after the blockquote, as in markdown-it.

  - **A tab header in a sub-step's body starts tabs** (remark, Sätteri), with the steps plugin.

    ```markdown
    @1. A
    @@1. B
    > text
    > % Tab
    > > body
    ```

    Was `<p>text\n% Tab</p>` and a blockquote in the sub-step's body. Now `<p>text</p>` followed by the tab group, as in markdown-it.

  - **An attribute block on its own line after the tabs goes on the group** (Sätteri).

    ```markdown
    % A
    > a
    {.x}
    ```

    Was dropped. Now `<div class="markdown-tabs x" …>`, as in markdown-it and remark.

  - **An attribute block on its own line after content that ended the tabs goes on that content** (remark, Sätteri).

    ```markdown
    % A
    > a
    text
    > q
    {.x}
    ```

    Was `<p class="x">text\nq</p>` in remark and the same paragraph without the class in Sätteri. Now `<p>text</p><blockquote class="x"><p>q</p></blockquote>`, as in markdown-it.

  - **Attributes on a panel line under a header that follows a nested quote are kept** (Sätteri).

    ```markdown
    % A
    > > x
    % B
    > b {.y}
    ```

    Was `<p>b</p>` in B's panel. Now `<p class="y">b</p>`, as in markdown-it and remark.

  - **`remd-tabs` joins a `className` set by another plugin with the element's own class.** An element given `data.hProperties.className` rendered two `class` attributes, and browsers ignore the second.

  The guide's "Things to know" section lists the differences between engines that remain.

## 0.2.0
<sub>2026-11-11</sub>

- *(minor)*
  Require Sätteri 0.11.3 or later, which Astro ships from 7.4.7 (`@astrojs/markdown-satteri` 0.4.7). The plugins now read the document's features from Sätteri itself, so in Astro `satteriRuby()` needs no `features` passed to it, and tabs and steps no longer allow for a Sätteri that passes none. On Astro 7.4.6 or earlier, update Astro first.

## 0.1.3
<sub>2026-11-03</sub>

- *(patch)*
  Clip tabs to their rounded corners with `overflow: clip` rather than `hidden`, so they're no longer a scroll container: sticky content in a panel, such as a file tree's folder rows, now sticks to the page. `display: flow-root` keeps floats in a panel contained, as before.

## 0.1.2
<sub>2026-10-28</sub>

- *(patch)*
  A tab strip too long for its group now scrolls with a thin scrollbar and fades at each edge that has more labels to scroll to (where scroll-driven animations are supported: Chrome 115+, Safari 26+). A strip that fits doesn't fade.

## 0.1.1
<sub>2026-10-28</sub>

- *(patch)*
  Tab and step headers are placed by their `>` markers in remark and Sätteri, as markdown-it reads them. A header right after a paragraph, at its level, interrupts it and starts a group. A header written with a panel's or step body's own `>` is that panel's content: `% Tab` or `@1. Step` there starts a group inside it, and a nested header (`%%`, `@@`) with nothing to nest in stays text. Before, both became the next tab or step of the outer group.
- *(patch)*
  A line written without a tab panel's or step body's `>` right after the last panel now starts a paragraph after the group in remark and Sätteri, as markdown-it reads it, instead of continuing the panel's last paragraph (CommonMark's lazy continuation). The lines after it, and attributes ending them, go with it.

## 0.1.0
<sub>2026-10-28</sub>

- *(minor)*
  New `@mirrordown/sat-tabs`: tabbed content blocks (`% Label` with `>` bodies) for Sätteri, with the same output as `remd-tabs` and `mdit-tabs`, and included in `@mirrordown/preset-satteri` along with its stylesheet. Recognition is shared with `remd-tabs` through `@mirrordown/core`. A panel's `aria-label` is its label's text when tabs renders, so list `satteriTabs()` after the plugins for inline syntax (the preset does).
- *(minor)*
  Tab groups nested in step bodies and other containers work in every engine:

  - Block ids (the radio `name` and input ids) number the document's tab groups in the order they open, combined with the group id, instead of hashing a start line that nested groups don't reliably have. Two groups with the same labels in different steps shared radio names, so the first loaded with no panel open and the second's tabs switched the first. Ids of the first group on a page are unchanged; later groups' ids change. Core exports `tabsBlockId`, and `TabsListNode` no longer carries a `blockId`.
  - `mdit-tabs` keeps a group together across blank lines inside a container (a step body, tab panel, blockquote or list item) when another entry follows, as `remd-tabs` does: the empty `>` lines between entries are the container's own. At the top level a blank line still ends a group.
- *(patch)*
  A tab header written right after nested tab content (`> > Option C body.` then `% Code`) starts a tab in the outer group in every engine. CommonMark lazily continues the nested paragraph with it, so the remark and Sätteri plugins put it in the inner group (the tabs guide's own "Default open tab" demo showed `Code` beside `Option C`); they now read the source's `>` markers as markdown-it does, keeping the header at the depth it was written with and the blockquote structure of the lines after it. `processTabs` takes the document's source for this; the marker handling is shared with steps.
- *(patch)*
  A tab header that skips a level no longer loses content in the remark and Sätteri plugins, which dropped it and its body; they now render it as `mdit-tabs` does. In a tab's explicit `> %` body it stays in that panel as text, after any group nested there; in a group of plain `>` bodies it ends the group, and it and the lines after it follow the group as ordinary content, with the blockquotes their `>` markers give. A panel's content now also renders in document order in both plugins, rather than its body before its nested groups.
- *(patch)*
  Paragraphs in tab panels and step bodies keep what they had when recognition splits them around a header:

  - A hard break (`line\` then `more`) stays a `<br>` in `remd-tabs`, `remd-steps`, `sat-tabs` and `sat-steps`; it became a plain line break, unlike in `mdit-tabs` and `mdit-steps`.
  - Text split around a header keeps its source position, and the lines left together are one text node again, as remark gives them.
  - In `sat-tabs` and `sat-steps`, a paragraph keeps the attributes Sätteri read from its end. A header right after a panel's last paragraph continues that paragraph in CommonMark, so Sätteri saw the paragraph's attribute block mid-paragraph; with Sätteri's `attributes` feature on, the plugins now place that block once the header is split off, where Sätteri would have.
  - `mdit-tabs` and `mdit-steps` give the panel's opening token its body as `meta.attrsSource`, since the tokens inside index the body's lines, so `mdit-attrs` can read a line's indentation there.
- *(patch)*
  Sätteri 0.11 reads attribute blocks and definition lists the way Mirrordown's other engines do, so the Sätteri suite now covers every feature:

  - `preset-satteri` has `attrs` and `definitionList` options, on by default like the other presets, which turn on Sätteri's own `attributes` and `definitionList` features. With them, the preset renders every shared fixture as `preset-remark` and `preset-markdown-it` do.
  - The `sat-*` packages accept Sätteri 0.11 as well as 0.10 (`^0.10.5 || ^0.11.0`); Astro's Sätteri integration is still on 0.10, where the plugins work as before.
  - An attribute block ending a tab or step header (`% Tab {.tab}`, `@1. Step {.step}`) now goes on the item in `sat-tabs` and `sat-steps`, as in the other engines: Sätteri read it off the header's paragraph before recognition, and the item didn't get it.
  - `sat-ruby` parses a ruby's base and reading with the document's features, which Sätteri 0.11.3 and later tell plugins; its `features` option is only needed with an older Sätteri.
