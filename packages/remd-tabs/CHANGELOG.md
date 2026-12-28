# Changelog












## 0.2.7
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.2.6
<sub>2026-12-22</sub>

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
  The other remark and rehype plugins no longer walk the document with `unist-util-visit`, which builds and names a function for every node it passes. The output is the same; with every plugin but diagrams on, Mirrordown's 34 guide pages render in about 390 ms where they took about 475 ms.

  Times are what each plugin takes by itself to go through the 34 guide pages, already parsed.

  - **`remd-copy-code`**: 12 ms, now 2 to 3.
  - **`remd-mermaid-pele`**: 11.5 ms, now 2.5, about half of it drawing the pages' diagrams.
  - **`remd-file-tree`**: 10.7 ms, now 1.4.
  - **`remd-autolink-headings`**: 10.5 ms, now 1.1.
  - **`remd-squeeze-paragraphs`**: 10.4 ms, now 1.2.
  - **`remd-unwrap-images`**: 10.4 ms, now 1.2.
  - **`remd-tab-icons`**: 10.3 ms, now 1.2.
  - **`remd-github-alerts`**: 6.3 ms, now 1.1.
  - **`remd-steps`**: 5.7 ms, now 1.1. Reads a page further only when a line starts as a step does (`@1.`).
  - **`remd-task-lists`**: 5.7 ms, now 0.6.
  - **`remd-image-size`**: 5.7 ms, now 0.7.
  - **`remd-ruby`**: 2.2 ms, now 1.2.
  - **`remd-tabs`**: 7.6 ms, now 6.4. Nearly every guide page has tabs, so most of this is the work of building them. It lays out the lines of a paragraph only when one starts as a tab does (`% `, `%+ `), and leaves a page with no such line after one walk (the same pages without their tabs: 4.7 ms, now 0.9).

## 0.2.5
<sub>2026-11-24</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.3.0

## 0.2.4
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

## 0.2.3
<sub>2026-11-03</sub>

- *(patch)*
  Clip tabs to their rounded corners with `overflow: clip` rather than `hidden`, so they're no longer a scroll container: sticky content in a panel, such as a file tree's folder rows, now sticks to the page. `display: flow-root` keeps floats in a panel contained, as before.

## 0.2.2
<sub>2026-10-28</sub>

- *(patch)*
  A tab strip too long for its group now scrolls with a thin scrollbar and fades at each edge that has more labels to scroll to (where scroll-driven animations are supported: Chrome 115+, Safari 26+). A strip that fits doesn't fade.

## 0.2.1
<sub>2026-10-28</sub>

- *(patch)*
  Tab and step headers are placed by their `>` markers in remark and Sätteri, as markdown-it reads them. A header right after a paragraph, at its level, interrupts it and starts a group. A header written with a panel's or step body's own `>` is that panel's content: `% Tab` or `@1. Step` there starts a group inside it, and a nested header (`%%`, `@@`) with nothing to nest in stays text. Before, both became the next tab or step of the outer group.
- *(patch)*
  A line written without a tab panel's or step body's `>` right after the last panel now starts a paragraph after the group in remark and Sätteri, as markdown-it reads it, instead of continuing the panel's last paragraph (CommonMark's lazy continuation). The lines after it, and attributes ending them, go with it.

## 0.2.0
<sub>2026-10-28</sub>

- *(minor)*
  Make `mdit-tabs` and `remd-tabs` render identical HTML. `remd-tabs` no longer drops a depth-skipping header line (`% Tab One` followed by `%%% Too Deep`) and pulls the following content into the previous tab: the skipped-depth line now ends the group and renders as an ordinary paragraph, and a depth-1 header after it starts a new group, as in `mdit-tabs`. `remd-tabs` also splits a tab header that a nested blockquote lazily absorbed (`> > quote` followed by `% Tab Two`), which previously merged the next tab into the quote. `mdit-tabs` now emits the radio inputs' `hidden` and `checked` attributes bare, as `remd-tabs` does, instead of `hidden=""` and `checked=""`.
