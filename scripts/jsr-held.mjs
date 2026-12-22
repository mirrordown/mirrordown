// Packages whose name could not be claimed on JSR: on 2026-12-22 the scope reached JSR's limit of 100 packages, and an increase is requested. Until one of them has a version there, a release leaves it off JSR, and with it every package that depends on it, since JSR rejects a publish whose `jsr:` dependency has no version to resolve to. npm is not affected.
//
// Skipping is the lesser harm: when one package's publish fails, bumpy pushes no tag for any package of that release and tries them all again on the next push.
//
// To end the hold: claim the names (`npx fledgling jsr <names> --yes`), give each of them a patch bump, and empty this list. The release that follows publishes them first and then the packages that depend on them.
export const held = [
  "@mirrordown/remd-data-tables",
  "@mirrordown/sat-data-tables"
];

/** @typedef {(url: string) => Promise<{ status: number, json: () => Promise<unknown> }>} Fetcher */

// What JSR has of a package: "missing" when the name is not there, "empty" when it is claimed and has no version, "published" when it has one, and "unknown" when JSR could not be asked.
/**
 * @param {string} name
 * @param {Fetcher} fetcher
 */
const onJsr = async (name, fetcher) => {
  const [, scope, pkg] = name.match(/^@(?<scope>[^/]+)\/(?<pkg>.+)$/) ?? [];
  try {
    const res = await fetcher(
      `https://api.jsr.io/scopes/${scope}/packages/${pkg}`
    );
    if (res.status === 404) return "missing";
    if (res.status !== 200) return "unknown";
    const { latestVersion } = /** @type {{ latestVersion?: string | null }} */ (
      await res.json()
    );
    return latestVersion ? "published" : "empty";
  } catch {
    return "unknown";
  }
};

// Why a package stays off JSR in this release, or `null` when it is to be published. An answer JSR could not give counts as no reason, so the publish runs and fails where something is wrong.
/**
 * @param {{ name: string, dependencies?: Record<string, string> }} pkg
 * @param {Fetcher} [fetcher]
 * @returns {Promise<string | null>}
 */
export const heldReason = async (
  { name, dependencies = {} },
  fetcher = fetch
) => {
  if (held.includes(name) && (await onJsr(name, fetcher)) === "missing") {
    return "its name is not claimed on JSR yet";
  }
  const waiting = Object.keys(dependencies).filter((dependency) =>
    held.includes(dependency)
  );
  const states = await Promise.all(
    waiting.map((dependency) => onJsr(dependency, fetcher))
  );
  const absent = waiting.find(
    (_, index) => states[index] === "missing" || states[index] === "empty"
  );
  return absent
    ? `it depends on ${absent}, which has no version on JSR yet`
    : null;
};
