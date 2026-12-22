import { describe, expect, it } from "vite-plus/test";
import {
  dataLegend,
  dataTablesLabels,
  findDataArrow,
  readDataNumber,
  readDataTable,
  type DataArrow,
  type DataTableInput
} from "../../packages/core/src";

// A table as the engines hand it over: the header's arrows, then each body row's arrow and cells.
const table = (
  head: (DataArrow | undefined)[],
  ...rows: [DataArrow | undefined, ...string[]][]
): DataTableInput => ({
  head,
  body: rows.map(([arrow, ...cells]) => ({ arrow, cells }))
});

// Each body row's steps, `-` for a cell left uncolored and `*` after a best cell, so a case reads like the table it colors.
const steps = (input: DataTableInput): string[] | undefined =>
  readDataTable(input)?.body.map((row) =>
    row.cells
      .map((cell) =>
        cell ? `${cell.scale[0]}${cell.step}${cell.best ? `*` : ``}` : `-`
      )
      .join(` `)
  );

describe(`findDataArrow`, () => {
  // Authors type whichever their keyboard or emoji picker gives them, and emoji pickers add the variation selector, which belongs inside the wrapped arrow.
  it.each([
    [`⬆️`, `up`, 2],
    [`⬆`, `up`, 1],
    [`↑`, `up`, 1],
    [`⬇️`, `down`, 2],
    [`⬇`, `down`, 1],
    [`↓`, `down`, 1],
    [`↕️`, `neutral`, 2],
    [`↕`, `neutral`, 1]
  ])(`reads %s as %s`, (arrow, direction, length) => {
    expect(findDataArrow(`Time ${arrow} (s)`)).toStrictEqual({
      index: 5,
      length,
      arrow: direction
    });
  });

  // Only the first arrow counts, so a header can mention another direction after its own.
  it(`takes the first arrow`, () => {
    expect(findDataArrow(`a ⬇️ b ⬆️`)?.arrow).toBe(`down`);
  });

  // Other arrows (→, ⬅️) say nothing about better or worse.
  it(`ignores other arrows`, () => {
    expect(findDataArrow(`→ ⬅️ ↗`)).toBeUndefined();
  });
});

describe(`readDataNumber`, () => {
  // The value is in the family's base unit, so 1.5 kB and 900 B compare as sizes.
  it.each([
    [`42`, 42, `number`, false],
    [`1,234.5`, 1234.5, `number`, false],
    [`11.7M`, 11_700_000, `number`, false],
    [`3 K`, 3000, `number`, false],
    [`2.5x`, 2.5, `ratio`, false],
    [`0.4×`, 0.4, `ratio`, false],
    [`85%`, 85, `percent`, false],
    [`+12%`, 12, `percent`, true],
    [`-3`, -3, `number`, true],
    [`− 41%`, -41, `percent`, true],
    [`120ms`, 0.12, `time`, false],
    [`5 µs`, 5e-6, `time`, false],
    [`5us`, 5e-6, `time`, false],
    // The Greek letter mu, which looks the same as the micro sign and is what text normalization turns it into.
    [`5 \u03BCs`, 5e-6, `time`, false],
    [`30ns`, 30e-9, `time`, false],
    [`0.39s`, 0.39, `time`, false],
    [`4.2 MB`, 4_200_000, `size`, false],
    [`1 GB`, 1e9, `size`, false],
    [`3 kB`, 3000, `size`, false],
    [`3 KB`, 3000, `size`, false],
    [`512 B`, 512, `size`, false],
    [`  7  `, 7, `number`, false]
  ])(`reads %s`, (text, value, family, signed) => {
    const number = readDataNumber(text);
    expect(number?.value).toBeCloseTo(value, 12);
    expect(number?.family).toBe(family);
    expect(number?.signed).toBe(signed);
  });

  // Missing-value marks, words, and units outside the list are text: guessing at them would color a cell the author did not mean as a number. Units are case-sensitive, so `5 mb` is not a size. Commas only separate groups of three, so `1,5` (a decimal comma) is not read as 15.
  it.each([
    ``,
    `—`,
    `–`,
    `-`,
    `n/a`,
    `N/A`,
    `fast`,
    `5 mb`,
    `5X`,
    `12 kg`,
    `1,5`,
    `1,23,456`,
    `.5`,
    `1.`,
    `1e3`,
    `++1`,
    `1 2`,
    `v1.2`,
    `✅ 125`
  ])(`leaves %j as text`, (text) => {
    expect(readDataNumber(text)).toBeUndefined();
  });

  // A number the hostile table writes in a cell must not reach an inherited key of a lookup object.
  it(`reads no unit from an object's keys`, () => {
    expect(readDataNumber(`1 constructor`)).toBeUndefined();
    expect(readDataNumber(`1 __proto__`)).toBeUndefined();
  });
});

