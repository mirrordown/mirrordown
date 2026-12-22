import { describe, expect, it } from "vite-plus/test";
import { held, heldReason } from "../../scripts/jsr-held.mjs";

// What JSR answers for each package of the scope: `undefined` is a name that is not there, `null` a claimed name with no version.
const jsr =
  (packages: Record<string, string | null | undefined>) =>
  async (url: string) => {
    const name = url.slice(url.lastIndexOf(`/`) + 1);
    const latestVersion = packages[name];
    return latestVersion === undefined
      ? { status: 404, json: async () => ({}) }
      : { status: 200, json: async () => ({ latestVersion }) };
  };

const down = async (): Promise<never> => {
  throw new Error(`no network`);
};

const preset = {
  name: `@mirrordown/preset-remark`,
  dependencies: {
    "@mirrordown/remd-abbr": `^0.2.0`,
    "@mirrordown/remd-data-tables": `^0.1.0`
  }
};
const dependency = /depends on @mirrordown\/remd-data-tables/;

describe(`packages held off JSR`, () => {
  // The release runs each package's JSR publish after its npm publish. One that fails fails the whole release, which then pushes no tags, so a package that cannot be published to JSR has to be left out on purpose.
  it.each(held)(`leaves out %s while its name is not on JSR`, async (name) => {
    await expect(heldReason({ name }, jsr({}))).resolves.toMatch(/not claimed/);
  });

  // JSR rejects a publish whose `jsr:` dependency has no version to resolve to, so the presets wait with the packages they include.
  it(`leaves out a package that depends on one with no version on JSR`, async () => {
    await expect(heldReason(preset, jsr({}))).resolves.toMatch(dependency);
  });

  it(`leaves it out still when the dependency is claimed and not yet published`, async () => {
    await expect(
      heldReason(preset, jsr({ "remd-data-tables": null }))
    ).resolves.toMatch(dependency);
  });

  // The hold ends by itself: once the name is claimed the package is published, and once it has a version the packages that depend on it are.
  it(`publishes a held package once its name is claimed`, async () => {
    await expect(
      heldReason(
        { name: `@mirrordown/remd-data-tables` },
        jsr({ "remd-data-tables": null })
      )
    ).resolves.toBeNull();
  });

  it(`publishes a package once what it depends on has a version`, async () => {
    await expect(
      heldReason(preset, jsr({ "remd-data-tables": `0.1.1` }))
    ).resolves.toBeNull();
  });

  it(`holds nothing else`, async () => {
    await expect(
      heldReason(
        {
          name: `@mirrordown/remd-mark`,
          dependencies: { "@mirrordown/core": `^0.4.0` }
        },
        jsr({})
      )
    ).resolves.toBeNull();
  });

  // A skipped publish is silent in the registry, so it must never come from a guess: when JSR cannot be asked, the publish runs and fails where something is wrong.
  it.each(held)(
    `does not leave out %s when JSR cannot be asked`,
    async (name) => {
      await expect(heldReason({ name }, down)).resolves.toBeNull();
    }
  );

  it(`does not leave out a dependent when JSR cannot be asked`, async () => {
    await expect(heldReason(preset, down)).resolves.toBeNull();
  });
});
