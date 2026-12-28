# Changelog





## 0.1.4
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.3
<sub>2026-12-22</sub>

- *(patch)*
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

## 0.1.2
<sub>2026-11-24</sub>

- *(patch)* Updated dependency `@mirrordown/core` v0.3.0

## 0.1.1
<sub>2026-11-17</sub>

- *(patch)*
  Fixes for prompts that reached a service altered, and for link definitions shared between a prompt and its page in markdown-it.

  - **A prompt holding `$$` or `$&` is sent to the service as written** (all engines).

    ````markdown
    ```prompt
    kill $$
    ```
    ````

    Was `value="kill $"` in the form that opens the service. Now `value="kill $$"`. With `echo $& done` the service received `echo MIRRORDOWNPROMPT done`, and now receives the prompt as written.

  - **A link definition inside a prompt belongs to the prompt** (markdown-it).

    ````markdown
    See [docs].

    ```prompt open
    [docs]: https://prompt.example

    Read the [docs].
    ```
    ````

    Was `See <a href="https://prompt.example">docs</a>.` on the page. Now `See [docs].`, with the link only in the prompt's preview, as in remark and Sätteri.

  - **A link definition on the page does not link a prompt's text** (markdown-it).

    ````markdown
    [guide]: https://page.example

    The [guide].

    ```prompt open
    Read the [guide].
    ```
    ````

    Was `Read the <a href="https://page.example">guide</a>.` in the preview. Now `Read the [guide].` there, as in remark and Sätteri; the page's own `[guide]` is still a link.

  - **The client script does nothing when it is loaded a second time** (all engines). Loaded twice, one press of the copy button wrote the clipboard twice and the button kept the label "Copied prompt".

  The guide now documents the `forms` option and says how link definitions, footnotes and heading ids behave across a prompt.

## 0.1.0
<sub>2026-11-03</sub>

- *(minor)*
  Add the prompt plugin set, a port of Vocs' Prompts that degrades gracefully: a ` ```prompt ` fence renders as a prompt for readers to hand to an AI, collapsed under its title as a `<details>`, with a copy button and buttons to open it in AI services, each with a tooltip that says what it does. Opened, the prompt shows rendered as markdown by the page's own engine, with its syntax and plugins, as part of the page (a prompt inside a prompt stays a code block), and a switch shows its markdown, which is what the buttons copy and send. A prompt with invisible characters (zero-width characters, bidirectional controls, Unicode tags) warns of them, opens on its markdown, and marks each one there. The remark and Sätteri packages each ship two plugins: `remarkPrompt` or `satteriPromptPreview` parses the preview, and `rehypePrompt` or `satteriPrompt` builds the prompt. Where the plugin isn't installed, such as on GitHub, the fence stays a code block. The fence's meta names the services (`claude`, `chatgpt`, `cursor`, `github-copilot`, `grok`, `gemini`, `perplexity`, `copilot`, `mistral`; Claude and ChatGPT by default), `open` shows the prompt, and `title="…"` names it. Every service lands somewhere the reader reviews the prompt before it's sent: those that take it get it through a GET form, which keeps the prompt out of the links a browsing agent reads, and those that would send it at once or can't take it open for the reader to paste it, copied by the client script. The `services`, `defaultServices`, `text`, `highlight` and `forms` options add services, set the defaults and the words, highlight prompts outside a host highlighter, and write links for hosts that don't submit forms. A prompt is a card in the page's colors, as Vocs draws one, and its markdown view takes the host's highlighting as markdown (Astro's Shiki with `prompt` aliased to `markdown`, or markdown-it's `highlight`); each color can be set with a `--markdown-prompt-*` custom property, and falls back on its own. The Markdown AI Prompts VS Code extension renders them in the preview, in the editor's theme. The markdown-it, remark and Sätteri plugins emit identical HTML.
