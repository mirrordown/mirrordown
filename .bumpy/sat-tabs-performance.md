---
"@mirrordown/sat-tabs": patch
"@mirrordown/sat-sectionize": patch
---

The Sätteri plugins for tabs and sections read less of the document. The output is the same. Times are what each plugin adds to rendering Mirrordown's 34 guide pages when it is the only one on.

- **`sat-tabs`**: 45 ms, now 38. Runs of blocks that cannot be part of a tab group are left out of what recognition is given, and the blocks that are read come from one read of the tree instead of a lookup for each field.
- **`sat-sectionize`**: 13 ms, now 10. Visits the headings instead of reading the tag name of every top-level element, and changes nothing in a document without a top-level heading. The exported `SectionizePlugin` type names the visitor the plugin now defines.
