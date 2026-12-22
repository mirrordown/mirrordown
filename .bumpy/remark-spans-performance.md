---
"@mirrordown/core": patch
"@mirrordown/remd-del": patch
"@mirrordown/remd-ins": patch
"@mirrordown/remd-kbd": patch
"@mirrordown/remd-mark": patch
"@mirrordown/remd-spoiler": patch
"@mirrordown/remd-attrs": patch
"@mirrordown/remd-lightbox": patch
"@mirrordown/remd-slug": patch
"@mirrordown/remd-ruby": patch
"@mirrordown/remd-prompt": patch
"@mirrordown/remd-abbr": patch
---

Eleven remark plugins no longer walk the document several times to find that it holds nothing for them. The output is the same; with every plugin but diagrams on, Mirrordown's 34 guide pages render in about 470 ms where they took about 720 ms.

Most of what these plugins cost was `unist-util-visit`, which builds and names a function for every node it passes. They now look once, in a plain walk, for the characters their syntax needs, and stop there when a page has none. Times are what each plugin adds to rendering the 34 guide pages when it is the only one on; they vary by about 5 ms from run to run, so a cost below that is given as "under 5".

- **`remd-del`**: 35 ms, now under 5. **`remd-ins`**: 28 ms, now under 5. **`remd-spoiler`**: 39 ms, now under 5. Each reads a page further only when a text or an image's alt holds its doubled marker.
- **`remd-mark`**: 31 ms, now 5. The same, for `==`.
- **`remd-kbd`**: 43 ms, now 8. The same, for a `[[`, one of whose brackets may be a link's.
- **`remd-attrs`**: 28 ms, now under 5. Runs its rules only when a text, a code block's info string or a container item's title holds the opening delimiter.
- **`remd-lightbox`**: 24 ms, now under 5. Looks for links and ids only when an image is marked with `!`.
- **`remd-slug`**: 25 ms, now under 5. Lists the headings in one walk.
- **`remd-ruby`**: 28 ms, now under 5. Collects the document's definitions only when it holds an annotation.
- **`remd-prompt`**: 20 ms, now 5. Walks the tree without `unist-util-visit`.
- **`remd-abbr`**: 16 ms, now under 5. Reads the paragraphs only when a line can be a definition.

A long document full of spans, rendered a second time from an equal string that is not the same object, took quadratic time in the span plugins: 160,000 highlights in one paragraph took 41 s, and now take 1.4 s.
