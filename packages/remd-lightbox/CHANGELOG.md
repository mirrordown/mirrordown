# Changelog







## 0.2.4
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.2.3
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

## 0.2.2
<sub>2026-11-24</sub>

- *(patch)*
  The dialog shows the image at full size whatever size it has on the page.

  - **A `width` or `height` on a lightbox image is left off the dialog's copy** (all engines), whether an attribute block gave it or the image-size plugin read it from the description.

    ```markdown
    !![A photo](photo.jpg){width=120}
    ```

    Was `<img src="photo.jpg" alt="A photo" width="120">` in the trigger and in the dialog. Now the trigger keeps `width="120"` and the dialog's image has none. The stylesheet already showed the dialog's image at its natural size, so a page looks the same; the difference is for a host that resizes images from these attributes, such as Astro's image pipeline, which would have made the full-size view as small as the thumbnail.

## 0.2.1
<sub>2026-11-17</sub>

- *(patch)*
  Fixes for lightbox images whose hand-written ids clash, and for the caption copied into the dialog.

  - **An id already used by another lightbox image falls back to the generated one** (all engines), with the attrs plugin or Sätteri's `attributes` feature.

    ```markdown
    !![a](x.jpg){#same} !![b](y.jpg){#same}
    ```

    Was one dialog, `same`, holding `x.jpg`, with both triggers pointing at it: the second image opened the first. Now the second trigger and its own dialog use the generated id (`markdown-lightbox-…`), so each image opens itself.

  - **An id that another element already has is not reused** (all engines).

    ```markdown
    # Title {#fig1}

    !![a](x.jpg){#fig1}
    ```

    Was a trigger with `commandfor="fig1"` and a second element with `id="fig1"`; the browser resolves that to the heading, so the image never opened. Now the heading keeps `fig1` and the image uses its generated id. Only ids that exist when the plugin runs are seen.

  - **Two ids on the same image give two dialogs** (all engines).

    ```markdown
    !![a](x.jpg){#one} !![b](x.jpg){#two}
    ```

    Was one dialog, `two`, with both triggers pointing at it; the id `one` vanished from the page, breaking any link to it. Now a dialog `one` and a dialog `two`, each opened by its own trigger.

  - **With `caption: true`, a lightbox image inside a caption is a trigger in the dialog's copy too** (remark, Sätteri), with the caption plugin.

    ```markdown
    !![a](x.jpg)
    ~: cap with !![b](y.jpg)
    ```

    Was a dialog caption reading `cap with !<img src="y.jpg" alt="b">`, a literal `!` before a plain image. Now `cap with <button class="markdown-lightbox-trigger" …><img src="y.jpg" alt="b"></button>`, the same as the `<figcaption>` and as in markdown-it.

  - **With `caption: true`, a caption that renders nothing leaves no caption in the dialog** (all engines).

    ```markdown
    !![a](a.png)
    ~: &#32;
    ```

    Was an empty `<p class="markdown-lightbox-caption"></p>` in the dialog. Now no caption element. A non-breaking space is content and is kept.

  - **The markdown-it plugin escapes the id it writes.** An id put on the image token by another plugin was written into `id` and `commandfor` as it was; a `"` or `<` in it is now escaped like any other attribute value.

  The guide now states which order to list lightbox in beside inline-svg and unwrap-images, that dialog ids are unique per document rather than per page, and that the `!` marker cannot be escaped (for a literal `!` before a plain image, write `! ![…](…)`).

## 0.2.0
<sub>2026-10-28</sub>

- *(minor)*
  Captioned lightbox images: a lightbox image (`!![alt](src)`) followed by a `~:` caption is now the figure's content, so its trigger sits directly in the `<figure>` without unwrap-images. The lightbox plugins take a `caption` option (off by default) that shows a captioned image's caption under it in the dialog; repeated images share one dialog, which shows the first caption any of them has. The presets pass lightbox options through (`lightbox: { caption: true }`). The lightbox READMEs are now generated from its guide.

## 0.1.1
<sub>2026-10-28</sub>

- *(patch)*
  Sätteri ports of the hast plugins: `@mirrordown/sat-squeeze-paragraphs`, `sat-unwrap-images`, `sat-sectionize`, `sat-lightbox` and `sat-autolink-headings`, all included in `@mirrordown/preset-satteri` (whose stylesheet now also imports the lightbox and autolink-headings styles). Their output is identical to the markdown-it and rehype plugins'. `sat-autolink-headings` takes the same options as `remd-autolink-headings`, including the hast-node ones (`content`, `group`, `properties`, `headingProperties`, `test`).

  The rules these engines must compute identically move into `@mirrordown/core` (`isEmptyParagraph`, `isImageParagraph`, `sectionize`, `headingRank`, and the lightbox's marker, ids and markup), which the rehype plugins now use too; their output is unchanged, and squeeze-paragraphs and unwrap-images drop `hast-util-whitespace`.

## 0.1.0
<sub>2026-06-29</sub>

- *(minor)*
  Add the lightbox plugin set: opt an image into a JavaScript-free, click-to-zoom `<dialog>` lightbox with a leading `!!` (e.g. `!![Alt](photo.jpg)`). The image becomes a `<button>` trigger that opens a modal `<dialog>` — open, close, backdrop dismiss, `Esc`, focus trapping, and the zoom/fade animation are all declarative HTML and CSS (`<dialog>` + Invoker Commands + `closedby` + `@starting-style`), so it works where scripts are disabled, such as the VSCode preview. The dialog `id` is a stable hash of the image `src`, so repeated references to the same image share one dialog; an author `{#id}` (via attrs) overrides it; images inside links are left untouched. The markdown-it and rehype plugins emit identical HTML.
