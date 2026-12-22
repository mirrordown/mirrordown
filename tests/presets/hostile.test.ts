import { describe, expect, it } from "vite-plus/test";
import { engines } from "./engines.js";
import { features } from "./features.js";
import {
  HOSTILE_TIME_LIMIT,
  comparable,
  hostileCases
} from "../utils/hostile.js";

// The inline sets that wrap text in a pair of delimiters, each with the way an author writes it and the character its scanner looks for.
const sets: readonly {
  key: (typeof features)[number][`key`];
  wrap: (text: string) => string;
  marker: string;
  // Milliseconds for each case, where the engines themselves take longer than the default allows.
  timeout?: number;
}[] = [
  { key: `del`, wrap: (text) => `--${text}--`, marker: `-` },
  { key: `ins`, wrap: (text) => `++${text}++`, marker: `+` },
  { key: `kbd`, wrap: (text) => `[[${text}]]`, marker: `[` },
  { key: `mark`, wrap: (text) => `==${text}==`, marker: `=` },
  { key: `spoiler`, wrap: (text) => `||${text}||`, marker: `|` },
  { key: `tags`, wrap: (text) => `#${text} `, marker: `#` },
  // Not a pair of delimiters: a table with an arrow over a column, the content in one of its cells beside a number, and runs of the pipes that make cells. remark by itself takes six to eight seconds on "many in a row", whose 2,000 copies run on into one table of 6,000 rows (measured without the plugin), past the default timeout. As 2,000 tables of their own they take it as long.
  {
    key: `dataTables`,
    wrap: (text) =>
      `| Name | Value ⬆️ |\n| --- | --- |\n| a | ${text} |\n| b | 2 |`,
    marker: `|`,
    timeout: 60_000
  },
  // Not a pair of delimiters: a soft break between two wide characters on each side of the content, and runs of line endings.
  { key: `cjkBreaks`, wrap: (text) => `日本\n${text}\n語`, marker: `\n` }
];

const timed = (run: () => void): number => {
  const started = performance.now();
  run();
  return performance.now() - started;
};

// Input an author would never write on purpose still arrives: pasted logs, generated files, text from another system. None of it may throw, hang, or make the engines disagree.
describe.each(sets)(
  "hostile input through $key",
  ({ key, wrap, marker, timeout }) => {
    // Only the set under test is on, so a failure names it.
    const options = Object.fromEntries(
      features
        .filter((feature) => feature.key !== key)
        .map((feature) => [feature.key, false])
    );
    const renderers = engines.map(([, render]) => render(options));
    // The same pipelines with the set off too: what the engines take by themselves.
    const bare = engines.map(([, render]) =>
      render({ ...options, [key]: false })
    );

    it.each(hostileCases(wrap, marker))(
      "$name",
      ({ input }) => {
        const html: string[] = [];
        const without = timed(() => {
          bare.forEach((render) => {
            render(input);
          });
        });
        const withSet = timed(() =>
          renderers.forEach((render) => {
            html.push(comparable(render(input)));
          })
        );
        // A pipeline that takes seconds by itself varies by a share of them from one run to the next: remark over the data tables' 6,000 rows took between 5.9 and 7.1 seconds in three runs. So the allowance grows with what the pipeline takes without the set, or that variation reads as the set's own cost.
        expect(withSet - without).toBeLessThan(
          HOSTILE_TIME_LIMIT + without / 4
        );
        expect(html).toStrictEqual(html.map(() => html[0]));
      },
      timeout
    );
  }
);

// A span around a bare URL makes the URL shorter and reads text for URLs again: what comes out must still be a link the engines agree on, with nothing of the text outside its attribute.
describe.each(
  sets.filter(({ key }) =>
    [`del`, `ins`, `mark`, `spoiler`, `kbd`].includes(key)
  )
)("hostile input beside a bare URL through $key", ({ key, wrap, marker }) => {
  const renderers = engines.map(([, render]) => render());
  const bare = engines.map(([, render]) => render({ [key]: false }));
  // A span holds the URL at its end; a key comes before a URL in brackets, which reads as a link's destination the key takes apart.
  const beside = (text: string): string =>
    key === `kbd` ? `${wrap(text)}(www.a.com)` : wrap(`${text} www.a.com`);
  const inUrl = (path: string): string =>
    key === `kbd`
      ? `${wrap(`k`)}(www.a.com/${path})`
      : wrap(`see www.a.com/${path}`);

  it.each([
    ...hostileCases(beside, marker),
    {
      name: `a URL, then a long run of the marker`,
      input: `${beside(`a`)}${marker.repeat(20_000)}`
    },
    {
      name: `a script URL in place of the URL`,
      input:
        key === `kbd`
          ? `${wrap(`k`)}(javascript:alert(1))`
          : wrap(`see javascript:alert(1)`)
    },
    { name: `quotes in the URL`, input: inUrl(`"onmouseover="alert(1)`) },
    { name: `a percent sign in the URL`, input: inUrl(`%`) }
  ])("$name", ({ input }) => {
    const html: string[] = [];
    const without = timed(() => {
      bare.forEach((render) => {
        render(input);
      });
    });
    const withSet = timed(() =>
      renderers.forEach((render) => {
        html.push(comparable(render(input)));
      })
    );
    expect(withSet - without).toBeLessThan(HOSTILE_TIME_LIMIT);
    expect(html).toStrictEqual(html.map(() => html[0]));
    expect(html[0]).not.toMatch(/href="javascript:|<a (?!href="[^"]*">)/i);
  });
});
