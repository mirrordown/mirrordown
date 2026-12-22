// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference types="vite/client" />
import { afterEach, describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { dataTables } from "../../packages/mdit-data-tables/src";
import css from "../../packages/mdit-data-tables/src/data-tables.css?inline";

// How the stylesheet behaves only shows in a browser: how registered properties treat a token that isn't a color, and what is left when relative color syntax is missing.
// The stylesheet's feature test asks for both of these.
const RELATIVE = `(color: lch(from oklch(from red l min(c, 0.1) h) l c h))`;
const LIGHT_DARK = `(color: light-dark(red, red))`;

const style = document.createElement(`style`);
document.head.append(style);
const useStyles = (text: string): void => {
  style.textContent = text;
};
afterEach(() => useStyles(css));
useStyles(css);

// Two kinds of scale, so two tables: a table has one ramp, and one that held both columns would bring them to the plainest kind they share.
const TABLES = `| Name | Score ⬆️ |\n| --- | --- |\n| a | 1 |\n| b | 2 |\n| c | 3 |\n\n| Name | Change ↕️ |\n| --- | --- |\n| a | +1 |\n| b | 0 |\n| c | — |`;

const render = (declarations = ``): HTMLElement => {
  const host = document.createElement(`div`);
  host.setAttribute(`style`, `color: rgb(10, 20, 30); ${declarations}`);
  host.innerHTML = new MarkdownIt().use(dataTables).render(TABLES);
  document.body.append(host);
  if (host.querySelectorAll(`.markdown-data-table`).length !== 2) {
    throw new Error(`not two data tables`);
  }
  return host;
};
const cell = (frame: HTMLElement, selector: string): HTMLElement => {
  const found = frame.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`no ${selector}`);
  return found;
};
const fill = (target: HTMLElement): string =>
  getComputedStyle(target, `::before`).backgroundColor;
const best = `td[data-best]`;
const lowest = `td[data-scale="sequential"][data-step="0"]`;

describe(`data-tables palette tokens`, () => {
  const fallback = fill(cell(render(), lowest));

  it(`draws a fill from the default palette`, () => {
    expect(fallback).not.toBe(`rgba(0, 0, 0, 0)`);
  });

  // A site sets a palette in any notation; the fill takes that step's hue.
  it(`uses a token that is a color, in any notation`, () => {
    expect(
      fill(
        cell(
          render(`--markdown-data-tables-sequential-0: hsl(0 80% 50%)`),
          lowest
        )
      )
    ).not.toBe(fallback);
  });

  // With var() alone, a token that isn't a color would leave the cell without a fill.
  it(`ignores a token that isn't a color, keeping the default`, () => {
    expect(
      fill(
        cell(render(`--markdown-data-tables-sequential-0: notacolor`), lowest)
      )
    ).toBe(fallback);
  });

  // Each kind has a palette of its own: setting the sequential palette leaves the neutral one alone.
  it(`keeps the other kinds' palettes when one is set`, () => {
    const neutral = `td[data-scale="diverging-neutral"][data-step="14"]`;
    expect(
      fill(
        cell(
          render(`--markdown-data-tables-sequential-0: hsl(0 80% 50%)`),
          neutral
        )
      )
    ).toBe(fill(cell(render(), neutral)));
  });

  it(`ignores a frame color that isn't a color, keeping the default`, () => {
    const scroll = `.markdown-data-table-scroll`;
    const surface = getComputedStyle(cell(render(), scroll)).backgroundColor;
    expect(
      getComputedStyle(
        cell(render(`--markdown-data-tables-surface: oklch(nope)`), scroll)
      ).backgroundColor
    ).toBe(surface);
    expect(
      getComputedStyle(
        cell(render(`--markdown-data-tables-surface: rgb(1, 2, 3)`), scroll)
      ).backgroundColor
    ).toBe(`rgb(1, 2, 3)`);
  });
});

// A browser without relative color syntax can't make the fills. The table must still read: the numbers in the page's color, the best value still outlined and bold, and no ramp in the legend that would explain colors that aren't there. Simulated by making the stylesheet's own feature test fail.
describe(`data-tables without relative color syntax`, () => {
  it(`draws no fills and keeps the text readable`, () => {
    useStyles(css.replaceAll(RELATIVE, `(color: no-such-function(1))`));
    const frame = render();
    expect(fill(cell(frame, lowest))).toBe(`rgba(0, 0, 0, 0)`);
    expect(getComputedStyle(cell(frame, lowest)).color).toBe(`rgb(10, 20, 30)`);
    expect(getComputedStyle(cell(frame, best)).fontWeight).toBe(`700`);
    expect(getComputedStyle(cell(frame, best), `::before`).boxShadow).toContain(
      `rgb(10, 20, 30)`
    );
    const ramp = frame.querySelector(`.markdown-data-ramp`)?.parentElement;
    expect(ramp && getComputedStyle(ramp).display).toBe(`none`);
  });

  // The test above is only meaningful if the condition it breaks is the stylesheet's own.
  it(`breaks the stylesheet's real feature test`, () => {
    expect(
      css.match(/@supports (?:not )?\(\s*\(color: lch\(from oklch/gu)
    ).toHaveLength(2);
    expect(css.split(RELATIVE)).toHaveLength(3);
    expect(CSS.supports(`${RELATIVE} and ${LIGHT_DARK}`)).toBe(true);
  });
});