describe(`readDataTable`, () => {
  // Without an arrow nothing is read, so a plain table stays byte for byte as it was.
  it(`colors nothing without an arrow`, () => {
    expect(
      readDataTable(table([undefined, undefined], [undefined, `a`, `1`]))
    ).toBeUndefined();
  });

  describe(`the four scale rules`, () => {
    // Ratios above zero diverge around 1× on a log scale, so 0.5× and 2× sit equally far from the middle, on opposite sides.
    it(`ratios diverge around 1×, on a log scale`, () => {
      expect(
        steps(
          table(
            [undefined, `up`],
            [undefined, `a`, `0.5x`],
            [undefined, `b`, `1x`],
            [undefined, `c`, `2x`]
          )
        )
      ).toStrictEqual([`- d0`, `- d7`, `- d14`]);
    });

    // A ratio of zero has no logarithm, so the ratio rule does not apply; with no sign it is sequential.
    it(`ratios with a zero are sequential`, () => {
      expect(
        steps(
          table(
            [undefined, `up`],
            [undefined, `a`, `0x`],
            [undefined, `b`, `2x`]
          )
        )
      ).toStrictEqual([`- s0`, `- s15*`]);
    });

    // A sign says the value is a change, so the scale centres on no change; ⬇️ turns a fall into the good end.
    it(`signed values diverge around 0`, () => {
      expect(
        steps(
          table(
            [undefined, `down`],
            [undefined, `a`, `−10%`],
            [undefined, `b`, `+5%`],
            [undefined, `c`, `0%`]
          )
        )
      ).toStrictEqual([`- d14`, `- d4`, `- d7`]);
    });

    // A negative value without any sign written elsewhere (a correlation table) is still a value around 0.
    it(`a negative value is enough`, () => {
      expect(
        steps(
          table(
            [`neutral`, undefined, undefined],
            [undefined, `a`, `1.00`, `−0.5`]
          )
        )
      ).toStrictEqual([`- d14 d4`]);
    });

    // Vocs' benchmark table: each time against its row's first, so a row of faster and slower runs reads around the reference, which lands on the middle.
    it(`a whole-table scope of times compares each with its row's first`, () => {
      expect(
        steps(
          table(
            [`down`, undefined, undefined, undefined],
            [undefined, `a`, `1s`, `2s`, `500ms`],
            [undefined, `b`, `10ms`, `40ms`, `—`]
          )
        )
      ).toStrictEqual([`- d7 d4 d11`, `- d7 d0 -`]);
    });

    // A zero has no logarithm: the cell, or a whole row whose reference is zero, stays uncolored.
    it(`leaves a zero, and a row with a zero reference, uncolored`, () => {
      expect(
        steps(
          table(
            [`down`, undefined, undefined],
            [undefined, `a`, `1 MB`, `0 B`],
            [undefined, `b`, `0 B`, `2 MB`],
            [undefined, `c`, `1 MB`, `2 MB`]
          )
        )
      ).toStrictEqual([`- d7 -`, `- - -`, `- d7 d0`]);
    });

    // The comparison with the row's first needs a direction, and only the whole table has rows to compare along: ↕️ or a column of times is sequential.
    it(`times under ↕️ or in a column are sequential`, () => {
      expect(
        steps(
          table([`neutral`, undefined, undefined], [undefined, `a`, `1s`, `3s`])
        )
      ).toStrictEqual([`- s0 s15`]);
      expect(
        steps(
          table(
            [undefined, `down`],
            [undefined, `a`, `1s`],
            [undefined, `b`, `3s`]
          )
        )
      ).toStrictEqual([`- s15*`, `- s0`]);
    });

    // Sequential over the scope's range; ⬇️ flips it, so darker always means better when there is a direction, and the best is marked for readers who cannot tell the colors apart.
    it(`magnitudes are sequential, flipped by ⬇️`, () => {
      expect(
        steps(
          table(
            [undefined, `up`, `down`],
            [undefined, `a`, `1`, `1`],
            [undefined, `b`, `2`, `2`],
            [undefined, `c`, `3`, `3`]
          )
        )
      ).toStrictEqual([`- s0 s15*`, `- s8 s7`, `- s15* s0`]);
    });

    // With no better end there is nothing to flip toward and no best to mark: the steps run from the lowest value to the highest.
    it(`magnitudes under ↕️ run from low to high, with no best`, () => {
      expect(
        steps(
          table(
            [undefined, `neutral`],
            [undefined, `a`, `1`],
            [undefined, `b`, `2`],
            [undefined, `c`, `3`]
          )
        )
      ).toStrictEqual([`- s0`, `- s8`, `- s15`]);
    });

    // A share is read against the whole: 90% is near the top whatever the other cells say.
    it(`unsigned percentages run from 0 to 100`, () => {
      expect(
        steps(
          table(
            [undefined, `up`],
            [undefined, `a`, `90%`],
            [undefined, `b`, `95%`],
            [undefined, `c`, `120%`]
          )
        )
      ).toStrictEqual([`- s14`, `- s14`, `- s15*`]);
    });

    // All-equal values carry no comparison, so nothing is colored and no best is claimed; percentages still sit on their 0 to 100 scale.
    it(`all-equal values color nothing, except percentages`, () => {
      expect(
        readDataTable(
          table([undefined, `up`], [undefined, `a`, `5`], [undefined, `b`, `5`])
        )
      ).toBeUndefined();
      expect(
        steps(
          table(
            [undefined, `up`],
            [undefined, `a`, `50%`],
            [undefined, `b`, `50%`]
          )
        )
      ).toStrictEqual([`- s8`, `- s8`]);
    });

    // Ties for the best are all best: none of them is better than another.
    it(`marks every tie for the best`, () => {
      expect(
        steps(
          table(
            [undefined, `down`],
            [undefined, `a`, `2`],
            [undefined, `b`, `1`],
            [undefined, `c`, `1`]
          )
        )
      ).toStrictEqual([`- s0`, `- s15*`, `- s15*`]);
    });

    // One number has nothing to be best against.
    it(`marks no best for a single number`, () => {
      expect(
        steps(table([undefined, `up`], [undefined, `a`, `10%`]))
      ).toStrictEqual([`- s2`]);
    });

    // Diverging scales show better or worse by side, so no cell is singled out.
    it(`marks no best on a diverging scale`, () => {
      expect(
        steps(
          table(
            [undefined, `up`],
            [undefined, `a`, `+1`],
            [undefined, `b`, `+2`]
          )
        )
      ).toStrictEqual([`- d11`, `- d14`]);
    });
  });

  describe(`scopes`, () => {
    // Units of different families can't share a scale, so the scope colors nothing and its arrow stays text.
    it(`a scope of mixed families colors nothing`, () => {
      expect(
        readDataTable(
          table(
            [undefined, `up`],
            [undefined, `a`, `5 MB`],
            [undefined, `b`, `3s`]
          )
        )
      ).toBeUndefined();
    });

    // Each cell belongs to one scope, the narrowest whose arrow covers it: its column's, else its row's, else the table's. Each scope is read from its own cells alone, so the three scales here don't bend one another.
    it(`a cell belongs to its narrowest scope`, () => {
      const read = readDataTable(
        table(
          [`up`, undefined, undefined, `down`],
          [undefined, `a`, `0`, `4`, `5`],
          [`down`, `b`, `5`, `7`, `9`],
          [undefined, `c`, `10`, `6`, `10`]
        )
      );
      expect(
        read?.body.map((row) =>
          row.cells
            .map((cell) => (cell ? `${cell.step}${cell.best ? `*` : ``}` : `-`))
            .join(` `)
        )
      ).toStrictEqual([`- 0 6 15*`, `- 15* 0 3`, `- 15* 9 0`]);
      expect(read?.head).toStrictEqual([true, false, false, true]);
      expect(read?.body.map((row) => row.arrow)).toStrictEqual([
        false,
        true,
        false
      ]);
    });

    // A benchmark table with one column in another unit: the column's own arrow takes it out of the table's scope, so the times are still compared with one another. Were the table to read every cell it covers, the mixed units would leave all of it uncolored. The sizes are read over their range, so the times are too, not against each row's first: one table, one ramp.
    it(`a column with its own arrow takes no part in the table's scale`, () => {
      expect(
        steps(
          table(
            [`down`, undefined, undefined, `down`],
            [undefined, `a`, `1s`, `2s`, `5 MB`],
            [undefined, `b`, `2s`, `1s`, `3 MB`]
          )
        )
      ).toStrictEqual([`- s15* s0 s0`, `- s0 s15* s15*`]);
    });

    // The author gave the column its own direction, so the table's colors would contradict it: a column whose values are all equal stays uncolored rather than taking the table's. The table's best is the best of the cells it does color, never a value hidden in the column.
    it(`a narrower scope that colors nothing still takes its cells`, () => {
      expect(
        steps(
          table(
            [`up`, `down`, undefined],
            [undefined, `a`, `5`, `1`],
            [undefined, `b`, `5`, `2`]
          )
        )
      ).toStrictEqual([`- - s0`, `- - s15*`]);
    });

    // An arrow is wrapped only when its scope colored a cell, so its label never claims a scale the page doesn't show.
    it(`leaves the arrow of a scope that colored nothing unwrapped`, () => {
      const read = readDataTable(
        table(
          [`up`, `down`, `up`],
          [undefined, `a`, `1`, `x`],
          [undefined, `b`, `2`, `y`]
        )
      );
      expect(read?.head).toStrictEqual([false, true, false]);
    });

    // A row's first cell holds its name: no scope covers it, whatever it says.
    it(`never colors the first column`, () => {
      expect(
        steps(
          table([`up`, undefined], [undefined, `1`, `1`], [undefined, `2`, `2`])
        )
      ).toStrictEqual([`- s0`, `- s15*`]);
    });

    // A row padded short or long by its engine still lines up by column.
    it(`reads ragged rows by column`, () => {
      expect(
        steps(
          table(
            [undefined, `up`, `up`],
            [undefined, `a`, `1`],
            [undefined, `b`, `2`, `3`, `4`]
          )
        )
      ).toStrictEqual([`- s0`, `- s15* - -`]);
    });
  });
});

