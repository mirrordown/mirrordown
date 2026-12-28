# Changelog



## 0.1.2
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.1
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

## 0.1.0
<sub>2026-11-24</sub>

- *(minor)*
  Add the task-lists plugin set: GFM's task lists in markdown-it, and six more task markers in markdown-it, remark and Sätteri, each with a meaning, a label and an icon.

  - **markdown-it renders GFM's task lists**, byte for byte as remark-gfm and Sätteri do.

    ```markdown
    - [ ] to do
    - [x] done
    ```

    Renders `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" disabled> to do</li><li class="task-list-item"><input type="checkbox" checked disabled> done</li></ul>`. In remark and Sätteri these two stay GFM's own: the plugin leaves them alone when GFM is on, and reads them itself when it is off.

  - **Six more markers say what state a task is in** (all engines): `/` in progress, `-` cancelled, `>` forwarded, `<` scheduled, `?` question, `!` important. They are the markers the Obsidian community's themes and the Tasks plugin agree on.

    ```markdown
    - [/] writing the guide
    - [?] which licence
    ```

    Renders `<li class="task-list-item" data-task="/"><input type="checkbox" disabled aria-label="In progress"> writing the guide</li>` and `<li class="task-list-item" data-task="?"><input type="checkbox" disabled aria-label="Question"> which licence</li>`. Only `x` is a done task: none of the six is checked, since a task that is in progress, cancelled or put off is not finished. Obsidian itself ticks every box but an empty one.

  - **Any other marker is text.** `- [b] text`, `- [1] reference` and `- [!NOTE] text` render as written.

  - **The `markers` option** (all engines) adds a marker, relabels one, which is also how the labels are translated, or turns one off. **`fallback: true`** reads any single character as a task, as Obsidian does; such a marker gets `data-task` and no label.

    ```ts
    remarkTaskLists({
      markers: {
        b: "Bookmark", // - [b] read later is a task labelled "Bookmark"
        "?": "Frage", // relabelled
        "!": false // - [!] text is text again
      }
    })
    ```

  - **A stylesheet draws an icon for each of the six** (all engines), in its own colour, in a light and a dark scheme: a dashed circle, a square with a minus, an arrow, a calendar, a circle with a question mark and a triangle with an exclamation mark, from Lucide. To-do and done keep the browser's checkbox. Import `@mirrordown/mdit-task-lists/styles`, `@mirrordown/remd-task-lists/task-lists.css` or `@mirrordown/sat-task-lists/task-lists.css`; without it the six show an unchecked box. Each colour takes any CSS colour through a custom property:

    ```css
    :root { --markdown-task-lists-question: oklch(0.6 0.16 300); }
    ```

  - **remark needs the set's handlers for the label.** Pass `taskListsHastHandlers` to `remark-rehype` (`{ handlers: taskListsHastHandlers }`); without them a task renders with an unlabelled box.

  Known difference: in Sätteri a box followed only by an attribute block, `- [?] {.cls}`, is text; markdown-it and remark render a task with no text.

  `@mirrordown/core` gains `createTaskResolver`, `matchTaskBox`, `startAfterBox`, `TASK_MARKERS` and the `TaskListsOptions` type.
