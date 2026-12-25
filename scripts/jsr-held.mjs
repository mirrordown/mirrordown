// Packages whose name cannot be claimed on JSR yet. JSR limits how many packages a scope holds, and a name past the limit waits for an increase. Until a package listed here has a version there, a release leaves it off JSR, and with it every package that depends on it, since JSR rejects a publish whose `jsr:` dependency has no version to resolve to. npm is not affected.
//
// Skipping is the lesser harm: when one package's publish fails, bumpy pushes no tag for any package of that release and tries them all again on the next push.
//
// The list is empty while every name is claimed. It held `@mirrordown/remd-data-tables` and `@mirrordown/sat-data-tables` from 2026-12-22, when the scope reached 100 packages, until the limit was raised. To end a hold: claim the name (`npx fledgling jsr <names> --yes`), take it off this list, and give a patch bump to it and to each package that was left out with it, since a version that reached npm is not published again. The release that follows publishes it first and then the packages that depend on it.
/** @type {string[]} */
export const held = [];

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
 * @param {string[]} [names] The names held, for a test to give its own.
 * @returns {Promise<string | null>}
 */
export const heldReason = async (
  { name, dependencies = {} },
  fetcher = fetch,
  names = held
) => {
  if (names.includes(name) && (await onJsr(name, fetcher)) === "missing") {
    return "its name is not claimed on JSR yet";
  }
  const waiting = Object.keys(dependencies).filter((dependency) =>
    names.includes(dependency)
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
