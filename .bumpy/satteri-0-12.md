---
"@mirrordown/preset-satteri": minor
"@mirrordown/sat-mark": minor
"@mirrordown/sat-ins": minor
"@mirrordown/sat-del": minor
"@mirrordown/sat-spoiler": minor
---

The CJK-friendly rule reaches Sätteri, with Sätteri 0.12.

- **Emphasis and every other delimiter open and close beside Chinese, Japanese and Korean punctuation in Sätteri too.** The rule is a feature of Sätteri's parser, `cjkFriendlyEmphasis`, from version 0.12.0. `@mirrordown/preset-satteri` turns it on by default; `cjkFriendly: false` turns it off.

  ```markdown
  **テスト。**テスト

  これは~~「削除」~~です
  ```

  Was `<p>**テスト。**テスト</p>` and `<p>これは~~「削除」~~です</p>`. Now `<p><strong>テスト。</strong>テスト</p>` and `<p>これは<del>「削除」</del>です</p>`, as the markdown-it and remark presets render them.

- **`==`, `++`, `--` and `||` follow the same feature.** `@mirrordown/sat-mark`, `@mirrordown/sat-ins`, `@mirrordown/sat-del` and `@mirrordown/sat-spoiler` read whether the document has `cjkFriendlyEmphasis` on. Without it they render as before.

  ```markdown
  これは==「重要」==です
  ```

  Was text. Now `<p>これは<mark>「重要」</mark>です</p>`.

- **Every Sätteri package accepts Sätteri 0.12 as well as 0.11.3 and later.** Sätteri 0.11 has no `cjkFriendlyEmphasis`, so with it the rule applies to Mirrordown's delimiters only, and `**テスト。**テスト` stays text.
