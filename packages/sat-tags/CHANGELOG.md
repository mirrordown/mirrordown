# Changelog



## 0.1.2
<sub>2026-12-28</sub>

- *(patch)*
  The package loads in a Vite dev server.

  - **Imports of the package resolve in a Vite dev server, and in Node under `--conditions=development`.**

    ```js
    import "@mirrordown/remd-copy-code/client";
    ```

    Was: a script or page that Vite resolves itself, such as the browser script above, failed in `vite dev` with "Failed to resolve import", and worked in a production build. The published `package.json` listed a `development` condition in `exports` that pointed at `src`, which is not in the published package, and Vite turns that condition on outside a production build. Now: the published `package.json` has no such condition, and every entry resolves to `dist`. Nothing in the code changed.

## 0.1.1
<sub>2026-12-22</sub>

- *(patch)*
  Works with Sätteri 0.12.

  - **The peer range accepts `satteri` 0.12 beside 0.11.3 and later.** Sätteri 0.12 replaces its parser; the whole suite renders the same on it, in all three engines. Astro's integration still asks for 0.11, so 0.11 stays supported.
- *(patch)*
  Fifteen Sätteri plugins no longer read the whole document tree to find the few nodes they change. The output is the same; with every plugin on, Mirrordown's 34 guide pages render in 157 ms where they took 343 ms.

  Reading a node of Sätteri's tree from JavaScript builds it, and that is most of what a plugin costs. These plugins now ask Sätteri for the nodes they need (a visitor filtered to headings, images or code blocks), or look at the source or a node's text first and read the tree only when there is something to do. Times are what each plugin adds to rendering the 34 guide pages when it is the only one on.

  - **`sat-slug`**: 37 ms, now 4. Visits the headings instead of walking the tree for ids written by hand first. An id written by hand further down than a generated id it clashes with still wins, as before.
  - **`sat-lightbox`**: 35 ms, now 4. Walks the tree only on a page where an image is marked with `!`.
  - **`sat-abbr`**: 34 ms, now 8. Walks the tree for definitions only when a line of the source can be one.
  - **`sat-tab-icons`**: 33 ms, now 3. Visits the tab groups instead of walking the tree for them.
  - **`sat-tags`**: 24 ms, now 4. Lists the tags as it makes them instead of reading the finished tree again. `data.tags` is in document order, as before.
  - **`sat-cjk-breaks`**: 19 ms, now 6. Reads only the blocks that hold a wide character or a zero-width space.
  - **`sat-tabs`**: 50 ms, now 41. Blocks that cannot be part of a tab group are no longer copied.
  - **`sat-github-alerts`**: 9 ms, now 6. **`sat-squeeze-paragraphs`**: 8 ms, now 4. **`sat-unwrap-images`**: 9 ms, now 4. Each checks a quote's or a paragraph's text before reading its children.
  - **`sat-mermaid-pele`**: 10 ms, now 7. **`sat-file-tree`**: 7 ms, now 5. Each finds its blocks by the class of the `<code>` element before reading a `<pre>`.
  - **`sat-block-ids`**: 7 ms, now 4. Reads nothing in a document without a `^`, and walks the tree only when a text ends in a marker.
  - **`sat-copy-code`**: 13 ms, now 10. Reads a block's code when its `<code>` element is visited, not from the `<pre>` around it.

  Three plugins cost more beside the others than alone, because they read what other plugins built. That reading is what changed, and it accounts for most of the last 27 ms of the whole-preset figure.

  - **`sat-tab-icons`**: beside the tabs plugin, pairs each label with its panel as the two are visited, and reads a label's children only when its text starts with a `[!` marker. The icon markup for a label matched by its name is kept for the life of the plugin, up to 512 names.
  - **`sat-cjk-breaks`**: under a tab panel, a step or an alert, reads the block the wide character is in, where it read the whole tree.
  - **`sat-autolink-headings`**: looks up a heading's index and parent only when `test` is a function, the one case that is given them.

  The exported `LightboxPlugin`, `TabIconsPlugin`, `CjkBreaksPlugin` and `BlockIdsPlugin` types name the visitors these plugins now define. No option changed.

## 0.1.0
<sub>2026-11-24</sub>

- *(minor)*
  Add the tags plugin set: `#tag` in text becomes a link, read the way Obsidian reads a tag, the same in markdown-it, remark and Sätteri. Each plugin also records the document's tags, for the page that lists them.

  - **A `#` followed by a name is a tag.**

    ```markdown
    Filed under #inbox/to-read and #日本語.
    ```

    Renders `<a class="tag" href="#inbox/to-read">#inbox/to-read</a>` and `<a class="tag" href="#日本語">#日本語</a>`.

  - **A name ends where Obsidian ends it:** at whitespace, at ASCII punctuation other than `_`, `-` and `/`, and at the characters of the General Punctuation and Supplemental Punctuation blocks (`…`, `’`, a zero-width joiner). Everything else is part of the name, CJK punctuation included, so leave a space after a tag as you would in Obsidian. A name needs one character that is not a digit: `#1984` is text, `#y1984` is a tag.

    ```markdown
    #tag. and #bob's end at the punctuation. #标签，然后 is one tag.
    ```

    These are the characters Obsidian 1.15.0 was measured to accept, so a site's tags are the ones the vault lists.

  - **A tag starts only where a word could:** at the start of the text, after whitespace, or straight after another tag.

    ```markdown
    abc#def and (#note) are text. #Bob#Alice is two tags.
    ```

    Whitespace written as a character reference does not count (`&nbsp;#tag` is text), and with the kbd plugin a key's content does not open with a tag, so `[[#heading]]`, which links to a heading in Obsidian, adds no tag to a page.

  - **Tags are not read in code, in a link's text, in image alt text or in raw HTML,** so a URL's fragment (`https://example.com/#top`) is never one. A backslash keeps a hash literal: `\#not-a-tag`.

  - **The document's tags are recorded** where each engine keeps per-document data: `env.tags` for markdown-it, `file.data.tags` for remark, `ctx.data.tags` for Sätteri. Names without the `#`, each tag once whatever its casing, in the order they first appear.

    ```ts
    const env = {};
    md.render("Notes from the #meeting for #Inbox and #inbox.", env);
    env.tags; // ["meeting", "Inbox"]
    ```

    In Astro, the remark and Sätteri plugins also add them to the page's frontmatter `tags`, after the tags the frontmatter lists, so `remarkPluginFrontmatter.tags` is the note's tags as Obsidian counts them. A page whose text adds no tag keeps its frontmatter as written.

  - **`tagKey` and `tagAncestors`**, exported by each package, are for building tag pages: `tagKey("Inbox")` is `"inbox"`, since tags are compared ignoring case, and `tagAncestors("inbox/to-read")` is `["inbox", "inbox/to-read"]`, since a nested tag belongs to each tag above it.

  - **The `href` option sets where a tag links to,** for a site that has tag pages. It is called with the name without its `#`.

    ```ts
    remarkTags({ href: (name) => `/tags/${name}` })
    ```

  - **An attribute block is read before tags are.** With the attrs plugin, `{.wide #intro}` gives an id and holds no tag. List the tags plugin after attrs and after the plugins for inline spans (mark, del, ins, kbd, spoiler); in Sätteri list it before the alerts plugin, so a tag can start an alert's title.

  `@mirrordown/core` gains `scanTags`, `tagChildren`, `tagHref`, `createTagCollector`, `tagKey` and `tagAncestors`, the scan and the list the three plugins share.
