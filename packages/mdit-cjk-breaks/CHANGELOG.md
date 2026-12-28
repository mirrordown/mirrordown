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
  New plugin set `cjk-breaks`: a line break inside Chinese or Japanese text is no longer a space on the page. The presets turn it on by default.

  - **New: `@mirrordown/mdit-cjk-breaks`, `@mirrordown/remd-cjk-breaks`, `@mirrordown/sat-cjk-breaks`.** Authors wrap long paragraphs in their editor, and a browser shows each line break as a space: right between Latin words, wrong in the middle of a sentence written without spaces. The plugins remove a soft line break when the characters on both sides have East Asian Width W, F or H and neither is Hangul, or when either is the zero-width space U+200B.

    ```markdown
    吾輩は猫である。
    名前はまだ無い。
    ```

    Was `<p>吾輩は猫である。⏎名前はまだ無い。</p>`, which a browser shows as `吾輩は猫である。 名前はまだ無い。`. Now `<p>吾輩は猫である。名前はまだ無い。</p>`.

    Korean, which puts spaces between words, keeps its breaks, and so does a break with a Latin word on either side:

    ```markdown
    한국어 문장은
    띄어쓰기를 합니다.

    日本語
    English
    ```

    Both render as before.

  - **The character on each side is the one the reader sees.** Emphasis, links and the Mirrordown spans are read through, and a code span counts by its own content. An image, raw HTML or a hard break is not a character, so the break beside it stays.

    ```markdown
    **日本**
    **語**

    日本語`foo`
    日本語
    ```

    Now `<p><strong>日本</strong><strong>語</strong></p>` and, unchanged, `<p>日本語<code>foo</code>⏎日本語</p>`. This differs from `markdown-it-cjk-breaks`, which looks for the nearest text on each side and steps over what lies between: it removes the second break, joining `foo` to `日本語`.

  - **Presets: `cjkBreaks`, on by default.** All three presets remove CJK breaks, after every plugin that reads lines, so tabs, steps, alerts, captions and the rest find their syntax first. A document with no soft break between two wide characters renders byte for byte as before. Turn it off with `cjkBreaks: false`.

  - **`@mirrordown/core`** exports `cjkBreakRemoved`, the rule the three plugins share, and `removeCjkBreaks`, the mdast transform behind the remark and Sätteri plugins.
- *(minor)*
  markdown-it 15 support.

  - Supports markdown-it 15 as well as 14. `npm install markdown-it` installs 15 today, and the plugins only allowed 14: installed beside 15 anyway, the preset and `mdit-sectionize` failed to load.

    ```ts
    import MarkdownIt from "markdown-it";
    import { mirrordown } from "@mirrordown/preset-markdown-it";

    new MarkdownIt().use(mirrordown).render("# Hello");
    ```

    Was, with markdown-it 15: `Package subpath './lib/token.mjs' is not defined by "exports"`. Now: the same HTML as with 14.

  - The type declarations work with both versions: with the types markdown-it 15 ships, and with `@types/markdown-it` for 14.
- *(patch)*
  The markdown-it plugin removes CJK line breaks in one pass over a paragraph's tokens.

  - **About twice as fast on long paragraphs, with the same output.** The rule collected the breaks to remove and then filtered the token list; it now builds the list of kept tokens as it reads. Each break is still decided on the tokens as they came.

    ```markdown
    日
    日
    日
    ```

    Repeated to 640,000 lines, the rule took 396 ms and now takes about 200 ms. The HTML is the same: `<p>日日日…</p>`.
