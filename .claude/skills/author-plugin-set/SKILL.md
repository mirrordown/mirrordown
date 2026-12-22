---
name: author-plugin-set
description: Use when adding a new markdown syntax extension to this repo (Mirrordown) — building the matched markdown-it (`mdit-*`), remark/rehype (`remd-*`) and Sätteri (`sat-*`) plugins, their tests, the preset entries, the VSCode preview extension, and the docs guide. Starts by scoping the syntax and behavior with the user before any code is written. Invoke for requests like "add a new plugin for X syntax", "build a <name> markdown extension", or "author a new plugin set".
---

# Authoring a new plugin set

A "plugin set" is one syntax extension delivered across the whole suite, not a
single package:

- `packages/mdit-<name>/` — markdown-it plugin
- `packages/remd-<name>/` — remark/rehype plugin
- `packages/sat-<name>/` — Sätteri plugin (none if Sätteri already parses the syntax, as with `sub`/`sup`: then the guide documents Sätteri's feature flag)
- `tests/<name>/` — shared fixtures run through **all three** engines
- an entry in each of `packages/preset-{markdown-it,remark,satteri}/`
- `docs/public/guide/plugins/<name>.md` — the guide (also the README source)
- `extensions/markdown-<name>/` — VSCode preview extension

Scaffolds live in `templates/{mdit,remd,sat,extension}` **at the repo root** (not in
this skill directory). General repo/tooling facts (the `vp` CLI, Vite+ rules,
monorepo layout) are in `CLAUDE.md` — don't re-derive them; this skill only
covers what's specific to authoring a plugin set.

**The invariant that governs everything: `mdit-<name>`, `remd-<name>` and `sat-<name>` must emit byte-identical HTML for the same input.** Verify parity continuously, not at the end. The only accepted differences are hard limits of an engine itself, kept out of shared fixtures. Sätteri is the one engine we can't change without upstream work, so where engines disagree on something its parser decides, its behavior is usually the target (see `sub`/`sup`).

## Tools

Plain `node` scripts, each with `--help`:

- `node scripts/render.mjs "==a== [[b]]"` renders a snippet through the three presets and prints each engine's HTML, with a diff and exit code 1 where they differ. `--only mark,kbd` and `--off slug` choose features, `--plain` turns off the document-level transforms, `--file` and stdin take input byte for byte. It covers features that are in the presets; for a set that is not there yet, use its own `tests/<name>/` files.
- `node scripts/verify.mjs [tests/<name>]` runs the build, the format check, lint and types, and the tests, in the order that makes each meaningful, and reports all four even when an early one fails.
- `node scripts/core-users.mjs <module>` lists the packages that import a `packages/core/src` module, and `--tests <module>` the test folders to run first after changing it.
- `node scripts/new-worktree.mjs <name> <branch>` creates a worktree with its own install and build. Never `git stash` in one: the stash is shared by all of them.
- `tests/utils/hostile.ts` is a table of inputs that have broken sets before (replacement patterns, inherited object keys, CRLF, long runs). `tests/presets/hostile.test.ts` shows how a set runs it: add a row there once the set is in the presets.
- `tests/ofm/` records what the presets emit for every example of the Obsidian Flavored Markdown spec. A set that changes those outputs updates it with `OFM_UPDATE=1 vp test run tests/ofm` and adjusts `tests/ofm/status.ts`.
- `tests/obsidian/` compares the presets with what the Obsidian application itself rendered for 3,471 recorded cases: the tags, highlights and callouts it made. A set that reads Obsidian's syntax updates it with `OBSIDIAN_UPDATE=1 vp test run tests/obsidian`; every case that moved is a change in what an Obsidian author's page looks like. Where a spec and the recording disagree about Obsidian, the recording is right.

## Phase 0 — Scope it with the user (do this first)

Do not start coding. Hold a short design conversation and converge on these before
building. Use `AskUserQuestion` for genuine forks; recommend a default otherwise.

**Not every plugin introduces syntax.** Some are _transforms_ that act on existing
elements (e.g. `slug`/`autolink-headings` add ids/links to headings; `unwrap-images`
restructures images). For these, items 1 and 3 below largely collapse — there's no
sigil and nothing to "degrade to" — and the design surface shifts to **algorithm
parity** (both engines must compute the _same_ output, e.g. identical id slugs) and
**option scope** (how much of a ported plugin's option surface to support). When
porting an existing plugin (rehype/remark/markdown-it), read its source first and
decide faithfulness vs. simplification explicitly with the user.

1. **Syntax.** What does the author type? Pick a sigil/delimiter and confirm it
   doesn't collide with existing plugins (`~~`, `==`, `++`, `~`, `^`, `[[ ]]`,
   `{ }`, `% `, `@N.`), with image/link syntax, or with CommonMark/GFM. Prefer a
   sigil that leaves room to evolve (e.g. don't consume URL-fragment space if a
   future feature might want it).
2. **Output.** What HTML does it produce? What classes/attributes/elements?
3. **Degradation.** What shows when the plugin isn't installed? (Usually the raw
   sigil stays as literal text and the base element still renders.)
