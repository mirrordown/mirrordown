// The manifest a package goes to npm with. In the repository every entry of `exports` starts with a `development` condition that points at the TypeScript source, so that the tests and the type check read a workspace package without a build. Only `dist` is published, and `development` is not a private name: Vite sets it for every import it resolves itself outside a production build. With the condition left in, `import "@mirrordown/remd-copy-code/client"` in a page fails in a dev server ("Failed to resolve import") and works in the build, and Node fails the same way under `--conditions=development`. So the published manifest leaves the condition out.

/**
 * @param {unknown} target One entry of `exports`: a path, a list of fallbacks, or conditions that hold either.
 * @returns {unknown}
 */
const withoutDevelopment = (target) => {
  if (Array.isArray(target)) return target.map(withoutDevelopment);
  if (target === null || typeof target !== "object") return target;
  return Object.fromEntries(
    Object.entries(target)
      .filter(([condition]) => condition !== "development")
      .map(([condition, value]) => [condition, withoutDevelopment(value)])
  );
};

/**
 * @template {Record<string, unknown>} T
 * @param {T} manifest The `package.json` as it is in the repository.
 * @returns {T}
 */
export const publishedManifest = (manifest) =>
  manifest.exports === undefined
    ? manifest
    : { ...manifest, exports: withoutDevelopment(manifest.exports) };
