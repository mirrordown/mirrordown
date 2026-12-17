---
"@mirrordown/mdit-abbr": minor
"@mirrordown/mdit-attrs": minor
"@mirrordown/mdit-autolink-headings": minor
"@mirrordown/mdit-block-ids": minor
"@mirrordown/mdit-caption": minor
"@mirrordown/mdit-cjk-breaks": minor
"@mirrordown/mdit-cjk-friendly": minor
"@mirrordown/mdit-copy-code": minor
"@mirrordown/mdit-definition-list": minor
"@mirrordown/mdit-del": minor
"@mirrordown/mdit-file-tree": minor
"@mirrordown/mdit-github-alerts": minor
"@mirrordown/mdit-image-size": minor
"@mirrordown/mdit-inline-svg": minor
"@mirrordown/mdit-ins": minor
"@mirrordown/mdit-kbd": minor
"@mirrordown/mdit-lightbox": minor
"@mirrordown/mdit-mark": minor
"@mirrordown/mdit-mermaid-pele": minor
"@mirrordown/mdit-prompt": minor
"@mirrordown/mdit-ruby": minor
"@mirrordown/mdit-sectionize": minor
"@mirrordown/mdit-slug": minor
"@mirrordown/mdit-spoiler": minor
"@mirrordown/mdit-squeeze-paragraphs": minor
"@mirrordown/mdit-steps": minor
"@mirrordown/mdit-sub": minor
"@mirrordown/mdit-sup": minor
"@mirrordown/mdit-tab-icons": minor
"@mirrordown/mdit-tabs": minor
"@mirrordown/mdit-tags": minor
"@mirrordown/mdit-task-lists": minor
"@mirrordown/mdit-unwrap-images": minor
"@mirrordown/preset-markdown-it": minor
"@mirrordown/core": minor
---

markdown-it 15 support.

- Supports markdown-it 15 as well as 14. `npm install markdown-it` installs 15 today, and the plugins only allowed 14: installed beside 15 anyway, the preset and `mdit-sectionize` failed to load.

  ```ts
  import MarkdownIt from "markdown-it";
  import { mirrordown } from "@mirrordown/preset-markdown-it";

  new MarkdownIt().use(mirrordown).render("# Hello");
  ```

  Was, with markdown-it 15: `Package subpath './lib/token.mjs' is not defined by "exports"`. Now: the same HTML as with 14.

- The type declarations work with both versions: with the types markdown-it 15 ships, and with `@types/markdown-it` for 14.