4. **Prior art & platform.** Research comparable plugins and, for anything
   interactive, the web-platform features you'll lean on and their support. Bring
   findings back; let them inform the syntax so you don't paint into a corner.
5. **Edge contexts — get judgment calls.** Decide explicitly what happens in the
   awkward combinations: inside a link, inside lists/blockquotes/tables, repeated
   uses, nesting, GFM vs CommonMark. These are exactly the cases that later become
   fixture cases. Surface conflicts rather than averaging them.
6. **Constraints.** Accessibility, no-JS (the VSCode preview runs no scripts),
   etc. State them as hard requirements.

Confirm the scope (an `ExitPlanMode` plan is a good fit) before writing code.

## Phase 1 — Scaffold

Copy `templates/mdit`, `templates/remd`, `templates/sat` (and later `templates/extension`) into
place. Replace every `<name>` and rename the generic `plugin` export to something
descriptive (`lightbox`; `rehypeLightbox`). Match the conventions an existing
recent package uses for `package.json` / `jsr.json` exports, peer deps, and the
`bumpy` block — read one as a reference rather than inventing. Run `vp install`.

**Choose the remark shape:**

- Maps onto existing HTML elements → a **rehype** plugin operating on the hast
  tree (`Plugin<[], Root>` from `hast`). Simplest; no `remarkRehype` wiring.
- Introduces a new node type needing custom mdast→hast conversion → a **remark**
  plugin **plus** an exported `<name>HastHandlers` object that consumers pass to
  `remarkRehype({ handlers })`. (See `github-alerts`, `tabs`, `steps`.)

markdown-it is always a core or inline rule plus a renderer rule.

**The Sätteri shape** (details in SPEC §4.5): an mdast or hast visitor plugin, exported as a factory `satteri<Name>(options) => (ctx) => plugin` so per-document state starts fresh. Type the plugin as a minimal interface listing only its own keys, with synchronous visitors: Sätteri infers whether `markdownToHtml` returns a Promise from every key of the plugin's type. New nodes render through `data.hName` / `data.hProperties` (there's no handler hook). Logic the engines must compute identically goes in `@mirrordown/core` as its own module (e.g. `createDelimitedTransform` for delimiter scans, `createAlertResolver`), not three copies.

**Dependencies — inline tiny one-offs, share the parity-critical ones.** Prefer
inlining small, single-purpose utilities (e.g. `hast-util-heading-rank`,
`hast-util-to-string`, a trimmed `convertElement`) as local helpers rather than
adding a dependency the suite doesn't already share — keeps the dependency graph
small. _But_ keep a real dependency when it is the **parity contract itself**: e.g.
both `slug` packages depend on `github-slugger` (a ~2KB Unicode regex + GitHub's
dedup rules) via a shared catalog entry, because hand-vendoring it into two
independently-published packages invites the one-character drift that silently
breaks byte-parity. Add shared deps to the `.yarnrc.yml` `catalog:` block.

**CSS export paths differ by engine** (a real gotcha): `mdit-*` exposes its
stylesheet at `./styles`, `remd-*` and `sat-*` at `./*.css`. Type-only deps (`hast`, `mdast`)
go in the `remd` package's `jsr.json` `imports` map; runtime npm deps go in
`package.json` as `"catalog:"` and JSR resolves them via byonm (no `jsr.json`
entry). Some `remd-*` packages also use a separate `./src/jsr.ts` JSR entry to
keep type augmentation out of the public API (avoids slow types) — don't "fix"
that back to `index.ts`.

## Phase 2 — Implement to parity

Build both, comparing output as you go (render the same snippets through each and
diff). Cross-engine traps that have actually bitten this codebase:

- **Marker residue differs.** Stripping a leading sigil from a text token leaves
  an _empty text token_ in markdown-it but an empty (whitespace-equivalent) text
  node in hast. Downstream plugins (e.g. `unwrap-images`) treat these differently.
  Clean up emptied tokens/nodes so both trees read the same.
