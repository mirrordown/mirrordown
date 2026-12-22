---
title: abbr
description: Adds abbreviation definitions that auto-expand matching text with tooltips.
---

<style>
  @import url("../../markdown.css");
</style>

## Overview

The `abbr` plugin lets you define abbreviations once and automatically wraps each place the term stands as a word of its own in an `<abbr>` element with a `title` attribute for the full expansion.

```html
<abbr title="HyperText Markup Language">HTML</abbr>
```

## Syntax

Define abbreviations using the `*[ABBR]: Full text` syntax, before or after the text that uses them. Definitions are removed from the output and matching words are wrapped automatically.

% Demo
> *[HTML]: HyperText Markup Language
> *[CSS]: Cascading Style Sheets
>
> Write HTML and CSS as normal — they are automatically expanded with tooltips.
% Code
> ````markdown
> *[HTML]: HyperText Markup Language
> *[CSS]: Cascading Style Sheets
>
> Write HTML and CSS as normal — they are automatically expanded with tooltips.
> ````

Write each definition on a line of its own. A definition line is read wherever a line starts a block, also directly against other text: it is removed, and the text before and after it stays as paragraphs of their own. A lazy line of a blockquote (one without its `>`) and a line indented four or more spaces past its paragraph are text, and so is a line after a task box (`- [x] *[HTML]: …`). A definition can come after the places that use its term, and the first definition of a term wins.

The title is the rest of the line exactly as written: formatting, character references and backslashes in it are not read. The space around the term and around the title is dropped, and a line that leaves either one blank is ordinary text. A backslash puts a bracket in a term (`*[a\]b]: …`), and a backslash before the asterisk (`\*[HTML]: …`) keeps the whole line as text.

A term is marked where it stands as a word of its own: with the start or end of the text, a space, a line ending, punctuation, or one of `$ + < = > ^ | ~` and the backtick on each side. So `HTML` is marked in `(HTML)`, `HTML-5` and `foo_HTML`, and not in `HTML5`, `HTMLé` or `HTML™`. A term can start or end with any character (`C++`, `.NET`, `日本`), terms are case-sensitive, and where two terms start at the same place the longer one wins. Code and image alt text are left alone. A term is looked for in plain text only, so one that holds inline syntax is defined and never marked: after `*[H~2~O]: water` with the sub plugin on, `H~2~O` is a subscript and not an abbreviation.

A few things differ between the engines:

- markdown-it reads a definition line before anything else, so it also takes one that remark and Sätteri have already parsed into something larger: the line above a setext underline (`===`), which they make a heading, a line inside a code span or emphasis that runs across lines, and a line right after a list item without its indentation, which ends the list in markdown-it and stays in the item in remark and Sätteri. Since the definition ends the paragraph there, the lines after it start a new block in markdown-it: a line indented four spaces is code, and a term with a definition list's marker under it is a definition list. Keep such a definition in a paragraph of its own.
- An attribute block or a block id on the line right before a definition line (`{.k}` or `^id`, then `*[HTML]: …`) is read in markdown-it as if a blank line came after it, and is text of the paragraph in remark and Sätteri: put a blank line between them. A definition whose title is only such a block (`*[HTML]: {.k}`) is a definition in markdown-it, and the block's in remark and Sätteri.
- markdown-it takes its list of punctuation characters from its own tables, and remark and Sätteri take theirs from the JavaScript runtime, so a punctuation character added to Unicode recently can end a word in one and not in the other.
- The remark plugin reads definitions from the source, so it needs the file: with `processor.runSync(tree)` on a tree alone it reads each paragraph's text instead, where a title holding formatting is not a definition.
- In remark, list `remarkAbbr` after the ruby, attrs and alerts plugins, and in Sätteri list `satteriAbbr()` after the ruby and alerts plugins, as the presets do. Listed before them, a term is marked inside an attribute block (`{.HTML}` then stays text in remark), an alert whose keyword is a term (`> [!NOTE]` with `*[NOTE]: …`) stays a blockquote, and a ruby loses the abbreviations inside it in remark and is not read at all in Sätteri. In markdown-it the order doesn't matter.

## Usage

% Remark
> ```sh
> npm install @mirrordown/remd-abbr
> ```
%% Unified
> ```ts
> import { unified } from "unified";
> import remarkParse from "remark-parse";
> import remarkRehype from "remark-rehype";
> import rehypeStringify from "rehype-stringify";
> import { remarkAbbr } from "@mirrordown/remd-abbr";
>
> const processor = unified()
>   .use(remarkParse)
>   .use(remarkAbbr)
>   .use(remarkRehype)
>   .use(rehypeStringify);
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { remarkAbbr } from "@mirrordown/remd-abbr";
>
> export default defineConfig({
>   markdown: {
>     remarkPlugins: [remarkAbbr],
>   },
> });
> ```
% Markdown-It
> ```sh
> npm install @mirrordown/mdit-abbr
> ```
%% Standalone
> ```ts
> import MarkdownIt from "markdown-it";
> import { abbr } from "@mirrordown/mdit-abbr";
>
> const md = new MarkdownIt().use(abbr);
> ```
%% VitePress
> ```ts
> // .vitepress/config.ts
> import { defineConfig } from "vitepress";
> import { abbr } from "@mirrordown/mdit-abbr";
>
> export default defineConfig({
>   markdown: {
>     config: (md) => md.use(abbr),
>   },
> });
> ```
% Sätteri
> ```sh
> npm install @mirrordown/sat-abbr
> ```
%% Standalone
> ```ts
> import { markdownToHtml } from "satteri";
> import { satteriAbbr } from "@mirrordown/sat-abbr";
>
> const { html } = markdownToHtml(source, {
>   mdastPlugins: [satteriAbbr()],
> });
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { satteri } from "@astrojs/markdown-satteri";
> import { satteriAbbr } from "@mirrordown/sat-abbr";
>
> export default defineConfig({
>   markdown: {
>     processor: satteri({ mdastPlugins: [satteriAbbr()] }),
>   },
> });
> ```
