import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { publishedManifest } from "../../scripts/published-manifest.mjs";

// A package is published with `dist` only, while in the repository each entry of `exports` starts with a `development` condition that points at `src`. Vite sets that condition for every import it resolves itself outside a production build, so with the condition left in the manifest, `import "@mirrordown/remd-copy-code/client"` in a page fails in a dev server and works in the build. Versions up to the 2026-12-26 release were published that way.
const root = join(import.meta.dirname, `..`, `..`, `packages`);

const manifests = readdirSync(root).map(
  (dir) =>
    [
      dir,
      JSON.parse(readFileSync(join(root, dir, `package.json`), `utf8`))
    ] as [string, { private?: boolean; files?: string[]; exports?: unknown }]
);

// Every path an entry of `exports` can resolve to, under any condition.
const targets = (target: unknown): string[] => {
  if (typeof target === `string`) return [target];
  if (Array.isArray(target)) return target.flatMap(targets);
  return target && typeof target === `object`
    ? Object.values(target).flatMap(targets)
    : [];
};

describe(`the manifest a package is published with`, () => {
  it.each(manifests.filter(([, manifest]) => !manifest.private))(
    `%s exports only files it publishes`,
    (_, manifest) => {
      const outside = targets(publishedManifest(manifest).exports).filter(
        (path) =>
          !(manifest.files ?? []).some((dir) => path.startsWith(`./${dir}/`))
      );

      expect(outside).toEqual([]);
    }
  );

  // The condition is what lets the tests and the type check read a workspace package's source without a build, so it must stay in the repository, and the rewrite must not change the manifest it is given.
  it(`leaves the repository's manifest as it was`, () => {
    const manifest = {
      name: `x`,
      exports: {
        ".": { development: `./src/index.ts`, import: `./dist/x.mjs` }
      }
    };
    publishedManifest(manifest);

    expect(manifest.exports[`.`].development).toBe(`./src/index.ts`);
  });

  // Node takes the first condition that matches, so the ones that stay must keep their order, and a condition nested under another is still a condition.
  it(`drops the condition at any depth and keeps the order of the rest`, () => {
    const published = publishedManifest({
      name: `x`,
      exports: {
        ".": {
          development: `./src/index.ts`,
          types: `./dist/index.d.mts`,
          import: {
            development: `./src/index.ts`,
            default: `./dist/index.mjs`
          }
        },
        "./*.css": `./dist/*.css`
      }
    });

    expect(JSON.stringify(published.exports)).toBe(
      JSON.stringify({
        ".": {
          types: `./dist/index.d.mts`,
          import: { default: `./dist/index.mjs` }
        },
        "./*.css": `./dist/*.css`
      })
    );
  });

  it(`gives a manifest with no exports back unchanged`, () => {
    expect(publishedManifest({ name: `x` })).toEqual({ name: `x` });
  });
});
