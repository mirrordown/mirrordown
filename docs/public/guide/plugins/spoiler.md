---
title: spoiler
description: Discord-style ||spoiler|| syntax — click-to-reveal hidden text and images, with no JavaScript.
---

<style>
  @import url("../../markdown.css");
</style>

## Overview

The `spoiler` plugin hides content behind a click-to-reveal cover using Discord's `||…||` syntax. Wrap inline content in double pipes — `||the butler did it||` — and it renders as an obscured bar; click it (or focus it and press <kbd>Space</kbd>) to reveal the text in place. Wrap an image and it renders blurred with a centered **SPOILER** label, like Discord's image spoilers.

The entire interaction is built from HTML and CSS only — a `<label>` wrapping a visually-hidden checkbox and the content, revealed with the `:checked` sibling selector. **No JavaScript runs**, so it works in environments that disable scripts, such as the VSCode Markdown preview.

```html
<label class="markdown-spoiler">
  <input type="checkbox" class="markdown-spoiler-toggle" aria-label="spoiler" />
  <span class="markdown-spoiler-content">the butler did it</span>
</label>
```

The checkbox is the only interactive control, so it stays keyboard-operable and is announced by screen readers as a spoiler control. The stylesheet hides text by making it transparent on the bar, and hides elements inside the spoiler (emphasis, links, code) with `visibility: hidden`: plain text stays in the page, so it is hidden from sight and not necessarily from a screen reader.

## Syntax

Wrap any inline content in `||…||`. Click a bar below to reveal it; click again to hide it.

% Demo
> The killer was ||the butler|| all along, hidden in ||the conservatory||.
>
% Code
> ````markdown
> The killer was ||the butler|| all along, hidden in ||the conservatory||.
> ````

In renderers without the plugin, `||…||` renders as plain text.

A backslash keeps a delimiter literal (`\||not hidden||`), and so does writing a pipe as a character reference (`&#124;`). A table cell is the exception: a pipe there has to be written `\|`, so a spoiler in a cell is written `\|\|hidden\|\|`.

Where GFM makes a bare URL a link, a `||` at the URL's end closes a spoiler opened before the URL, and the link ends before it (`||see www.example.com||`); a `||` that closes nothing stays part of the URL, and no spoiler opens inside one (`https://example.com/a||b||c` is one link). To keep `||` at the end of a URL in a spoiler, write the URL in angle brackets: `||see <https://example.com/a||>||`.

Spans have to nest. When a spoiler crosses another span or crosses emphasis (`||a *b|| c*`), each engine resolves it its own way, and in remark and Sätteri the result depends on the order the plugins are listed in. Spoilers nest up to 50 deep; the pipes of deeper ones stay text.

An image's alt text is its description as plain text, so a spoiler's pipes are dropped there in every engine (`![||a||](x.png)` has the alt text `a`), and escaped ones stay, but for those of a table cell.

A spoiler takes no attributes: with the [`attrs`](/guide/plugins/attrs) plugin or Sätteri's `attributes` feature on, an attribute block written right after one (`||text||{.name}`) is read and dropped in every engine.

A few things differ between the engines:

- The remark plugin reads escapes from the source, so it needs the file: `processor.runSync(tree)` on a tree alone treats `\||` as `||`.
- In a table cell, two backslashes before a pipe (`\\|`) are a backslash and an escaped pipe to markdown-it, and an escaped backslash and a cell separator to remark and Sätteri, so a row holding them splits into cells differently before any plugin runs.

### Rich inline content

A spoiler can wrap any inline markup — emphasis, code, links — and it stays obscured until revealed. One exception today: with the [`ruby`](/guide/plugins/ruby) plugin on, braces around text that holds a spoiler are read as a ruby, whose first `|` is its separator, so `{note: ||secret||}` renders `note:` with `|secret||` printed above it. A long spoiler wraps across lines with each line getting its own bar, just like Discord.

