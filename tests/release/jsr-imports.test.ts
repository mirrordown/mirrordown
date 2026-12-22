import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

// JSR publishes a package's source, and `jsr publish` rewrites each bare import in it to an `npm:` or `jsr:` specifier. It can do that only for a name it finds in the import map of `jsr.json` or in the dependencies of `package.json` (a peer dependency does not count, and neither does an `@types` package for the name). Any other name is rewritten to a relative path, `markdown-it` to `./markdown-it`, with no warning, and the dry run still succeeds: the publish fails later, on JSR, when its documentation is built. On 2026-12-22 that stopped `@mirrordown/core` 0.4.0, and with it the 93 packages that depend on it.
const root = join(import.meta.dirname, `..`, `..`, `packages`);

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(?:ts|mts|js|mjs)$/.test(entry.name) ? [path] : [];
  });

// The end of an import or export statement (`import x from "y"`, `} from "y"`, `export * from "y"`), a bare `import "y"`, and a dynamic `import("y")`. Anchored to the start of a line so that prose and strings holding the word `from` are not read as imports.
const IMPORT =
  /^\s*(?:\}|import\b|export\b)[^\n;]*?\bfrom\s+["'](?<named>[^"'\n]+)["']|^\s*import\s+["'](?<bare>[^"'\n]+)["']|\bimport\(\s*["'`](?<dynamic>[^"'`\n]+)["'`]\s*\)/gm;

const packageOf = (specifier: string) =>
  specifier
    .split(`/`)
    .slice(0, specifier.startsWith(`@`) ? 2 : 1)
    .join(`/`);

const published = readdirSync(root).filter((dir) =>
  existsSync(join(root, dir, `jsr.json`))
);

describe(`imports JSR has to resolve`, () => {
  it.each(published)(`%s maps every package it imports`, (dir) => {
    const manifest = JSON.parse(
      readFileSync(join(root, dir, `package.json`), `utf8`)
    );
    const jsr = JSON.parse(readFileSync(join(root, dir, `jsr.json`), `utf8`));
    const known = new Set([
      manifest.name,
      ...Object.keys(manifest.dependencies ?? {}),
      ...Object.keys(manifest.devDependencies ?? {}),
      ...Object.keys(jsr.imports ?? {})
    ]);

    const unmapped = new Set<string>();
    for (const file of sources(join(root, dir, `src`))) {
      for (const match of readFileSync(file, `utf8`).matchAll(IMPORT)) {
        const { named, bare, dynamic } = match.groups ?? {};
        const specifier = named ?? bare ?? dynamic ?? ``;
        if (/^(?:\.|\/|node:)/.test(specifier)) continue;
        const name = packageOf(specifier);
        if (!known.has(name)) unmapped.add(name);
      }
    }

    expect([...unmapped]).toEqual([]);
  });
});