- *(minor)*
  Tab labels behave the same in every engine:

  - `remd-tabs` keeps a tab's label in the tree, as a `tabsLabel` node that is the first child of each `tabsItem` (the `label` field is gone), so remark plugins that run after it also apply to the label, and a panel's `aria-label` is the label's final text.
  - `data-tabs-group` hashes each label's plain text without a trailing attrs block, as the tabs specification describes. `mdit-tabs` hashed the raw markdown, so labels with links, images, entities or escapes got different ids in markdown-it and remark; labels with a trailing `{…}` change id in both.
  - `mdit-tabs` escapes a panel's `aria-label` once: `npm & yarn` rendered as `aria-label="npm &amp;amp; yarn"`.
  - `mdit-tabs` nests its panel tokens inside the tabs tokens, so `mdit-sectionize` no longer opens a `<section>` around a heading in a tab panel that closed outside the panel.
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

## 0.1.3
<sub>2026-06-28</sub>

- *(patch)*
  Improve JSR package scores: add package descriptions, document all exported symbols (JSDoc), add READMEs for the inline-svg packages, clear slow-type errors on the exported hast handlers, and trim internal regex constants from the public API.

## 0.1.2
<sub>2026-06-28</sub>

- *(patch)*
  First publish to JSR (alongside npm). All 30 packages are claimed on the
  @mirrordown JSR scope with the repo linked, so `npx jsr publish` authenticates
  via GitHub Actions OIDC — no token. Publishes 0.1.2 to npm and JSR together.

## 0.1.1
<sub>2026-06-25</sub>

- *(patch)*
  fix: resolve `catalog:` protocol in published dependencies

  0.1.0 was published with Yarn's `catalog:` specifier left literally in
  `dependencies`/`devDependencies`, so consumers could not install the affected
  packages. Packages are now packed with `yarn pack` (which resolves `catalog:`
  to the concrete version ranges from `.yarnrc.yml`) before `npm publish`.

## 0.1.0

<sub>2026-06-23</sub>

- _(minor)_

  # Initial release

  First public release of the `@mirrordown/markdown` suite — a collection of markdown syntax extensions for the [unified](https://unifiedjs.com/) (remark/rehype) and [markdown-it](https://github.com/markdown-it/markdown-it) ecosystems.

  ## Packages

  **Remark/rehype plugins** (`@mirrordown/remd-*`):
  - `abbr` — abbreviation definitions that auto-expand matching text with `<abbr>` tooltips
  - `attrs` — `{attrs}` syntax for adding HTML attributes to markdown elements
  - `definition-list` — `<dl>`/`<dt>`/`<dd>` syntax from PHP Markdown Extra
  - `del` — `~~strikethrough~~` rendered as `<del>` instead of `<s>`
  - `github-alerts` — `> [!NOTE]` callout boxes matching GitHub's alert syntax
  - `inline-svg` — inlines local `.svg` images into the HTML output with size/occurrence/sprite controls
  - `ins` — `++inserted text++` rendered as `<ins>`
  - `kbd` — `[[Ctrl]]+[[C]]` syntax for `<kbd>` keyboard input elements
  - `mark` — `==highlighted text==` rendered as `<mark>`
  - `ruby` — DenDen-ruby syntax (`{base|reading}`) for `<ruby>`/`<rt>`/`<rp>` annotations
  - `steps` — numbered `@N. step` syntax for procedural guides
  - `sub` — `~subscript~` rendered as `<sub>`
  - `sup` — `^superscript^` rendered as `<sup>`
  - `tabs` — `% Tab` syntax for tabbed content panels
  - `unwrap-images` — lifts block-only images out of wrapping `<p>` tags

  **Markdown-it plugins** (`@mirrordown/mdit-*`): same plugin set, ported for the markdown-it pipeline.

  **VSCode extensions** (`markdown-*`): each plugin wrapped as a VSCode extension that contributes its syntax to the built-in markdown preview. (Publishing to the VSCode Marketplace is wired separately and is not part of this npm release.)

  ## Highlights
  - Designed to work together — `attrs` understands custom container nodes from `tabs`/`steps`/`definition-list`/`github-alerts`, and `tabs`/`steps` nest bidirectionally.
  - Type-aware: every package ships `.d.mts` declarations and externalizes `unist`/`mdast`/`hast` types so downstream consumers see compatible types.
  - Tested: 880 tests covering every plugin's syntax, plus cross-plugin integration tests for nested constructs (tabs-in-steps, attrs-on-defList, github-alerts-with-attrs, etc.).
  - Documented at [github.com/mirrordown/mirrordown](https://github.com/mirrordown/mirrordown).
