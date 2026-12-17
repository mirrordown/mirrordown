---
"@mirrordown/core": minor
"@mirrordown/preset-satteri": minor
"@mirrordown/mdit-attrs": patch
"@mirrordown/remd-attrs": patch
"@mirrordown/mdit-github-alerts": patch
"@mirrordown/remd-github-alerts": patch
"@mirrordown/sat-github-alerts": patch
"@mirrordown/sat-steps": patch
"@mirrordown/sat-tabs": patch
"@mirrordown/mdit-steps": patch
"@mirrordown/remd-steps": patch
"@mirrordown/mdit-tabs": patch
"@mirrordown/remd-tabs": patch
---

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
