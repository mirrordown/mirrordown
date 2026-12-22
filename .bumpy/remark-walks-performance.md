---
"@mirrordown/core": patch
"@mirrordown/remd-tabs": patch
"@mirrordown/remd-steps": patch
"@mirrordown/remd-copy-code": patch
"@mirrordown/remd-autolink-headings": patch
"@mirrordown/remd-file-tree": patch
"@mirrordown/remd-tab-icons": patch
"@mirrordown/remd-mermaid-pele": patch
"@mirrordown/remd-unwrap-images": patch
"@mirrordown/remd-task-lists": patch
"@mirrordown/remd-squeeze-paragraphs": patch
"@mirrordown/remd-github-alerts": patch
"@mirrordown/remd-image-size": patch
"@mirrordown/remd-ruby": patch
---

The other remark and rehype plugins no longer walk the document with `unist-util-visit`, which builds and names a function for every node it passes. The output is the same; with every plugin but diagrams on, Mirrordown's 34 guide pages render in about 390 ms where they took about 475 ms.

Times are what each plugin takes by itself to go through the 34 guide pages, already parsed.

- **`remd-copy-code`**: 12 ms, now 2 to 3.
- **`remd-mermaid-pele`**: 11.5 ms, now 2.5, about half of it drawing the pages' diagrams.
- **`remd-file-tree`**: 10.7 ms, now 1.4.
- **`remd-autolink-headings`**: 10.5 ms, now 1.1.
- **`remd-squeeze-paragraphs`**: 10.4 ms, now 1.2.
- **`remd-unwrap-images`**: 10.4 ms, now 1.2.
- **`remd-tab-icons`**: 10.3 ms, now 1.2.
- **`remd-github-alerts`**: 6.3 ms, now 1.1.
- **`remd-steps`**: 5.7 ms, now 1.1. Reads a page further only when a line starts as a step does (`@1.`).
- **`remd-task-lists`**: 5.7 ms, now 0.6.
- **`remd-image-size`**: 5.7 ms, now 0.7.
- **`remd-ruby`**: 2.2 ms, now 1.2.
- **`remd-tabs`**: 7.6 ms, now 6.4. Nearly every guide page has tabs, so most of this is the work of building them. It lays out the lines of a paragraph only when one starts as a tab does (`% `, `%+ `), and leaves a page with no such line after one walk (the same pages without their tabs: 4.7 ms, now 0.9).
