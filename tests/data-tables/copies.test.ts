import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";

// The three packages ship the same stylesheet and client script, each a copy of its own: a fix made in one copy alone would make the engines' pages look or behave differently.
const read = (engine: string, file: string): string =>
  readFileSync(
    join(import.meta.dirname, `../../packages/${engine}-data-tables/src`, file),
    `utf8`
  );

describe.each([`data-tables.css`, `client.ts`])(`%s`, (file) => {
  it.each([`remd`, `sat`])(`is the same in %s as in mdit`, (engine) => {
    expect(read(engine, file)).toBe(read(`mdit`, file));
  });
});
