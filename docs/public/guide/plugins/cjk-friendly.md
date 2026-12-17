---
title: cjk-friendly
description: Lets emphasis, strikethrough and every Mirrordown delimiter open and close beside Chinese, Japanese and Korean punctuation.
---

<style>
  @import url("../../markdown.css");
</style>

## Overview

CommonMark decides whether `**` opens or closes from the characters on either side of it, and it expects a space where a sentence puts one. Chinese and Japanese put no space between words, and their punctuation is full-width, so in CommonMark this stays as written:

```markdown
**テスト。**テスト
```

```html
<p>**テスト。**テスト</p>
```

The closing `**` follows punctuation (`。`) and comes before a letter (`テ`), which in English is the start of a word, not the end of one. The `cjk-friendly` plugin applies the [CommonMark CJK-friendly Amendments](https://github.com/tats-u/markdown-cjk-friendly/blob/main/specification.md), the specification written for [CommonMark issue #650](https://github.com/commonmark/commonmark-spec/issues/650) that Comrak, pulldown-cmark, goldmark, Markdig and GitLab follow too:

% Demo
> **テスト。**テスト
% Code
> ````markdown
> **テスト。**テスト
> ````

```html
<p><strong>テスト。</strong>テスト</p>
```

It has no syntax and no options: it changes when a delimiter run opens and closes, and only where a CJK character is beside it.

## The rule

A run of delimiters (`*`, `_`, `~~`, and Mirrordown's own) opens when it is left-flanking and closes when it is right-flanking. CommonMark says a run is left-flanking unless whitespace follows it, or punctuation follows it while a letter precedes it; right-flanking is the mirror image. The amendment adds one thing: when the punctuation on one side is CJK punctuation, or the character on either side is a CJK character, the run flanks both ways.

A CJK character is one that East Asian Width calls wide, fullwidth or halfwidth and that is not an emoji, or any Hangul: ideographs, kana, Hangul, CJK punctuation such as `。`, `「` and `（`, and fullwidth forms. Whitespace comes first, so the ideographic space U+3000 is whitespace beside a run, as in CommonMark.

% Demo
> **テスト。**テスト
>
> これは**「重要」**です
>
> **이름(Name)**은 필수입니다
>
> 他说**“你好”**然后走了
% Code
> ````markdown
> **テスト。**テスト
>
> これは**「重要」**です
>
> **이름(Name)**은 필수입니다
>
> 他说**“你好”**然后走了
> ````

In the last two, the punctuation beside the run is not CJK (`)` and `“`), but the character on its other side is.

What stays as it was:

- **Underscores inside a word.** `これは__重要__です` stays text: a `_` run that is both left- and right-flanking opens only after punctuation and closes only before it, CJK or not, which keeps `snake_case_names` intact.
- **Emoji.** They are wide, but they are not CJK characters: a run beside one flanks as in CommonMark.
- **Text with no CJK character beside a delimiter.** It renders exactly as before, with one exception the specification makes on purpose: a variation selector (U+FE00 to U+FE0E) belongs to the character before it, so punctuation followed by one is read as punctuation, where CommonMark read the selector as a letter. `**a.︀**a` (a full stop, U+FE00) is bold in CommonMark and stays as written with this plugin, as `**a.**a` does in both. In remark there is a second: micromark's own emphasis and strikethrough read a character outside the Basic Multilingual Plane as two code units, which they take for a letter, and with this plugin remark reads it whole, as CommonMark defines it and as markdown-it, Sätteri and `remark-cjk-friendly` do. So an emoji or a mathematical symbol (Unicode P or S) beside a `*`, `_` or `~~` run is punctuation: `a**a𝜵**a` was bold in remark alone and stays as written with this plugin, and `🎉**"a"**` is bold.

The specification reads variation selectors throughout: `。︀` is still CJK punctuation, an ideograph with an ideographic variation selector (`葛󠄀`) is still an ideograph, and the quotation marks `“ ” ‘ ’` followed by U+FE01, which asks for their full-width form, count as CJK punctuation.

## Other delimiters

Every delimiter that flanks like emphasis takes the same rule: GFM strikethrough (`~~`), and Mirrordown's [`mark`](/guide/plugins/mark) (`==`), [`ins`](/guide/plugins/ins) (`++`), [`del`](/guide/plugins/del) (`--`), [`spoiler`](/guide/plugins/spoiler) (`||`), [`sub`](/guide/plugins/sub) (`~`) and [`sup`](/guide/plugins/sup) (`^`).

% Demo
> ~~削除。~~テスト
>
> ==強調。==テスト
>
> これは==「重要」==です
>
> これは~「下付き」~と^「上付き」^です
% Code
> ````markdown
> ~~削除。~~テスト
>
> ==強調。==テスト
>
> これは==「重要」==です
>
> これは~「下付き」~と^「上付き」^です
> ````

markdown-it writes strikethrough as `<s>`, as it always does. Without the rule, Mirrordown's delimiters flank as CommonMark says, in every engine.

## Engines

In markdown-it and remark the rule is one function in `@mirrordown/core`, which both plugins call. Sätteri has it in its parser:

- **markdown-it.** The plugin overrides `scanDelims` on the instance it is used on, the method emphasis, strikethrough and every Mirrordown delimiter plugin ask, and changes its answer only where the amendment changes CommonMark's. It keeps what other overrides decide, such as `mdit-sub`'s rule that `*` flanks a `~`, whichever is added first.
- **remark.** The plugin replaces micromark's emphasis tokenizer and, when `remark-gfm` is in the processor, runs GFM's strikethrough tokenizer and classifies its runs by the rule. It also tells the Mirrordown plugins of the same processor to use the rule. None of this depends on order: list it before or after `remark-gfm` and the Mirrordown plugins.
- **Sätteri.** The rule is Sätteri's own `cjkFriendlyEmphasis` feature, from Sätteri 0.12, for `*`, `_`, `~~`, `~` and `^`. The Mirrordown Sätteri plugins (`==`, `++`, `--`, `||`) read the same feature, so they follow it with Sätteri's own emphasis; without it they keep CommonMark's rule.

Each engine keeps its own idea of whitespace and punctuation, and the amendment only adds its CJK clauses to it, but for the one thing above: remark reads a character outside the Basic Multilingual Plane beside a run whole, as markdown-it and Sätteri do. So the other differences the engines have without the plugin stay:

- remark and Sätteri build `==`, `++`, `--` and `||` after their parser has paired emphasis and `~`, so a span of ours that crosses one of those resolves differently from markdown-it, which pairs them all together.
- A variation selector right after a NUL (`a\0︀**"b"**`) belongs to U+FFFD in markdown-it and Sätteri, which have replaced the NUL in their text, and to nothing in remark, where micromark keeps the NUL apart; the two reference packages differ the same way.
- Sätteri's subscript closes after any character but whitespace (`a~a.~a` is a subscript there), and with subscript on, so does its `~~`. Where the rule lets a `~` open beside CJK text, Sätteri can then pair it with a `~` the other engines would not close: `字~.“~󠄀𠮷~` (an ideographic variation selector before `𠮷`) gives `字<sub>.“</sub>󠄀𠮷~` there and `字~.“<sub>󠄀𠮷</sub>` in the other two.
- Sätteri's GFM strikes a single tilde (`~text~`) and has no switch for it, where markdown-it has no such strikethrough and the remark preset turns `remark-gfm`'s off. With subscript on, as in the presets, `~text~` is a subscript in all three.

## Usage

% Remark
> ```sh
> npm install @mirrordown/remd-cjk-friendly
> ```
%% Unified
> ```ts
> import { unified } from "unified";
> import remarkParse from "remark-parse";
> import remarkGfm from "remark-gfm";
> import remarkRehype from "remark-rehype";
> import rehypeStringify from "rehype-stringify";
> import { remarkCjkFriendly } from "@mirrordown/remd-cjk-friendly";
>
> const processor = unified()
>   .use(remarkParse)
>   // Before or after remark-gfm and the Mirrordown plugins: the order doesn't matter.
>   .use(remarkCjkFriendly)
>   .use(remarkGfm)
>   .use(remarkRehype)
>   .use(rehypeStringify);
> ```
%% Astro
> ```ts
> // astro.config.ts
> import { defineConfig } from "astro/config";
> import { remarkCjkFriendly } from "@mirrordown/remd-cjk-friendly";
>
> export default defineConfig({
>   markdown: {
>     remarkPlugins: [remarkCjkFriendly],
>   },
> });
> ```
% Markdown-It
> ```sh
> npm install @mirrordown/mdit-cjk-friendly
> ```
%% Standalone
> ```ts
> import MarkdownIt from "markdown-it";
> import { cjkFriendly } from "@mirrordown/mdit-cjk-friendly";
>
> // Before or after the other plugins: the order doesn't matter.
> const md = new MarkdownIt().use(cjkFriendly);
> ```
%% VitePress
> ```ts
> // .vitepress/config.ts
> import { defineConfig } from "vitepress";
> import { cjkFriendly } from "@mirrordown/mdit-cjk-friendly";
>
> export default defineConfig({
>   markdown: {
>     config: (md) => md.use(cjkFriendly),
>   },
> });
> ```
% Sätteri
> Sätteri applies the rule itself, from Sätteri 0.12: turn on its `cjkFriendlyEmphasis` feature. There is no Mirrordown package for it, and the Mirrordown Sätteri plugins for `==`, `++`, `--` and `||` follow the feature. The Sätteri preset turns it on; `mirrordown({ cjkFriendly: false })` turns it off.
%% Standalone
> ```ts
> import { markdownToHtml } from "satteri";
>
> const { html } = markdownToHtml(source, {
>   features: { cjkFriendlyEmphasis: true },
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
>     processor: satteri({ features: { cjkFriendlyEmphasis: true } }),
>   },
> });
> ```