- **Renderer vs. tree wrapping.** markdown-it decorates at _render_ time; rehype
  decorates the _tree_. This affects ordering against other plugins and what your
  wrapper actually contains. Keep it in mind when a combination behaves oddly.
- **Stable ids.** If you emit ids, derive them from content (e.g. a hash of a
  src/value), not a counter — stable across edits and identical across engines,
  and it lets repeated references dedupe to one target.
- **`<dialog>` / flow content can't live inside a `<p>`.** Emit such elements at
  the document end and link them by id; keep only the inline trigger in place.
- **Text extraction differs.** markdown-it's `renderInlineAsText` includes an
  image's `alt`; hast's `toString` (what `rehype-slug` uses) does _not_. If you
  derive anything from heading/inline text (a slug, a label), replicate the hast
  semantics in markdown-it — walk the inline token children collecting `text`/
  `code_inline` and **skip `image`** — or the two engines diverge.
- **Sätteri never visits nodes a plugin creates.** remark's `visit` walks into restructured children; a Sätteri plugin that builds wrapper nodes must descend into them itself (see `createDelimitedTransform`, which recurses into the wrappers it builds).
- **Sätteri text values have escapes resolved.** A delimiter scan sees `\==x==` as `==x==`. Set `options: { position: true }` and mask escaped characters with core's `escapedIndices`, aligning each node's position with `ctx.source`. Mask copies, never Sätteri's own nodes.
- **Narrowing on Sätteri's `MdastTarget` doesn't work.** Custom nodes declare `type: string`, so `node.type === "text"` doesn't narrow; test `typeof node.value` / `"children" in node` instead.
- **Hosts turn on smart punctuation.** Astro enables it by default in both of its processors; it rewrites `--`, quotes and other delimiters before plugins see them. The presets turn it off; a standalone plugin's guide should say so if it's affected.
- **Entity encoding differs and isn't yours to fix.** markdown-it emits `&amp;`
  where rehype-stringify emits `&#x26;` for a literal `&`. Like `<s>` vs `<del>`,
  keep such constructs out of _shared_ fixtures (your plugin's own output — the
  id, the wrapper — still matches; only the surrounding text encoding differs).

**CSS (if any):** visual defaults go inside `@layer markdown-<name>` so consumers
override without `!important`. Functional rules that must beat a host's _unlayered_
CSS (scroll locks, sizing) go **outside** any layer — a layer always loses to
unlayered host CSS regardless of specificity. Keep the stylesheet identical in
both packages.

## Phase 3 — Tests (this is where parity is enforced)

Model on an existing `tests/<plugin>/` suite. Structure:

- `fixtures/<name>-commonmark.md` and `fixtures/<name>-gfm.md`, paired with
  `expected/*.html`, split on `<!-- @case: NAME -->` markers. Generate `expected`
  from one engine, eyeball it, then assert the _other_ engine matches it too.
- `mdit.test.ts`, `remd.test.ts` and `sat.test.ts` each run the **same** fixtures via
  `parseFixture`/`normalizeHtml` from `tests/utils`. The remd test runs the
  commonmark fixture through a plain pipeline and the gfm fixture through one with
  `remark-gfm`.
- **Encode invariants as fixture cases**, not duplicated `it()` assertions —
  count == count, ordering, id stability, dedup, "no opt-in → no change", "inside
  a link → unchanged". The expected HTML _is_ the assertion, and both engines run
  it. Reserve standalone `it()`s for genuine per-engine quirks only.
- Evaluate **GFM vs CommonMark**: confirm the syntax behaves identically; only
  split a gfm fixture for cases that need GFM features (tables, etc.). An engine
  difference that isn't yours (e.g. `<s>` vs `<del>`) shouldn't be forced into a
  shared fixture.
- **Compatibility suites.** Add `tests/<name>/attrs.test.ts` (always — `{#id}`,
  `{.class}` interaction). Also add a suite for every _other_ plugin that touches
  the same content (for image plugins: `unwrap-images`, `inline-svg`). Some
  conflicts are architectural and unfixable by ordering — surface them and decide
  with the user rather than forcing a green test.

**Parity boundary for engine-specific options.** A ported plugin may have options
that are inherently shaped for one engine — e.g. rehype options taking **hast
nodes or callbacks** (`content`, `properties`, `group`, `test`) have no markdown-it
equivalent. Support them on the `remd-*` side, give the `mdit-*` side an analogous
but simpler surface (e.g. a `class` string), and **don't force them into shared
fixtures**: shared fixtures cover only what both engines express identically (the
defaults, static behaviors); engine-only options get a per-engine `it()`. State
this boundary in the guide.

**Lint conventions these tests must follow** (from `vp check`):

