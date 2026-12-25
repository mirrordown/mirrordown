---
"@mirrordown/remd-data-tables": patch
"@mirrordown/sat-data-tables": patch
"@mirrordown/preset-remark": patch
"@mirrordown/preset-satteri": patch
---

Now on JSR as well. The previous version reached npm only: the `@mirrordown` scope had hit JSR's limit of 100 packages, so `@mirrordown/remd-data-tables` and `@mirrordown/sat-data-tables` could not be claimed there, and the remark and Sätteri presets, which include them, waited with them. The limit has been raised. Nothing in the packages changed.
