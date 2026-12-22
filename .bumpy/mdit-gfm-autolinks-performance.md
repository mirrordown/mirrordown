---
"@mirrordown/core": patch
"@mirrordown/mdit-gfm": patch
"@mirrordown/remd-mark": patch
"@mirrordown/sat-mark": patch
"@mirrordown/remd-ins": patch
"@mirrordown/sat-ins": patch
"@mirrordown/remd-del": patch
"@mirrordown/sat-del": patch
"@mirrordown/remd-spoiler": patch
"@mirrordown/sat-spoiler": patch
"@mirrordown/remd-kbd": patch
"@mirrordown/sat-kbd": patch
---

GFM's bare URLs in markdown-it now cost about what markdown-it's own `linkify` does. The rule read every word of every text for an address, a `www.` or a scheme, and the pass after it tested every character for a URL's start; text that holds none is now found with one search and skipped. The output is the same. The span plugins of remark and Sätteri share the second of these readers, and skip such text too.

- **`mdit-gfm`: bare URLs add about 2.5 ms to rendering Mirrordown's 34 guide pages, where they added 14.** markdown-it alone renders them in 18 ms, with `linkify` in 20.5, and with `gfm`'s bare URLs in 32 before and 20.5 now.