- Put `expect(...)` **directly in each `it()` body**, not inside a shared helper —
  the `expect-expect` rule can't see assertions hidden in a helper. Use `it.each`
  with the expects inline to stay DRY.
- No second message argument to `expect()` (Vitest allows it; the lint rule
  forbids it).
- markdown-it renderer rules assigned to `md.renderer.rules.X` need an explicit
  `: string` return type; derive the rule type locally with
  `type RenderRule = NonNullable<typeof md.renderer.rules.heading_open>` rather
  than importing it.

Run the full suite; `mdit`, `remd` and `sat` must be identical on every shared case. Before `vp check`, build every package (`vp run --filter "./packages/**" build`), and rebuild after switching branches: the type check reads each package's built types, and a missing or stale build silently turns them into `any`. To prove a type-level test can fail, break the type, `vp fmt` it (`vp check` stops at formatting before type checking), and confirm the error appears.

## Phase 4 — Cleanup passes

- **JSR slow types.** In each package: `vp dlx jsr publish --dry-run --allow-dirty`
  must report no slow types. Exports need explicit types (they already do if you
  typed `lightbox: PluginSimple` from `@mirrordown/core/markdown-it` / `rehypeLightbox: Plugin<[], Root>`).
- **Strict TypeScript.** Add `noUncheckedIndexedAccess` and
  `exactOptionalPropertyTypes` to the package `tsconfig.json` (rolled out
  per-package). Fix by _restructuring_, not asserting: iterate with `for…of` and a
  carried `prev` instead of `arr[i]`/`arr[i-1]`; guard optional access. Verify
  with `tsc -p packages/<pkg>/tsconfig.json --noEmit`.
- **Simplify** what the strict pass exposes; leave intentional duplication (a tiny
  shared helper copied between two independent packages) alone.

## Phase 5 — Docs guide (the source of truth)

Write `docs/public/guide/plugins/<name>.md`, modeling structure on an existing
guide. It uses the `remd-tabs` syntax: `% Demo` / `% Code` pairs for syntax
examples (live render + raw source), and a `## Usage` section with `% Remark`,
`% Markdown-It` and `% Sätteri` tabs and `%%` sub-tabs (Unified / Astro / VitePress / Standalone). VitePress renders with markdown-it, so its example belongs only under Markdown-It.
Then:

- Add the plugin to `docs/astro.config.ts` (`rehypePlugins`/`remarkPlugins`, plus
  `remarkRehype.handlers` if you have hast handlers). Order matters against other
  image/content plugins.
- Import its CSS in `docs/src/layouts/Markdown.astro`, and add the workspace dep
  to `docs/package.json`.
- Live demos need assets: put images under
  `docs/public/guide/plugins/assets/` and reference them relatively.
- Build the docs to verify (`astro build` via `vp exec`).

**READMEs are generated, not written.** Add `<name>` to the slug lists in
`scripts/generate-readmes.mjs` (package READMEs) and the `EXTENSIONS` map in
`scripts/generate-extension-readmes.mjs` (extension README), then run them. The
guide is the single source. (`inline-svg` is the only hand-authored exception.)

The generators rewrite **every** README. Commit their output as it is: generated READMEs are excluded from `vp fmt`, because the formatter rewrites the markdown inside their ` ````markdown ` samples and breaks the syntax they show. Unrelated READMEs should come out unchanged. If one _doesn't_, the drift is pre-existing: the source `package.json`
`displayName`/`description` changed but its README was never regenerated. The
README is **generated from** the manifest — regenerate it to match the manifest;
do **not** edit the manifest to match the stale README. Before "correcting" any
published metadata that merely looks inconsistent with its siblings, run
`git log -- <file>` to learn _why_ it is that way. Real example this bit: an
extension's `displayName` was intentionally set _without_ its `<tag>` (unlike its
siblings) to dodge a **VS Code Marketplace duplicate-name rejection**; "fixing"
it for consistency re-broke publishing. Read before you write — the reason is
usually one commit away.

## Phase 6 — VSCode extension

From `templates/extension`: contribute `markdown.markdownItPlugins: true` and, if
there's CSS, `markdown.previewStyles`. The extension's `src/<name>.css` should
`@import` the plugin stylesheet and then **re-assert, unlayered, any rule the
preview must honor** — VSCode ships unlayered base CSS (e.g.
`img { max-width: 100% }`) that beats the plugin's `@layer` defaults. Keep that
override in the extension (host-integration concern), not the plugin. Force-bundle
the plugin (`pack.deps.alwaysBundle`) so the vsix isn't shipping a bare `require`.
Build with `vp run build` and confirm the vsix bundles the plugin and inlines the
CSS. Add `saeris.markdown-<name>` to the `extensionPack`.