% Demo
> The recipe needs ||**two** cups of `flour` and a [secret ingredient](https://example.com) that nobody expects, wrapped across as many lines as it takes||.
>
% Code
> ````markdown
> The recipe needs ||**two** cups of `flour` and a
> [secret ingredient](https://example.com) that nobody expects||.
> ````

### Image spoilers

Wrap an image to hide it behind a blur and a **SPOILER** label — Discord's treatment for spoilered image embeds. Clicking reveals the sharp image.

% Demo
> Careful, dinner photo incoming: ||![A young sapling](./assets/sapling.jpg "Sapling")||
>
% Code
> ````markdown
> Careful, dinner photo incoming: ||![A young sapling](./assets/sapling.jpg "Sapling")||
> ````

### Spoilered, zoomable images

Combine with the [`lightbox`](/guide/plugins/lightbox) plugin (`||!![…]()||`) for a spoilered image that is also click-to-zoom once revealed. The zoom button sits inside the spoiler and can take keyboard focus of its own, so today <kbd>Tab</kbd> then <kbd>Enter</kbd> opens the image without revealing it first.

% Demo
> The reveal: ||!![Mount Fuji at dawn](./assets/fuji.jpg "Mount Fuji")||
>
% Code
> ````markdown
> The reveal: ||!![Mount Fuji at dawn](./assets/fuji.jpg "Mount Fuji")||
> ````

### Inside links

A spoiler works inside a link — the whole revealed content remains the link target. The markup puts the spoiler's `<label>` and checkbox inside the `<a>`.

% Demo
> Read [the ||shocking twist||](https://example.com) at your own risk.
>
% Code
> ````markdown
> Read [the ||shocking twist||](https://example.com) at your own risk.
> ````

## Accessibility

The spoiler is a real checkbox with `aria-label="spoiler"`, so assistive technology announces it as a control the user can operate. Keyboard users <kbd>Tab</kbd> to the spoiler and press <kbd>Space</kbd> to reveal it; a focus ring marks the current spoiler. Revealing is reversible (unlike Discord, which locks open) — a superset of the expected behavior.

## Customization

The stylesheet keeps its rules in `@layer markdown-spoiler`, so any unlayered CSS you write overrides them without `!important`. The common knobs are exposed as custom properties — set them on `:root` or any ancestor:

| Property                            | Default                                     | Description                             |
| ----------------------------------- | ------------------------------------------- | --------------------------------------- |
| `--markdown-spoiler-bar`            | `#202225`                                   | Obscured bar color (text spoilers).     |
| `--markdown-spoiler-bar-hover`      | `--markdown-spoiler-bar` mixed 15% white    | Bar color under the pointer.            |
| `--markdown-spoiler-radius`         | `0.25rem`                                   | Bar corner radius.                      |
| `--markdown-spoiler-duration`       | `0.15s`                                     | Reveal transition duration.             |
| `--markdown-spoiler-revealed`       | `color-mix(in srgb, currentColor 8%, …)`    | Background behind revealed text.        |
| `--markdown-spoiler-media-blur`     | `2.5rem`                                     | Blur radius for image spoilers.         |
| `--markdown-spoiler-label`          | `"SPOILER"`                                 | Text of the image-spoiler pill.         |

```css
:root {
  --markdown-spoiler-bar: #111;
  --markdown-spoiler-radius: 0.5rem;
  --markdown-spoiler-label: "HIDDEN";
}
```

## Browser support

Text spoilers work everywhere (checkbox + sibling selector). Image spoilers use [`:has()`](https://developer.mozilla.org/docs/Web/CSS/:has) to detect media and [`box-decoration-break`](https://developer.mozilla.org/docs/Web/CSS/box-decoration-break) for per-line bars (Chromium 105+, Safari, Firefox 122+); where unsupported, an image spoiler still hides its content, just without the per-line polish.

## Usage

% Remark
> Install `@mirrordown/remd-spoiler`. You must also pass `spoilerHastHandlers` to `remarkRehype` (without them a spoiler renders as a bar that cannot be revealed) and import the stylesheet:
>
> ```sh
> npm install @mirrordown/remd-spoiler
> ```
%% Unified
> ```ts
> import { unified } from "unified";
> import remarkParse from "remark-parse";
> import remarkRehype from "remark-rehype";
> import rehypeStringify from "rehype-stringify";
> import { remarkSpoiler, spoilerHastHandlers } from "@mirrordown/remd-spoiler";
> import "@mirrordown/remd-spoiler/spoiler.css";
>
> const processor = unified()
>   .use(remarkParse)
>   .use(remarkSpoiler)
>   .use(remarkRehype, { handlers: spoilerHastHandlers })
>   .use(rehypeStringify);
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { remarkSpoiler, spoilerHastHandlers } from "@mirrordown/remd-spoiler";
> import "@mirrordown/remd-spoiler/spoiler.css";
>
> export default defineConfig({
>   markdown: {
>     remarkPlugins: [remarkSpoiler],
>     remarkRehype: { handlers: spoilerHastHandlers },
>   },
> });
> ```
% Markdown-It
> ```sh
> npm install @mirrordown/mdit-spoiler
> ```
%% Standalone
> ```ts
> import MarkdownIt from "markdown-it";
> import { spoiler } from "@mirrordown/mdit-spoiler";
> import "@mirrordown/mdit-spoiler/styles";
>
> const md = new MarkdownIt().use(spoiler);
> ```
%% VitePress
> ```ts
> // .vitepress/config.ts
> import { defineConfig } from "vitepress";
> import { spoiler } from "@mirrordown/mdit-spoiler";
> import "@mirrordown/mdit-spoiler/styles";
>
> export default defineConfig({
>   markdown: {
>     config: (md) => md.use(spoiler),
>   },
> });
> ```
% Sätteri
> ```sh
> npm install @mirrordown/sat-spoiler
> ```
%% Standalone
> ```ts
> import { markdownToHtml } from "satteri";
> import { satteriSpoiler } from "@mirrordown/sat-spoiler";
> import "@mirrordown/sat-spoiler/spoiler.css";
>
> const { html } = markdownToHtml(source, {
>   mdastPlugins: [satteriSpoiler()],
> });
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { satteri } from "@astrojs/markdown-satteri";
> import { satteriSpoiler } from "@mirrordown/sat-spoiler";
>
> export default defineConfig({
>   markdown: {
>     processor: satteri({ mdastPlugins: [satteriSpoiler()] }),
>   },
> });
>
> // In your layout:
> import "@mirrordown/sat-spoiler/spoiler.css";
> ```
