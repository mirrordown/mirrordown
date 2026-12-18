---
title: gfm
description: Gives markdown-it GitHub Flavored Markdown's footnotes, bare-URL links and <del> strikethrough, rendering what remark-gfm and Sätteri render.
---

<style>
  @import url("../../markdown.css");
</style>

## Overview

GitHub Flavored Markdown (GFM) adds footnotes, bare-URL links, strikethrough, tables and task lists to CommonMark. remark has them through `remark-gfm` and Sätteri through its `gfm` feature. markdown-it has tables and strikethrough of its own, writes strikethrough as `<s>`, and has no footnotes or bare-URL links. The `gfm` plugin gives markdown-it the rest, with the HTML remark-gfm and Sätteri write, byte for byte. Task lists come from the [`task-lists`](/guide/plugins/task-lists) plugin.

```html
<p>Text<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup> at <a href="http://www.example.com">www.example.com</a>, <del>not</del> now.</p>
<section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label">Footnotes</h2>
<ol>
<li id="user-content-fn-1">
<p>A note. <a href="#user-content-fnref-1" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p>
</li>
</ol>
</section>
```

There is only a markdown-it package. In remark and Sätteri, turn on the GFM they have.

## Syntax

### Footnotes

A reference is `[^label]` in the text. A definition is `[^label]:` at the start of a line, followed by the note; lines indented four spaces after it continue the note, and can hold any block. A label is text without spaces, and its case does not matter.

% Demo
> Footnotes keep an aside out of the sentence.[^aside] A note can hold more than one paragraph.[^long]
>
> [^aside]: Like this one.
>
> [^long]: A first paragraph.
>
>     And a second, indented four spaces.
% Code
> ````markdown
> Footnotes keep an aside out of the sentence.[^aside] A note can hold more than one paragraph.[^long]
>
> [^aside]: Like this one.
>
> [^long]: A first paragraph.
>
>     And a second, indented four spaces.
> ````

The notes are written at the end of the page, numbered in the order they are first referenced, under a heading that names them. A note with no reference is left out, and a reference with no note is text. A note referenced more than once gets a back-link for each reference.

The heading has the class `sr-only`: it is there for screen readers, and your stylesheet hides it visually. The plugin adds no stylesheet, so if your site has no `sr-only` rule, add one:

```css
.sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
```

### Bare URLs

A URL that starts with `www.`, `http://` or `https://`, and an email address, become links without `<…>` around them. A `www.` address links with `http://`, an email address with `mailto:`.

% Demo
> Visit www.example.com, read https://example.com/docs, or write to contact@example.com.
% Code
> ````markdown
> Visit www.example.com, read https://example.com/docs, or write to contact@example.com.
> ````

GFM decides where a URL ends: punctuation at its end (`.`, `,`, `:`, `;`, `!`, `?`, quotes, `*`, `_`, `~`) is not part of it, a `)` is only if it closes a `(` in the URL, and `<` ends it. A URL is not linked after a letter or a digit, inside a link, or in code.

### Strikethrough

Two tildes on each side strike text through, as `<del>`.

% Demo
> ~~Struck through~~ and kept.
% Code
> ````markdown
> ~~Struck through~~ and kept.
> ````

A single tilde is left to the [`sub`](/guide/plugins/sub) plugin, so `H~2~O` is a subscript, and a run of three or more tildes is text.

### Where the engines differ

remark-gfm and Sätteri do not always agree with each other. Where they differ, markdown-it follows one of them:

- **A footnote reference inside a link's text.** `[a[^1]](/x)` is no link in markdown-it and Sätteri; remark makes a link that holds the reference's link, which a browser cannot nest.
- **A label with a space.** `[^x y]: note` is a link reference definition, as CommonMark reads it, and `[^x y]` a link to it, in markdown-it and remark; Sätteri leaves both as text.
- **A single tilde.** `~a~` is text in markdown-it, and in remark with the presets' `singleTilde: false`; Sätteri's `gfm` feature strikes it through unless its `subscript` feature is on, which reads it as a subscript.