describe(`what readDataTable reads besides colors`, () => {
  // The stylesheet gives each kind of scale its own palette, so a scale with no better end must say so: under ↕️ the kind ends in -neutral.
  it.each([
    [`neutral`, `1`, `2`, `sequential-neutral`],
    [`neutral`, `+1`, `−1`, `diverging-neutral`],
    [`up`, `1`, `2`, `sequential`],
    [`up`, `+1`, `−1`, `diverging`]
  ] as const)(
    `names the kind of scale: %s over %s and %s is %s`,
    (arrow, first, second, scale) => {
      const read = readDataTable(
        table(
          [undefined, arrow],
          [undefined, `a`, first],
          [undefined, `b`, second]
        )
      );
      expect(read?.body[0]?.cells[1]?.scale).toBe(scale);
    }
  );

  // The sort script orders numbers by what they mean, not how they're written: 5 ms comes before 2 s. Every number in the body has its value, the first column's included.
  it(`gives every number its value in its family's base unit`, () => {
    const read = readDataTable(
      table(
        [undefined, `down`, undefined],
        [undefined, `2024`, `5 ms`, `n/a`],
        [undefined, `2025`, `2 s`, `1.5K`]
      )
    );
    expect(read?.body.map((row) => row.values)).toStrictEqual([
      [2024, 0.005, undefined],
      [2025, 2, 1500]
    ]);
  });

  // A column is right-aligned as numbers only when everything in it is a number or a gap: one word of text makes it a column of text. The first column holds the rows' names and never is.
  it(`marks the columns of numbers, and the gaps in them`, () => {
    const read = readDataTable(
      table(
        [undefined, `up`, undefined, undefined, undefined, undefined],
        [undefined, `1`, `1`, `1`, `1`, `—`, `x`],
        [undefined, `2`, `2`, `–`, `N/A`, ``, `2`],
        [undefined, `3`, `3`, `-`, `3`, `—`, `3`]
      )
    );
    expect(read?.numeric).toStrictEqual([
      false,
      true,
      true,
      true,
      false,
      false
    ]);
    expect(read?.body.map((row) => row.missing)).toStrictEqual([
      [false, false, false, false, false, false],
      [false, false, true, true, false, false],
      [false, false, true, false, false, false]
    ]);
  });

  // The author's alignment wins over the stylesheet's, so an aligned column is not marked numeric; its gaps are still gaps, and its numbers still sort by value.
  it(`leaves an aligned column's alignment to the author`, () => {
    const read = readDataTable({
      ...table(
        [undefined, `up`, undefined],
        [undefined, `a`, `1`, `—`],
        [undefined, `b`, `2`, `2`]
      ),
      aligned: [false, true, false]
    });
    expect(read?.numeric).toStrictEqual([false, false, true]);
    expect(read?.body[0]?.missing).toStrictEqual([false, false, true]);
    expect(read?.body[1]?.values).toStrictEqual([undefined, 2, 2]);
  });

  // The legend explains only what the table shows, each thing once, in a fixed order so every table's legend reads alike: its ramp, then the swatches.
  it(`lists the legend keys the table uses, in order`, () => {
    expect(
      readDataTable(
        table(
          [undefined, `down`],
          [undefined, `a`, `1x`],
          [undefined, `b`, `2x`],
          [undefined, `c`, `—`]
        )
      )?.legend
    ).toStrictEqual([`diverging`, `baseline`, `missing`]);
    expect(
      readDataTable(
        table(
          [undefined, `up`],
          [undefined, `a`, `1`],
          [undefined, `b`, `2`],
          [undefined, `c`, `—`]
        )
      )?.legend
    ).toStrictEqual([`sequential`, `best`, `missing`]);
  });

  // Times where lower is better read as faster and slower, the words a benchmark's reader uses; other diverging scales read as better and worse.
  it(`keys a diverging scale of times where lower is better apart`, () => {
    expect(
      readDataTable(table([`down`, undefined], [undefined, `a`, `1s`, `2s`]))
        ?.legend
    ).toStrictEqual([`diverging-time`, `baseline`]);
    expect(
      readDataTable(table([`up`, undefined], [undefined, `a`, `1s`, `2s`]))
        ?.legend
    ).toStrictEqual([`diverging`, `baseline`]);
  });
});

