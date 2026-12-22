---
"@mirrordown/core": minor
"@mirrordown/remd-abbr": patch
"@mirrordown/sat-abbr": patch
"@mirrordown/mdit-del": patch
"@mirrordown/remd-del": patch
"@mirrordown/sat-del": patch
"@mirrordown/mdit-ins": patch
"@mirrordown/remd-ins": patch
"@mirrordown/sat-ins": patch
"@mirrordown/mdit-mark": patch
"@mirrordown/remd-mark": patch
"@mirrordown/sat-mark": patch
"@mirrordown/mdit-kbd": patch
"@mirrordown/remd-kbd": patch
"@mirrordown/sat-kbd": patch
"@mirrordown/mdit-spoiler": patch
"@mirrordown/remd-spoiler": patch
"@mirrordown/sat-spoiler": patch
"@mirrordown/mdit-caption": patch
"@mirrordown/remd-caption": patch
"@mirrordown/sat-caption": patch
"@mirrordown/remd-steps": patch
"@mirrordown/sat-steps": patch
"@mirrordown/remd-tabs": patch
"@mirrordown/sat-tabs": patch
"@mirrordown/sat-task-lists": patch
"@mirrordown/sat-ruby": patch
"@mirrordown/preset-remark": patch
"@mirrordown/preset-satteri": patch
---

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
