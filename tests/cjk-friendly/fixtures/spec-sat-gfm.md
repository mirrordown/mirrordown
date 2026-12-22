<!-- Cases of the CommonMark CJK-friendly Amendments test corpus (https://github.com/tats-u/markdown-cjk-friendly at e7bad674ba512a396b95db23c11c9206291eca99, MIT licensed: see LICENSE.md in this folder) that Sätteri renders differently from markdown-it and remark with or without the rule: its GFM strikes a single tilde, and has no switch for it. -->

<!-- @case: gfm-non-cjk 01 -->
~~Hi~~ Hello, ~there~ world!

<!-- @case: gfm-non-cjk 05 -->
A proper ~strikethrough~.

<!-- @case: gfm-non-cjk 08 -->
This ~is ~ legit~ isn't ~ legit.

<!-- @case: gfm-non-cjk 10 -->
~one~ ~~two~~ ~~~three~~~

<!-- @case: gfm-non-cjk 14 -->
~Hi~ Hello, world!

<!-- @case: gfm-non-cjk 15 -->
This ~text~ ~~is~~ ~~~curious~~~.
