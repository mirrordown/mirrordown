# @mirrordown/preset-markdown-it

> Part of [Mirrordown](https://github.com/mirrordown/mirrordown) — a suite of markdown syntax extensions for the unified and markdown-it ecosystems.

The whole Mirrordown suite for markdown-it as one plugin. Every feature is on by default and renders the same HTML as [`@mirrordown/preset-remark`](https://github.com/mirrordown/mirrordown/tree/main/packages/preset-remark) and [`@mirrordown/preset-satteri`](https://github.com/mirrordown/mirrordown/tree/main/packages/preset-satteri), apart from the differences listed in the notes below and in each plugin's guide. If you only want some features, install the individual `@mirrordown/mdit-*` packages instead.

## Install

```sh
npm install @mirrordown/preset-markdown-it
```

## Usage

### Standalone

```ts
import MarkdownIt from "markdown-it";
import { mirrordown } from "@mirrordown/preset-markdown-it";

const md = new MarkdownIt().use(mirrordown);
```

### VitePress

```ts
// .vitepress/config.ts
import { defineConfig } from "vitepress";
import { mirrordown } from "@mirrordown/preset-markdown-it";

export default defineConfig({
  markdown: {
    config: (md) => md.use(mirrordown)
  }
});
```

### Styles

Import the stylesheets of every plugin that has one:

```ts
import "@mirrordown/preset-markdown-it/styles";
```

## Options

Every feature is on unless you set it to `false`. Features with options also take an options object, passed to their plugin:

```ts
md.use(mirrordown, {
  lightbox: false,
  githubAlerts: { icons: false },
  slug: { prefix: "user-content-" }
});
```

| Option              | Syntax                                      | Plugin                                |
| ------------------- | ------------------------------------------- | ------------------------------------- |
| `abbr`              | `*[HTML]: HyperText…`                       | `@mirrordown/mdit-abbr`               |
| `attrs`             | `{.class #id}`                              | `@mirrordown/mdit-attrs`              |
| `autolinkHeadings`  | anchor links on headings                    | `@mirrordown/mdit-autolink-headings`  |
| `blockIds`          | `^id` at the end of a block                 | `@mirrordown/mdit-block-ids`          |
| `caption`           | `~: caption` after a block                  | `@mirrordown/mdit-caption`            |
| `cjkBreaks`         | line breaks in Chinese and Japanese text    | `@mirrordown/mdit-cjk-breaks`         |
| `cjkFriendly`       | `**強調。**` beside CJK punctuation         | `@mirrordown/mdit-cjk-friendly`       |
| `copyCode`          | a copy button on code blocks                | `@mirrordown/mdit-copy-code`          |
| `definitionList`    | `Term` / `: Definition`                     | `@mirrordown/mdit-definition-list`    |
| `del`               | `--deleted--`                               | `@mirrordown/mdit-del`                |
| `fileTree`          | ` ```filetree ` file trees                  | `@mirrordown/mdit-file-tree`          |
| `gfm`               | `[^1]` footnotes, bare URLs, `~~struck~~`   | `@mirrordown/mdit-gfm`                |
| `githubAlerts`      | `> [!NOTE]`                                 | `@mirrordown/mdit-github-alerts`      |
| `imageSize`         | `![alt\|100x145](image.png)`                | `@mirrordown/mdit-image-size`         |
| `ins`               | `++inserted++`                              | `@mirrordown/mdit-ins`                |
| `kbd`               | `[[Ctrl]]`                                  | `@mirrordown/mdit-kbd`                |
| `lightbox`          | `!![alt](image.png)`                        | `@mirrordown/mdit-lightbox`           |
| `mark`              | `==highlight==`, emoji colours and labels   | `@mirrordown/mdit-mark`               |
| `mermaidPele`       | ` ```mermaid ` diagrams, rendered with Pele | `@mirrordown/mdit-mermaid-pele`       |
| `prompt`            | ` ```prompt ` AI prompts                    | `@mirrordown/mdit-prompt`             |
| `ruby`              | `{漢字\|かんじ}`                            | `@mirrordown/mdit-ruby`               |
| `sectionize`        | headings wrapped in `<section>`             | `@mirrordown/mdit-sectionize`         |
| `slug`              | heading ids                                 | `@mirrordown/mdit-slug`               |
| `spoiler`           | `\|\|spoiler\|\|`                           | `@mirrordown/mdit-spoiler`            |
| `squeezeParagraphs` | empty paragraphs removed                    | `@mirrordown/mdit-squeeze-paragraphs` |
| `steps`             | `@1. Step`                                  | `@mirrordown/mdit-steps`              |
| `sub`               | `~subscript~`                               | `@mirrordown/mdit-sub`                |
| `sup`               | `^superscript^`                             | `@mirrordown/mdit-sup`                |
| `tabs`              | `% Tab`                                     | `@mirrordown/mdit-tabs`               |
| `tags`              | `#tag`                                      | `@mirrordown/mdit-tags`               |
| `tabIcons`          | icons on tab labels, `[!npm]`               | `@mirrordown/mdit-tab-icons`          |
| `taskLists`         | `- [x] done`, `- [?] question`…             | `@mirrordown/mdit-task-lists`         |
| `unwrapImages`      | images not wrapped in `<p>`                 | `@mirrordown/mdit-unwrap-images`      |

## Notes

- **GFM is included.** Tables are markdown-it's own; the `gfm` option adds GFM's footnotes, bare-URL links and `<del>` strikethrough, and the `taskLists` set its task lists, each rendering what remark-gfm and Sätteri do. `~text~` is subscript, and a run of three or more tildes is text. With `gfm` on, markdown-it's `linkify` is turned off: bare URLs are GFM's. Set `gfm: false` to leave all three out, or pass `{ footnotes: false }` and the like to leave out one. Aligned table columns are written as `style="text-align:left"`, where remark writes `align="left"`.
- **The Footnotes heading is `sr-only`.** As in remark and Sätteri, the notes' heading has the class `sr-only`, which your stylesheet is expected to hide visually.
- **`tabIcons` follows `tabs`.** With `tabs: { containerClass }` set, tab-icons looks for groups of that class, unless you give it a `containerClass` of its own.
- **`inline-svg` is not included.** It reads SVG files from disk; add [`@mirrordown/mdit-inline-svg`](https://github.com/mirrordown/mirrordown/tree/main/packages/mdit-inline-svg) yourself where that fits.
- **Raw HTML is the host's.** The preset doesn't change markdown-it's `html` option. markdown-it escapes raw HTML unless it is created with `html: true`, remark-rehype drops it by default, and Sätteri keeps it, so a document that holds raw HTML renders differently across the presets until the hosts are set alike.
- **Braces at the end of a block are attributes.** With `attrs` on, `{…}` at the end of a paragraph, heading or list item is read as attributes. Escape the opening brace (`{`) to keep one as text, or turn `attrs` off if your content ends blocks with literal braces.

## License

MIT © [Drake Costa](https://saeris.gg)
