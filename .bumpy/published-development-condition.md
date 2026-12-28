---
"@mirrordown/core": patch
"@mirrordown/mdit-abbr": patch
"@mirrordown/mdit-attrs": patch
"@mirrordown/mdit-autolink-headings": patch
"@mirrordown/mdit-block-ids": patch
"@mirrordown/mdit-caption": patch
"@mirrordown/mdit-cjk-breaks": patch
"@mirrordown/mdit-cjk-friendly": patch
"@mirrordown/mdit-copy-code": patch
"@mirrordown/mdit-data-tables": patch
"@mirrordown/mdit-definition-list": patch
"@mirrordown/mdit-del": patch
"@mirrordown/mdit-file-tree": patch
"@mirrordown/mdit-gfm": patch
"@mirrordown/mdit-github-alerts": patch
"@mirrordown/mdit-image-size": patch
"@mirrordown/mdit-inline-svg": patch
"@mirrordown/mdit-ins": patch
"@mirrordown/mdit-kbd": patch
"@mirrordown/mdit-lightbox": patch
"@mirrordown/mdit-mark": patch
"@mirrordown/mdit-mermaid-pele": patch
"@mirrordown/mdit-prompt": patch
"@mirrordown/mdit-ruby": patch
"@mirrordown/mdit-sectionize": patch
"@mirrordown/mdit-slug": patch
"@mirrordown/mdit-spoiler": patch
"@mirrordown/mdit-squeeze-paragraphs": patch
"@mirrordown/mdit-steps": patch
"@mirrordown/mdit-sub": patch
"@mirrordown/mdit-sup": patch
"@mirrordown/mdit-tab-icons": patch
"@mirrordown/mdit-tabs": patch
"@mirrordown/mdit-tags": patch
"@mirrordown/mdit-task-lists": patch
"@mirrordown/mdit-unwrap-images": patch
"@mirrordown/preset-markdown-it": patch
"@mirrordown/preset-remark": patch
"@mirrordown/preset-satteri": patch
"@mirrordown/remd-abbr": patch
"@mirrordown/remd-attrs": patch
"@mirrordown/remd-autolink-headings": patch
"@mirrordown/remd-block-ids": patch
"@mirrordown/remd-caption": patch
"@mirrordown/remd-cjk-breaks": patch
"@mirrordown/remd-cjk-friendly": patch
"@mirrordown/remd-copy-code": patch
"@mirrordown/remd-data-tables": patch
"@mirrordown/remd-definition-list": patch
"@mirrordown/remd-del": patch
"@mirrordown/remd-file-tree": patch
"@mirrordown/remd-github-alerts": patch
"@mirrordown/remd-image-size": patch
"@mirrordown/remd-inline-svg": patch
"@mirrordown/remd-ins": patch
"@mirrordown/remd-kbd": patch
"@mirrordown/remd-lightbox": patch
"@mirrordown/remd-mark": patch
"@mirrordown/remd-mermaid-pele": patch
"@mirrordown/remd-prompt": patch
"@mirrordown/remd-ruby": patch
"@mirrordown/remd-sectionize": patch
"@mirrordown/remd-slug": patch
"@mirrordown/remd-spoiler": patch
"@mirrordown/remd-squeeze-paragraphs": patch
"@mirrordown/remd-steps": patch
"@mirrordown/remd-sub": patch
"@mirrordown/remd-sup": patch
"@mirrordown/remd-tab-icons": patch
"@mirrordown/remd-tabs": patch
"@mirrordown/remd-tags": patch
"@mirrordown/remd-task-lists": patch
"@mirrordown/remd-unwrap-images": patch
"@mirrordown/sat-abbr": patch
"@mirrordown/sat-autolink-headings": patch
"@mirrordown/sat-block-ids": patch
"@mirrordown/sat-caption": patch
"@mirrordown/sat-cjk-breaks": patch
"@mirrordown/sat-copy-code": patch
"@mirrordown/sat-data-tables": patch
"@mirrordown/sat-del": patch
"@mirrordown/sat-file-tree": patch
"@mirrordown/sat-github-alerts": patch
"@mirrordown/sat-image-size": patch
"@mirrordown/sat-inline-svg": patch
"@mirrordown/sat-ins": patch
"@mirrordown/sat-kbd": patch
"@mirrordown/sat-lightbox": patch
"@mirrordown/sat-mark": patch
"@mirrordown/sat-mermaid-pele": patch
"@mirrordown/sat-prompt": patch
"@mirrordown/sat-ruby": patch
"@mirrordown/sat-sectionize": patch
"@mirrordown/sat-slug": patch
"@mirrordown/sat-spoiler": patch
"@mirrordown/sat-squeeze-paragraphs": patch
"@mirrordown/sat-steps": patch
"@mirrordown/sat-tab-icons": patch
"@mirrordown/sat-tabs": patch
"@mirrordown/sat-tags": patch
"@mirrordown/sat-task-lists": patch
"@mirrordown/sat-unwrap-images": patch
---

The package loads in a Vite dev server.

- **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

  ```js
  import "@mirrordown/remd-copy-code/client";
  ```

  Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.