// The ramps in a table's legend.
const ramps = (input: DataTableInput): string[] =>
  (readDataTable(input)?.legend ?? []).filter(
    (key) => key.startsWith(`sequential`) || key.startsWith(`diverging`)
  );

// A reader learns a table's colors from its legend. Two ramps in one table mean two legends to hold in mind and a color that says "worse" in one row and "better" in the next, so a table whose scopes would take different ramps gives them all the plainest one any of them needs.
describe(`one ramp to a table`, () => {
  // A summary table: a row of times above a row of ratios. Alone the ratios would diverge around 1×, on a second ramp.
  it(`reads every scope over its own range when only some would diverge`, () => {
    const input = table(
      [undefined, undefined, undefined, undefined],
      [`down`, `Time`, `20 ms`, `300 ms`, `4 ms`],
      [`down`, `Against the first`, `1x`, `15x`, `0.2x`]
    );
    expect(steps(input)).toStrictEqual([`- s14 s0 s15*`, `- s14 s0 s15*`]);
    expect(ramps(input)).toStrictEqual([`sequential`]);
  });

  // The whole table's times against each row's first are a diverging scale too, and give way the same.
  it(`reads a benchmark table's times over their range beside a sequential column`, () => {
    const input = table(
      [`down`, undefined, undefined, `up`],
      [undefined, `a`, `1s`, `4s`, `10`],
      [undefined, `b`, `2s`, `3s`, `20`]
    );
    expect(steps(input)).toStrictEqual([`- s15* s0 s0`, `- s10 s5 s15*`]);
    expect(ramps(input)).toStrictEqual([`sequential`]);
  });

  // Darker cannot mean "better" in one column and only "higher" in the next. A column with no better end has none to give, so the columns that have one give theirs up: steps run from low to high everywhere. The best value is still marked, which needs no ramp.
  it(`runs every scope from low to high when only some have a better end`, () => {
    const input = table(
      [undefined, `down`, `neutral`],
      [undefined, `a`, `1 ms`, `10`],
      [undefined, `b`, `2 ms`, `30`],
      [undefined, `c`, `3 ms`, `20`]
    );
    expect(steps(input)).toStrictEqual([`- s0* s0`, `- s8 s15`, `- s15 s8`]);
    expect(ramps(input)).toStrictEqual([`sequential-neutral`]);
  });

  // Both rules at once: ratios, signed changes, scores and counts, with and without a better end.
  it(`takes the plainest ramp of all when the scopes differ both ways`, () => {
    const input = table(
      [undefined, `down`, `neutral`, `up`, `neutral`],
      [undefined, `a`, `1x`, `+1`, `1`, `10`],
      [undefined, `b`, `2x`, `−1`, `2`, `20`]
    );
    expect(ramps(input)).toStrictEqual([`sequential-neutral`]);
  });

  // Scopes that agree keep what they have: nothing is flattened that did not need to be.
  it(`leaves scopes of one kind as they are`, () => {
    const input = table(
      [undefined, `down`, `up`],
      [undefined, `a`, `1x`, `+5%`],
      [undefined, `b`, `2x`, `−5%`]
    );
    expect(steps(input)).toStrictEqual([`- d7 d14`, `- d0 d0`]);
    expect(ramps(input)).toStrictEqual([`diverging`]);
  });

  // "Faster" and "slower" are the words for times; a ratio beside them is neither, so the one ramp reads as better and worse.
  it(`keys times beside other diverging numbers as better and worse`, () => {
    expect(
      ramps(
        table(
          [`down`, undefined, undefined, `down`],
          [undefined, `a`, `1s`, `2s`, `2x`],
          [undefined, `b`, `2s`, `1s`, `0.5x`]
        )
      )
    ).toStrictEqual([`diverging`]);
  });
});

