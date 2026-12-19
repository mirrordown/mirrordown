import { describe, expect, it } from "vite-plus/test";
import { satteriDataTables } from "../../packages/sat-data-tables/src";
import { engines } from "./engines.js";

const TABLE = `| Name ↕️ | a | b |\n| --- | --- | --- |\n| x | 1 | 2 |\n\n| Name | Up ⬆️ | Down ⬇️ |\n| --- | --- | --- |\n| x | 1 | 1 |\n| y | 2 | 2 |`;

// A site in another language gives its own words for the arrows and the best mark; each one not given keeps its default, and the words are text, escaped where HTML needs it, never markup or a replacement pattern.
describe(`the labels option`, () => {
  const labels = {
    up: `plus haut, mieux c'est`,
    neutral: `ni mieux ni pire`,
    best: ` (le meilleur) <b> & $&`
  };
  const rendered = engines.map(([, make]) => make({ labels })(TABLE));

  it.each(
    engines.map(([engine], index) => ({ engine, html: rendered[index] }))
  )(`$engine writes them`, ({ html }) => {
    expect(html).toContain(`aria-label="plus haut, mieux c'est">⬆️</span>`);
    expect(html).toContain(`aria-label="lower is better">⬇️</span>`);
    expect(html).toContain(
      `<span class="markdown-data-best"> (le meilleur) &lt;b> &amp; $&amp;</span>`
    );
    expect(html).toBe(rendered[0]);
  });
});

// Reading a node's children from JavaScript makes Sätteri build them, so a document that cannot hold an arrow gets no plugin at all and costs nothing. A `&` could start a character reference spelling one, so it counts.
describe(`the Sätteri plugin for a document`, () => {
  const factory = satteriDataTables();
  const context = (source: string) =>
    ({ source }) as Parameters<typeof factory>[0];

  it(`is left out when the source holds no arrow`, () => {
    expect(factory(context(`| a | b |\n| - | - |\n| 1 | 2 |`))).toBeNull();
  });

  it.each([`⬆️`, `⬆`, `↑`, `⬇`, `↓`, `↕`, `&#x2191;`])(
    `is there when the source holds %s`,
    (arrow) => {
      expect(factory(context(`| a ${arrow} |`))).not.toBeNull();
    }
  );
});
