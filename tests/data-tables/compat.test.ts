import { describe, expect, it } from "vite-plus/test";
import { engines } from "../presets/engines.js";
import { features } from "../presets/features.js";

// The presets with only data tables and the plugins named on, so a failure names the pair.
const withOnly = (...keys: string[]) =>
  engines.map(([engine, render]) => ({
    engine,
    render: render(
      Object.fromEntries(
        features
          .filter((feature) => ![`dataTables`, ...keys].includes(feature.key))
          .map((feature) => [feature.key, false])
      )
    )
  }));

const TABLE = `| Name | Score ⬆️ |\n| --- | --- |\n| a | 1 |\n| b | 2 |`;
const ARROW = `<span class="markdown-data-arrow" role="img" aria-label="higher is better">⬆️</span>`;
const BEST = `<span class="markdown-data-best"> (best)</span>`;
const table = (
  open: string,
  b = `<td data-scale="sequential" data-step="15" data-best="">2${BEST}</td>`
) =>
  `${open}<thead><tr><th>Name</th><th>Score ${ARROW}</th></tr></thead><tbody><tr><td>a</td><td data-scale="sequential" data-step="0">1</td></tr><tr><td>b</td>${b}</tr></tbody></table>`;

// Attribute blocks are read before the table is: a block's class comes first and the table's class joins it in one attribute, and a block on a cell leaves the cell's text, so the cell is still a number.
describe(`data-tables + attrs`, () => {
  const rendered = withOnly(`attrs`);
  it.each(rendered)(
    `$engine: the table's class follows the block's`,
    ({ render }) => {
      expect(render(`${TABLE}\n\n{.wide #scores}`)).toBe(
        table(`<table class="wide markdown-data-table" id="scores">`)
      );
    }
  );

  it.each(rendered)(
    `$engine: a cell's block leaves its number`,
    ({ render }) => {
      expect(render(TABLE.replace(`| b | 2 |`, `| b | 2 {.x} |`))).toBe(
        table(
          `<table class="markdown-data-table">`,
          `<td class="x" data-scale="sequential" data-step="15" data-best="">2${BEST}</td>`
        )
      );
    }
  );
});

// A caption puts the table in a figure; the table itself is read as ever.
describe(`data-tables + caption`, () => {
  it.each(withOnly(`caption`))(`$engine`, ({ render }) => {
    expect(render(`${TABLE}\n~: Scores`)).toBe(
      `<figure class="markdown-caption">${table(`<table class="markdown-data-table">`)}<figcaption>Scores</figcaption></figure>`
    );
  });
});

// A tab panel's body is written as a quote, and the table in it is a table like any other.
describe(`data-tables + tabs`, () => {
  it.each(withOnly(`tabs`))(`$engine`, ({ render }) => {
    const html = render(`% One\n${TABLE.replaceAll(/^/gm, `> `)}\n% Two\n> b`);
    expect(html).toContain(
      `<section class="markdown-tabs-panel" aria-label="One">${table(`<table class="markdown-data-table">`)}</section>`
    );
  });
});
