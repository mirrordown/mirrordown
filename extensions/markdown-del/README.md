# Markdown Delete &lt;del&gt;

Adds HTML Delete &lt;del&gt; support to VSCode's markdown preview.

## Overview

The `del` plugin renders `--text--` as an HTML `<del>` element, representing deleted or struck-through text.

```html
<del>text</del>
```

## Syntax

Wrap text in double dashes to mark it as deleted:

````markdown
--This text has been deleted.--

You can use it inline: the price was --$50-- $35.
````

[!NOTE]
Smart punctuation rewrites `--` as an en dash before this plugin sees it, and Astro turns it on by default (`smartypants` for remark, `smartPunctuation` for Sätteri). Turn it off, or use a Mirrordown preset, which does. With it off, two `--` used as dashes on one line pair up: `2020--2021 and 2022--2023` strikes out `2021 and 2022`. Escape one of them (`2020\--2021`).

A delimiter needs text right against it, as emphasis does: an opening `--` can't be followed by a space and a closing one can't follow a space, so `a -- b -- c` stays as written. Of a run of three, one dash stays outside (`---a---` is a deletion between two dashes). A deletion can run over a line break, not over a blank line. Where GFM makes a bare URL a link, a `--` at the URL's end closes a deletion opened before the URL, and the link ends before it (`--see www.example.com--`); a `--` that closes nothing stays part of the URL, and no deletion opens inside one (`https://example.com/a--b--c` is one link). An email address may hold a `-`, so a `--` right before one opens a deletion only when the deletion closes (`--me@example.com--`). To keep `--` at the end of a URL in a deletion, write the URL in angle brackets: `--see <https://example.com/a-->--`.

A backslash keeps a delimiter literal (`\--not deleted--`), and so does writing a dash as a character reference (`&#45;`). Deletions nest up to 100 deep; the markers of deeper ones stay text. An attribute block written right after a deletion (`--text--{.name}`) goes on the `<del>`, with the [`attrs`](/guide/plugins/attrs) plugin or Sätteri's `attributes` feature on. An image's alt text is its description as plain text, so the dashes are dropped there in every engine (`![--a--](x.png)` has the alt text `a`), and an escaped one stays. A few things differ between the engines:

- Spans have to nest. When a span crosses another one or crosses emphasis (`--a *b-- c*`, `--a ++b-- c++`), each engine resolves it its own way, and in remark and Sätteri the result depends on the order the plugins are listed in.
- The remark plugin reads escapes from the source, so it needs the file: `processor.runSync(tree)` on a tree alone treats `\--` as `--`.

## About

Part of **[Markdown Preview Extended Syntax](https://marketplace.visualstudio.com/items?itemName=saeris.markdown-preview-extended-syntax)** — a pack of Markdown preview syntax extensions you can install all at once.

Powered by [`@mirrordown/mdit-del`](https://www.npmjs.com/package/@mirrordown/mdit-del) · Source on [GitHub](https://github.com/mirrordown/mirrordown).
