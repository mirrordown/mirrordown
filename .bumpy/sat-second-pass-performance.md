---
"@mirrordown/core": patch
"@mirrordown/preset-satteri": patch
"@mirrordown/sat-abbr": patch
"@mirrordown/sat-caption": patch
"@mirrordown/sat-cjk-breaks": patch
"@mirrordown/sat-del": patch
"@mirrordown/sat-github-alerts": patch
"@mirrordown/sat-ins": patch
"@mirrordown/sat-kbd": patch
"@mirrordown/sat-lightbox": patch
"@mirrordown/sat-mark": patch
"@mirrordown/sat-ruby": patch
"@mirrordown/sat-spoiler": patch
"@mirrordown/sat-steps": patch
"@mirrordown/sat-tabs": patch
---

A second pass over the Sätteri plugins. With every plugin on (diagrams aside), rendering Mirrordown's 34 guide pages took 172 ms and now takes 146. The output is the same. Times below are what each plugin adds to rendering those pages when it is the only one on. Most of these plugins now give Sätteri no plugin at all for a document without their syntax: the factory returns `null`, so the exported factory types say `| null`. Code that calls a factory itself, to read the plugin's name for example, has to allow for that.

- **`sat-ruby`**: 7.1 ms, now 2.2. Link and footnote labels are listed only when there is a ruby to parse. The exported `RubyPlugin` type no longer has a `before`. A paragraph with a `{` and no ruby is left as it is in a document without a ruby, so it keeps its source positions for the plugins after this one.
- **`sat-abbr`**: 7.3 ms, now 3.8. No text is visited in a document that defines no abbreviation.
- **`sat-ins`**: 3.5 ms, now 0.9; **`sat-spoiler`**: 4.0 ms, now 1.6; **`sat-kbd`**: 4.1 ms, now 2.0; **`sat-mark`**: 4.0 ms, now 2.5; **`sat-del`**: 3.5 ms, now 2.7. No text is visited in a document without the marker.
- **`sat-cjk-breaks`**: 6.0 ms, now 3.7. Only the innermost block around a CJK character is read, not the whole list or quote it is in. The exported `CjkBreaksPlugin` type no longer has a `before`, which did nothing.
- **`sat-caption`**: 5.8 ms, now 3.5. The tree is read only for a document with a line that starts a caption, not for any `~:`.
- **`sat-lightbox`**: 4.2 ms, now 2.2. No element is visited in a document without a marked image.
- **`sat-steps`**: 4.7 ms, now 2.9. The tree comes from one read instead of a lookup for each field.
- **`sat-github-alerts`**: 6.1 ms, now 4.8. The blocks after an alert are read only in a document with a line that starts with an attribute block.
- **`sat-tabs`**: 41 ms, now 38. Header lines are listed once, and a paragraph of one line is no longer split into lines to look for a header in a later one.