**Check the names against the whole Marketplace before the first publish, not against our publisher.** The Marketplace refuses an extension whose package `name` any other publisher already uses ("The extension 'markdown-image-size' already exists in the Marketplace": `bierner.markdown-image-size` had it), and one whose `displayName` is taken. A lookup of `saeris.<name>` finding nothing proves neither. Search the Marketplace for the name and the display name and compare them with every result's. When a name is taken, change the package `name` and leave the folder as it is (`extensions/markdown-image-size` publishes as `markdown-obsidian-image-size`, `markdown-attrs` as `markdown-attributes`). A refused extension fails the release after the others and the pack are already published, so the pack then lists an extension that does not exist.

**Extension granularity — research the host, don't assume one-plugin-one-extension.**
The npm packages stay separate (composable primitives), but the _extension_ story
can differ. When one plugin is useless without another (e.g. `autolink-headings`
needs ids from `slug`), consider shipping a **single combined extension** that
applies both rather than two. Before deciding, check what the VSCode preview
already does: it slugs headings itself with the **same GitHub algorithm** (so ids
won't conflict) and drives **scroll-sync off `data-line` attributes, not ids** (so
adding ids/anchors is safe). A combined extension that bundles both plugins is
self-contained and idempotent against the host's own ids. The extension's package
`name` (not its folder) is the marketplace id used in `extensionPack`.

## Phase 7 — Presets

Add the feature to `preset-markdown-it`, `preset-remark` and `preset-satteri` under one camelCase option key (`boolean | <Name>Options`), in plugin order, plus hast handlers for remark if any, and `@import` its stylesheet in each preset's `styles.css`. Add a sample input and marker to the feature table in `tests/presets/features.ts`. The full-suite test there runs every feature's shared fixtures through all the plugins at once and requires the engines to agree; composition bugs no per-feature test can see turn up here, so fix them rather than exclude the cases. A plugin that needs the filesystem or async processing stays out of the presets (like `inline-svg`).

Then re-run the benchmark, since the Benchmarks page has a row for every feature in `tests/presets/features.ts`: build the packages, run `node scripts/benchmark.mjs` (about twenty minutes, best on a machine doing nothing else), and commit `docs/src/data/benchmarks.json` together with the page it regenerates, `docs/public/guide/introduction/benchmarks.md`. Replace the whole file in that one run; never edit it by hand. `tests/benchmarks/` fails until the new feature has its row. If the new row changes what the page's "Which engine should I pick?" section says, update that prose too.

## Phase 8 — Publishing

New packages start at `version: 0.0.0` and need a **bump file** to get a first
release via CI. Add a changeset-style file under `.bumpy/<slug>.md`:

```md
---
"@mirrordown/remd-<name>": minor
"@mirrordown/mdit-<name>": minor
"@mirrordown/sat-<name>": minor
---

One-line changelog description of the new plugin set.
```

Use `minor` for a first `0.1.0` release (matches the suite), `patch` for the pack
entry (`"markdown-preview-extended-syntax": patch`) and small metadata fixes. One
file per logical change; the description becomes the changelog entry for every
package listed. The `bumpy` "Version packages" CI job consumes these to bump
versions, write `CHANGELOG.md`, and trigger publish — so the working branch just
needs the bump files committed, not the version bumps themselves.

New package names must be claimed on npm and JSR before their first publish. Tell the user which, and give one command per package and registry with the name spelled out: `npx fledgling add @mirrordown/<pkg> --yes` and `npx fledgling jsr @mirrordown/<pkg> --yes` (SPEC §9.3). **Never give the no-name form**: it selects every non-private workspace package, including the VS Code extensions, and once published 19 of them to npm.

## Quality gates (all must pass)

- Packages built, then `vp check` clean; `vp test` green; `mdit` ≡ `remd` ≡ `sat` on every shared fixture.
- The feature is in all three presets; the `tests/presets` full-suite test passes.
- Benchmark re-run after the feature is in the presets and `tests/presets/features.ts`; `docs/src/data/benchmarks.json` and the Benchmarks page committed, `tests/benchmarks` green.
- Fixtures cover edge cases, GFM vs CommonMark, combinations, and plugin compat;
  invariants are fixture cases.
- JSR dry-run: no slow types. Strict-flag `tsc` clean per package.
- Guide page exists; READMEs regenerated from it.
- Extension builds/packages and is in the pack.

Work the phases in order, checkpoint after each, and keep the three plugins in lockstep throughout.