Where both of them do the same thing that markdown-it does not:

- **A bare URL inside a raw `<a>`.** With raw HTML on, remark and Sätteri link it, putting a link inside the link; markdown-it leaves it as text.
- **A footnote's definition directly inside another.** A line indented four columns after it belongs to the outer note in markdown-it, which reads GFM's rule, and to the inner note in remark and Sätteri.
- **A span inside a bare URL.** In remark and Sätteri, the `==`, `++`, `--` and `||` spans form inside a bare URL's text (`www.a.com/==x==` shows a highlight in the link); in markdown-it the URL is one piece of text.

## Configuration

Each part is on by default. Turn one off to keep markdown-it's own reading of its syntax:

```ts
md.use(gfm, { autolinks: true, footnotes: true, strikethrough: false });
```

| Option | Default | Effect |
| --- | --- | --- |
| `autolinks` | `true` | Bare URLs and email addresses become links |
| `footnotes` | `true` | `[^label]` references and `[^label]:` definitions |
| `strikethrough` | `true` | `~~text~~` is `<del>`, and three or more tildes are text |

With `autolinks` on, the plugin turns markdown-it's `linkify` off: linkify links what GFM does not (`ftp://`, and addresses GFM ends elsewhere), and would link a GFM URL a second time.

## Usage

% Remark
> Install `remark-gfm` and turn single-tilde strikethrough off, so `~text~` stays for the `sub` plugin. The Mirrordown remark preset does this for you.
>
> ```sh
> npm install remark-gfm
> ```
%% Unified
> ```ts
> import { unified } from "unified";
> import remarkParse from "remark-parse";
> import remarkGfm from "remark-gfm";
> import remarkRehype from "remark-rehype";
> import rehypeStringify from "rehype-stringify";
>
> const processor = unified()
>   .use(remarkParse)
>   .use(remarkGfm, { singleTilde: false })
>   .use(remarkRehype)
>   .use(rehypeStringify);
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import remarkGfm from "remark-gfm";
>
> export default defineConfig({
>   markdown: {
>     gfm: false,
>     remarkPlugins: [[remarkGfm, { singleTilde: false }]],
>   },
> });
> ```
% Markdown-It
> ```sh
> npm install @mirrordown/mdit-gfm
> ```
>
> Add it after `@mirrordown/mdit-caption` and before `@mirrordown/mdit-sectionize`, `@mirrordown/mdit-slug` and `@mirrordown/mdit-autolink-headings` if you use them: the notes are written at the end of the core rules, so a caption in a note comes before its back-link, and the Footnotes heading is there for those plugins to read, as it is in remark and Sätteri. The Mirrordown markdown-it preset adds it in that place.
%% Standalone
> ```ts
> import MarkdownIt from "markdown-it";
> import { gfm } from "@mirrordown/mdit-gfm";
>
> const md = new MarkdownIt().use(gfm);
> ```
%% VitePress
> ```ts
> // .vitepress/config.ts
> import { defineConfig } from "vitepress";
> import { gfm } from "@mirrordown/mdit-gfm";
>
> export default defineConfig({
>   markdown: {
>     config: (md) => md.use(gfm),
>   },
> });
> ```
% Sätteri
> GFM is Sätteri's `gfm` feature. It reads a single tilde as strikethrough; turn on the `subscript` feature too to read `~text~` as a subscript. The Mirrordown Sätteri preset turns on both.
%% Standalone
> ```ts
> import { markdownToHtml } from "satteri";
>
> const { html } = markdownToHtml(source, {
>   features: { gfm: true, subscript: true },
> });
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { satteri } from "@astrojs/markdown-satteri";
>
> export default defineConfig({
>   markdown: {
>     processor: satteri({ features: { gfm: true, subscript: true } }),
>   },
> });
> ```
