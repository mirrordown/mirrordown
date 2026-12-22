import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { apca, inGamut, made, oklch } from "./color.js";

// The owner's contrast decision, written down: on the default surface, a number on its fill reaches Lc 75 in light and Lc 68 in dark, the palest fill stands Lc 15 off the surface, a best value's outline stands Lc 45 off its fill, and no color leaves sRGB, for every hue a site's palette could hold, gray included. The constants are read from the stylesheet itself, so moving one past where it was solved fails here.
const css = readFileSync(
  join(
    import.meta.dirname,
    `../../packages/mdit-data-tables/src/data-tables.css`
  ),
  `utf8`
);
const flat = css.replaceAll(/\s+/gu, ` `);

const FLOORS = { light: 75, dark: 68 } as const;
const FAINT = 15;
const RING = 45;

type Scheme = keyof typeof FLOORS;

const constant = (scheme: Scheme, name: string): number => {
  const match = new RegExp(
    `--_data-tables-${scheme}-${name}: ([\\d.]+);`,
    `u`
  ).exec(flat);
  if (!match?.[1]) throw new Error(`no --_data-tables-${scheme}-${name}`);
  return Number(match[1]);
};

const surfaces = (() => {
  const number = `([\\d.]+)`;
  const color = `oklch\\(${number}% ${number} ${number}\\)`;
  const match = new RegExp(
    `--_data-tables-surface: light-dark\\( ?${color}, ${color} ?\\);`,
    `u`
  ).exec(flat);
  if (!match) throw new Error(`no default surface`);
  const [, ...values] = match.map(Number);
  const [L1 = 0, C1 = 0, h1 = 0, L2 = 0, C2 = 0, h2 = 0] = values;
  return { light: oklch(L1 / 100, C1, h1), dark: oklch(L2 / 100, C2, h2) };
})();

// Every place a cell can stand along its scale: step / 15 on a sequential scale, |step − 7| / 7 on a diverging one (step 7, the baseline, has no fill).
const PLACES = [
  ...new Set([
    ...Array.from({ length: 16 }, (_, step) => step / 15),
    ...Array.from({ length: 7 }, (_, step) => (step + 1) / 7)
  ])
];
const HUES = Array.from({ length: 360 }, (_, hue) => hue);
// A token's oklch chroma: gray, faint (under every cap once multiplied by 4), and full.
const TOKENS = { gray: 0, faint: 0.01, full: 0.4 } as const;

// The three colors the stylesheet makes from a token, as its rules spell them.
const colors = (scheme: Scheme, chroma: number, hue: number, t: number) => {
  const k = (name: string): number => constant(scheme, name);
  const along = (name: string): number =>
    k(`${name}-faint`) + (k(`${name}-strong`) - k(`${name}-faint`)) * t;
  const capped = (cap: number): number => Math.min(chroma * 4, cap);
  const inkCap =
    scheme === `light`
      ? k(`ink-chroma`) +
        k(`ink-bump`) *
          Math.max(0, Math.cos(((hue - k(`ink-peak`)) * Math.PI) / 180))
      : k(`ink-chroma`);
  return {
    fill: made(along(`soft`), capped(along(`chroma`)), hue, along(`star`)),
    ink: made(k(`ink-soft`), capped(inkCap), hue, k(`ink-star`)),
    ring: made(k(`ring-soft`), capped(k(`ring-chroma`)), hue, k(`ring-star`))
  };
};

// The lowest contrasts over every place, hue and token, and whether any color left sRGB.
const measure = (scheme: Scheme) => {
  const lowest = { number: Infinity, faint: Infinity, ring: Infinity };
  const outside: string[] = [];
  for (const t of PLACES) {
    for (const hue of HUES) {
      for (const [token, chroma] of Object.entries(TOKENS)) {
        const { fill, ink, ring } = colors(scheme, chroma, hue, t);
        for (const [name, color] of Object.entries({ fill, ink, ring })) {
          if (!inGamut(color)) outside.push(`${name} ${token} ${hue} ${t}`);
        }
        lowest.number = Math.min(lowest.number, Math.abs(apca(ink, fill)));
        lowest.faint = Math.min(
          lowest.faint,
          Math.abs(apca(fill, surfaces[scheme]))
        );
        lowest.ring = Math.min(lowest.ring, Math.abs(apca(ring, fill)));
      }
    }
  }
  return { lowest, outside };
};

describe.each([`light`, `dark`] as const)(`the %s scheme`, (scheme) => {
  const { lowest, outside } = measure(scheme);

  it(`keeps every fill, number and outline inside sRGB`, () => {
    expect(outside).toStrictEqual([]);
  });

  it(`gives a number on its fill Lc ${FLOORS[scheme]} or more`, () => {
    expect(lowest.number).toBeGreaterThanOrEqual(FLOORS[scheme]);
  });

  it(`sets the palest fill Lc ${FAINT} or more off the default surface`, () => {
    expect(lowest.faint).toBeGreaterThanOrEqual(FAINT);
  });

  it(`sets a best value's outline Lc ${RING} or more off its fill`, () => {
    expect(lowest.ring).toBeGreaterThanOrEqual(RING);
  });
});

const tight = (text: string): string => text.replaceAll(/\s+/gu, ``);

// The measure above models the stylesheet's rules; it holds only while the rules are the ones it models.
describe(`the rules the measure models`, () => {
  it.each([
    `lch(from oklch(from var(--_data-tables-base) calc(var(--_data-tables-light-soft-faint) + (var(--_data-tables-light-soft-strong) - var(--_data-tables-light-soft-faint)) * var(--_data-tables-t)) min( c * 4, calc( var(--_data-tables-light-chroma-faint) + (var(--_data-tables-light-chroma-strong) - var(--_data-tables-light-chroma-faint)) * var(--_data-tables-t) ) ) h) calc( var(--_data-tables-light-star-faint) + (var(--_data-tables-light-star-strong) - var(--_data-tables-light-star-faint)) * var(--_data-tables-t) ) c h)`,
    `min( c * 4, calc( var(--_data-tables-light-ink-chroma) + var(--_data-tables-light-ink-bump) * max(0, cos(h * 1deg - var(--_data-tables-light-ink-peak) * 1deg)) ) )`,
    `lch(from oklch(from var(--_data-tables-base) var(--_data-tables-dark-ink-soft) min(c * 4, var(--_data-tables-dark-ink-chroma)) h) var(--_data-tables-dark-ink-star) c h)`,
    `lch(from oklch(from var(--_data-tables-base) var(--_data-tables-light-ring-soft) min(c * 4, var(--_data-tables-light-ring-chroma)) h) var(--_data-tables-light-ring-star) c h)`
  ])(`the stylesheet spells %s`, (rule) => {
    expect(tight(flat)).toContain(tight(rule));
  });
});