describe(`dataLegend`, () => {
  // The engines only serialize: the words, their spacing and which ramp or swatch goes where are decided here, once.
  it(`writes each key from the labels`, () => {
    const labels = dataTablesLabels({ labels: { faster: `Vite` } });
    expect(
      dataLegend([`diverging-time`, `diverging-neutral`, `missing`], labels)
    ).toStrictEqual([
      [{ text: `Vite ` }, { ramp: `diverging` }, { text: ` Slower` }],
      [{ text: `Lower ` }, { ramp: `diverging-neutral` }, { text: ` Higher` }],
      [{ swatch: `missing` }, { text: ` no data` }]
    ]);
  });
});

describe(`dataTablesLabels`, () => {
  // Each label falls back on its own, so a site translating one keeps the rest.
  it(`fills in the labels not given`, () => {
    expect(
      dataTablesLabels({ labels: { best: ` (meilleur)`, missing: `vide` } })
    ).toStrictEqual({
      up: `higher is better`,
      down: `lower is better`,
      neutral: `no better or worse`,
      best: ` (meilleur)`,
      table: `Data table`,
      better: `Better`,
      worse: `Worse`,
      faster: `Faster`,
      slower: `Slower`,
      lower: `Lower`,
      higher: `Higher`,
      baseline: `baseline`,
      bestKey: `best`,
      missing: `vide`
    });
  });
});
