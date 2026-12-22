---
title: ins
description: Adds insertion syntax using ++double plus signs++.
---

<style>
  @import url("../../markdown.css");
</style>

## Overview

The `ins` plugin renders `++text++` as an HTML `<ins>` element, representing inserted or added text.

```html
<ins>text</ins>
```

## Syntax

Wrap text in double plus signs to mark it as inserted:

% Demo
> ++This text has been inserted.++
>
> You can use it inline: the price is now ++$35++ (was $50).
% Code
> ````markdown
> ++This text has been inserted.++
>
> You can use it inline: the price is now ++$35++ (was $50).
> ````

A delimiter needs text right against it, as emphasis does: an opening `++` can't be followed by a space and a closing one can't follow a space, so `a ++ b ++ c` stays as written. Of a run of three, one plus stays outside (`+++a+++` is an insertion between two plus signs). An insertion can run over a line break, not over a blank line. Where GFM makes a bare URL a link, a `++` at the URL's end closes an insertion opened before the URL, and the link ends before it (`++see www.example.com++`); a `++` that closes nothing stays part of the URL, and no insertion opens inside one (`https://example.com/a++b++c` is one link). An email address may hold a `+`, so a `++` right before one opens an insertion only when the insertion closes (`++me@example.com++`). To keep `++` at the end of a URL in an insertion, write the URL in angle brackets: `++see <https://example.com/c++>++`.

A backslash keeps a delimiter literal (`\++not inserted++`), and so does writing a plus as a character reference (`&#43;`). Insertions nest up to 100 deep; the markers of deeper ones stay text. An attribute block written right after an insertion (`++text++{.name}`) goes on the `<ins>`, with the [`attrs`](/guide/plugins/attrs) plugin or Sätteri's `attributes` feature on. An image's alt text is its description as plain text, so the plus signs are dropped there in every engine (`![++a++](x.png)` has the alt text `a`), and an escaped one stays. A few things differ between the engines:

- Spans have to nest. When a span crosses another one or crosses emphasis (`++a *b++ c*`, `++a --b++ c--`), each engine resolves it its own way, and in remark and Sätteri the result depends on the order the plugins are listed in.
- The remark plugin reads escapes from the source, so it needs the file: `processor.runSync(tree)` on a tree alone treats `\++` as `++`.

## Usage

% Remark
> ```sh
> npm install @mirrordown/remd-ins
> ```
%% Unified
> ```ts
> import { unified } from "unified";
> import remarkParse from "remark-parse";
> import remarkRehype from "remark-rehype";
> import rehypeStringify from "rehype-stringify";
> import { remarkIns } from "@mirrordown/remd-ins";
>
> const processor = unified()
>   .use(remarkParse)
>   .use(remarkIns)
>   .use(remarkRehype)
>   .use(rehypeStringify);
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { remarkIns } from "@mirrordown/remd-ins";
>
> export default defineConfig({
>   markdown: {
>     remarkPlugins: [remarkIns],
>   },
> });
> ```
% Markdown-It
> ```sh
> npm install @mirrordown/mdit-ins
> ```
%% Standalone
> ```ts
> import MarkdownIt from "markdown-it";
> import { ins } from "@mirrordown/mdit-ins";
>
> const md = new MarkdownIt().use(ins);
> ```
%% VitePress
> ```ts
> // .vitepress/config.ts
> import { defineConfig } from "vitepress";
> import { ins } from "@mirrordown/mdit-ins";
>
> export default defineConfig({
>   markdown: {
>     config: (md) => md.use(ins),
>   },
> });
> ```
% Sätteri
> ```sh
> npm install @mirrordown/sat-ins
> ```
%% Standalone
> ```ts
> import { markdownToHtml } from "satteri";
> import { satteriIns } from "@mirrordown/sat-ins";
>
> const { html } = markdownToHtml(source, {
>   mdastPlugins: [satteriIns()],
> });
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { satteri } from "@astrojs/markdown-satteri";
> import { satteriIns } from "@mirrordown/sat-ins";
>
> export default defineConfig({
>   markdown: {
>     processor: satteri({ mdastPlugins: [satteriIns()] }),
>   },
> });
> ```
