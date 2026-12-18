import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseFixture } from "../utils/index.js";

const dir = import.meta.dirname;
const read = (path: string): string => readFileSync(join(dir, path), `utf8`);

/** The shared fixtures: every engine renders each of them the same. `spec` holds the examples of the GFM specification's strikethrough and autolink sections, which has none for footnotes. */
export const FILES = [
  `footnotes`,
  `autolinks`,
  `strikethrough`,
  `spec`
] as const;

/** The cases of one fixture file, with their expected HTML. */
export const cases = (
  file: (typeof FILES)[number]
): Array<{ name: string; input: string; expected: string }> =>
  parseFixture(read(`fixtures/${file}.md`), read(`expected/${file}.html`));
