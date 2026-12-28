# Changelog


## 0.1.1
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.0
<sub>2026-12-22</sub>

- *(minor)*
  New plugin set `cjk-friendly` for markdown-it and remark: emphasis and every other delimiter open and close beside Chinese, Japanese and Korean punctuation. The two presets turn it on by default. Sätteri resolves emphasis in its parser and does not have the rule yet.

  - **New: `@mirrordown/mdit-cjk-friendly` and `@mirrordown/remd-cjk-friendly`.** CommonMark decides whether `**` can open or close by the characters around it, with rules written for languages that put spaces between words. Beside CJK punctuation they fail. The plugins implement the [CommonMark CJK-friendly Amendments](https://github.com/tats-u/markdown-cjk-friendly/blob/main/specification.md).

    ```markdown
    **テスト。**テスト

    これは**「重要」**です

    **이름(Name)**은 필수입니다
    ```

    Was `<p>**テスト。**テスト</p>`, `<p>これは**「重要」**です</p>` and `<p>**이름(Name)**은 필수입니다</p>`. Now `<p><strong>テスト。</strong>テスト</p>`, `<p>これは<strong>「重要」</strong>です</p>` and `<p><strong>이름(Name)</strong>은 필수입니다</p>`.

  - **Strikethrough and the Mirrordown delimiters take the same rule.** `~~`, `==`, `++`, `--`, `||`, `~` and `^` are flanked as emphasis is, so they failed in the same places.

    ```markdown
    ~~削除。~~テスト

    これは==「重要」==です
    ```

    Was text in both. Now `<p><del>削除。</del>テスト</p>` (`<s>` in markdown-it) and `<p>これは<mark>「重要」</mark>です</p>`. In remark, `remd-mark`, `remd-ins`, `remd-del`, `remd-spoiler`, `remd-sub` and `remd-sup` read whether `remarkCjkFriendly` is in the processor, in any plugin order; without it they render as before.

  - **Text without CJK characters is unchanged**, with one exception the specification makes on purpose: punctuation followed by a variation selector is read as punctuation.

    ```markdown
    a**"b"**c

    **a.**b
    ```

    Both stay text, as in CommonMark.

  - **Presets: `cjkFriendly`, on by default** in `@mirrordown/preset-markdown-it` and `@mirrordown/preset-remark`. Turn it off with `cjkFriendly: false`. `@mirrordown/preset-satteri` has no such option yet.

  - **`@mirrordown/core`** decides every delimiter's flanking in one function, `delimiterFlanking`, with the amendment as an option. `createDelimitedTransform` and `scriptSyntax` take an optional reader that says whether it is on.
- *(patch)*
  remark reads a character outside the Basic Multilingual Plane beside a delimiter run as the whole character it is, as markdown-it and Sätteri do.

  - **An emoji or a symbol beside `*`, `_` or `~~` is punctuation in remark, with `remd-cjk-friendly`.** micromark classifies the character beside a run one code unit at a time, and a character outside the BMP is two, so it took every emoji and mathematical symbol for a letter. CommonMark counts symbols as punctuation, and markdown-it and Sätteri read them so.

    ```markdown
    🎉**"a"**

    a**a𝜵**a
    ```

    Was, in remark, `<p>🎉**"a"**</p>` and `<p>a<strong>a𝜵</strong>a</p>`. Now `<p>🎉<strong>"a"</strong></p>` and `<p>a**a𝜵**a</p>`, as markdown-it and Sätteri render them. The remark preset has the plugin on by default; without it, remark's emphasis is micromark's own and reads as before.

  - **`remd-sub` and `remd-sup` read it the same way, with or without other plugins**, as `mdit-sub` and `mdit-sup` do.

    ```markdown
    🎉~"a"~

    a^a𝜵^a
    ```

    Was `<p>🎉~"a"~</p>` and `<p>a<sup>a𝜵</sup>a</p>`. Now `<p>🎉<sub>"a"</sub></p>` and `<p>a^a𝜵^a</p>`.

  - **Half a surrogate pair beside a run is read as U+FFFD**, a symbol, which is what markdown-it reads in its place.

  - A letter outside the BMP, such as `𠮷`, is a letter as before, and so is every character inside it.
