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
const ARROW = `<span class="markdown-data-arrow" data-arrow="up" role="img" aria-label="higher is better">⬆️</span>`;
const BEST = `<span class="markdown-data-best"> (best)</span>`;
const LEGEND = `<div class="markdown-data-table-legend" aria-hidden="true"><span class="markdown-data-key">Worse <span class="markdown-data-ramp" data-ramp="sequential"></span> Better</span><span class="markdown-data-key"><span class="markdown-data-swatch" data-swatch="best"></span> best</span></div>`;
const table = (
  open = `<table>`,
  b = `<td data-numeric="" data-value="2" data-scale="sequential" data-step="15" data-best="">2${BEST}</td>`
) =>
  `<div class="markdown-data-table"><div class="markdown-data-table-scroll" role="region" tabindex="0" aria-label="Data table">${open}<thead><tr><th>Name</th><th data-numeric="">Score ${ARROW}</th></tr></thead><tbody><tr><td>a</td><td data-numeric="" data-value="1" data-scale="sequential" data-step="0">1</td></tr><tr><td>b</td>${b}</tr></tbody></table></div>${LEGEND}</div>`;

// Attribute blocks are read before the table is: a block's class and id stay on the <table>, inside the frame, and a block on a cell leaves the cell's text, so the cell is still a number.
describe(`data-tables + attrs`, () => {
  const rendered = withOnly(`attrs`);
  it.each(rendered)(
    `$engine: the table keeps the block's attributes inside the frame`,
    ({ render }) => {
      expect(render(`${TABLE}\n\n{.wide #scores}`)).toBe(
        table(`<table class="wide" id="scores">`)
      );
    }
  );

  it.each(rendered)(
    `$engine: a cell's block leaves its number`,
    ({ render }) => {
      expect(render(TABLE.replace(`| b | 2 |`, `| b | 2 {.x} |`))).toBe(
        table(
          `<table>`,
          `<td class="x" data-numeric="" data-value="2" data-scale="sequential" data-step="15" data-best="">2${BEST}</td>`
        )
      );
    }
  );
});

// A caption puts the table in a figure; the frame goes inside it, around the table alone, so the caption stays the figure's.
describe(`data-tables + caption`, () => {
  it.each(withOnly(`caption`))(`$engine`, ({ render }) => {
    expect(render(`${TABLE}\n~: Scores`)).toBe(
      `<figure class="markdown-caption">${table()}<figcaption>Scores</figcaption></figure>`
    );
  });
});

// A tab panel's body is written as a quote, and the table in it is a table like any other.
describe(`data-tables + tabs`, () => {
  it.each(withOnly(`tabs`))(`$engine`, ({ render }) => {
    const html = render(`% One\n${TABLE.replaceAll(/^/gm, `> `)}\n% Two\n> b`);
    expect(html).toContain(
      `<section class="markdown-tabs-panel" aria-label="One">${table()}</section>`
    );
  });
});
