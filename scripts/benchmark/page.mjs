// The half of the benchmark that measures nothing: where its files are, which packages each engine is, and how the Benchmarks page's tables are made from the committed results. `scripts/benchmark.mjs` and `tests/benchmarks/` both read it, so the page the test checks is the page the script writes.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const root = join(import.meta.dirname, `..`, `..`);
export const resultsPath = join(root, `docs`, `src`, `data`, `benchmarks.json`);
export const pagePath = join(
  root,
  `docs`,
  `public`,
  `guide`,
  `introduction`,
  `benchmarks.md`
);
export const command = `node scripts/benchmark.mjs`;

// `packages` are what a project installs to turn Markdown into HTML with that engine; their versions are recorded, and the test compares the installed ones with them.
export const engines = [
  { id: `markdown-it`, label: `markdown-it`, packages: [`markdown-it`] },
  {
    id: `remark`,
    label: `remark`,
    packages: [
      `unified`,
      `remark-parse`,
      `remark-gfm`,
      `remark-rehype`,
      `rehype-stringify`
    ]
  },
  { id: `satteri`, label: `Sätteri`, packages: [`satteri`] }
];

export const presets = {
  "markdown-it": `@mirrordown/preset-markdown-it`,
  remark: `@mirrordown/preset-remark`,
  satteri: `@mirrordown/preset-satteri`
};

// A feature that is not in every preset yet names the ones it is in (see `tests/presets/features.ts`).
export const inPreset = (feature, engine) =>
  !feature.presets || feature.presets.includes(engine);

// The input: every guide page but this one, whose tables change with every run.
export const guidePages = () => {
  const dir = join(root, `docs`, `public`, `guide`);
  const pages = [];
  const walk = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true }).toSorted(
      (a, b) => a.name.localeCompare(b.name)
    )) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        walk(path);
      } else if (entry.name.endsWith(`.md`) && path !== pagePath) {
        pages.push(readFileSync(path, `utf8`));
      }
    }
  };
  walk(dir);
  return pages;
};

// Node's lookup for a package directory: `node_modules` in this folder, then in each parent.
export const packageDir = (name, from = root) => {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, `node_modules`, name);
    if (existsSync(join(candidate, `package.json`))) return candidate;
    if (dirname(dir) === dir) return undefined;
  }
};

export const readPackage = (dir) =>
  JSON.parse(readFileSync(join(dir, `package.json`), `utf8`));

export const installedVersion = (name) => {
  const dir = packageDir(name);
  return dir && readPackage(dir).version;
};

// ── Tables ──────────────────────────────────────────────────────────────

const label = (id) => engines.find((engine) => engine.id === id).label;

const ms = (value) =>
  value >= 1000
    ? Math.round(value).toLocaleString(`en-US`)
    : value >= 100
      ? value.toFixed(0)
      : value >= 10
        ? value.toFixed(1)
        : value.toFixed(2);

const times = (ratio) =>
  `${ratio >= 10 ? Math.round(ratio).toLocaleString(`en-US`) : ratio.toFixed(1)}×`;

// The tables are data tables: a cell holds one number with its unit and nothing else, so the data-tables plugin can read it, color it and sort by it. The arrow (lower is better throughout) says which cells are compared: in the corner header the whole table, in a column's header that column, in a row's first cell that row.
const LOWER = `⬇️`;

const milliseconds = (value) => (value === undefined ? `—` : `${ms(value)} ms`);

const megabytes = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;

// No column is aligned by hand: the plugin right-aligns the columns of numbers, and leaves one the author aligned alone.
const table = (head, rows) =>
  [
    `| ${head.join(` | `)} |`,
    `| ${head.map(() => `---`).join(` | `)} |`,
    ...rows.map((row) => `| ${row.join(` | `)} |`)
  ].join(`\n`);

const ids = engines.map(({ id }) => id);
const engineHead = (first) => [first, ...ids.map(label)];

const kebab = (key) => key.replaceAll(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const featureName = (key) =>
  existsSync(
    join(root, `docs`, `public`, `guide`, `plugins`, `${kebab(key)}.md`)
  )
    ? `[${key}](/guide/plugins/${kebab(key)})`
    : key;

// A scaling shape's two sizes, smaller first: integer keys keep their numeric order.
const sizes = (cells) => Object.keys(cells);

const blocks = {
  // A row with an arrow is compared along the row. The rows of words have none.
  summary: (r) => {
    const alone = r.alone.gfm;
    const all = r.suite.all;
    const native = (id) => {
      const files = r.install[id].native;
      return files.length === 0
        ? `No, JavaScript only`
        : `Yes, ${files.map((f) => megabytes(f.bytes)).join(` + `)} on ${r.machine.platform}`;
    };
    return table(engineHead(``), [
      [
        `Engine alone, GFM ${LOWER}`,
        ...ids.map((id) => milliseconds(alone[id].median))
      ],
      [
        `Whole preset ${LOWER}`,
        ...ids.map((id) => milliseconds(all[id].median))
      ],
      [
        `Whole preset ÷ engine alone ${LOWER}`,
        ...ids.map((id) => times(all[id].median / alone[id].median))
      ],
      [
        `Installed size, engine alone ${LOWER}`,
        ...ids.map((id) => megabytes(r.install[id].bytes))
      ],
      [`Native binary`, ...ids.map(native)],
      [
        `Returns HTML synchronously`,
        ...ids.map((id) => (r.synchronous[id] ? `Yes` : `No`))
      ],
      [
        `Plugins work on`,
        `Tokens, through parser rules`,
        `mdast, then hast (syntax trees)`,
        `mdast and hast, through visitors`
      ]
    ]);
  },
  // Times under a corner arrow are compared with the first of their row: the first engine.
  alone: (r) =>
    table(
      engineHead(`Guide pages ${LOWER}`),
      [
        [`CommonMark`, r.alone.commonmark],
        [`GFM`, r.alone.gfm]
      ].map(([name, cells]) => [
        name,
        ...ids.map((id) => milliseconds(cells[id].median))
      ])
    ),
  // One row an engine, so that the first of each row, which the others are compared with, is that engine alone.
  suite: (r) =>
    table(
      [
        `Engine ${LOWER}`,
        `Engine alone, GFM`,
        `Preset, every feature off`,
        `Whole preset, diagrams off`
      ],
      ids.map((id) => [
        label(id),
        ...[r.alone.gfm, r.suite.none, r.suite.all].map((cells) =>
          milliseconds(cells[id].median)
        )
      ])
    ),
  // Against the preset with every feature off, not the engine alone: that run is set up exactly as each feature's run is, and is timed beside them. As a ratio and not the milliseconds added, because the engines' base times are far apart: remark's run-to-run noise is more milliseconds than a feature costs markdown-it, and would be colored as if it were a cost. As ratios it is 1.0×, the middle of the scale, on every engine.
  features: (r) =>
    table(
      engineHead(`Feature ${LOWER}`),
      Object.entries(r.features).map(([key, cells]) => [
        `${featureName(key)}${ids.some((id) => cells[id] && !cells[id].actsAlone) ? ` ¹` : ``}`,
        ...ids.map((id) =>
          cells[id] === undefined
            ? `—`
            : times(cells[id].median / r.suite.none[id].median)
        )
      ])
    ),
  // How many times faster the time grew than the input did, so that growth in step with the input is 1×, where the plugin's scale for ratios has its middle.
  scaling: (r) =>
    table(
      engineHead(`Shape ${LOWER}`),
      Object.entries(r.scaling).map(([shape, cells]) => {
        const [small, large] = sizes(cells);
        const input = Number(large) / Number(small);
        return [
          shape,
          ...ids.map((id) =>
            times(cells[large][id].median / cells[small][id].median / input)
          )
        ];
      })
    ),
  scalingTimes: (r) =>
    table(
      engineHead(`Shape ${LOWER}`),
      Object.entries(r.scaling).map(([shape, cells]) => {
        const [, large] = sizes(cells);
        return [
          shape,
          ...ids.map((id) => milliseconds(cells[large][id].median))
        ];
      })
    ),
  install: (r) =>
    table(
      [
        `Engine`,
        `Packages you add`,
        `Packages installed ${LOWER}`,
        `Size on disk ${LOWER}`,
        `Native code`
      ],
      ids.map((id) => {
        const install = r.install[id];
        return [
          label(id),
          Object.entries(r.versions[id])
            .map(([name, version]) => `${name} ${version}`)
            .join(`, `),
          String(install.packages),
          megabytes(install.bytes),
          install.native.length === 0
            ? `None`
            : install.native
                .map((f) => `\`${f.package}\`, ${megabytes(f.bytes)}`)
                .join(`; `)
        ];
      })
    ),
  method: (r) => {
    const spread = Math.max(
      ...[r.alone.commonmark, r.alone.gfm, r.suite.all].flatMap((cells) =>
        ids.map((id) => cells[id].spread)
      )
    );
    const lines = [
      `- Measured on ${r.date} with \`${r.command}\`${r.quick ? ` (a quick run: one round and short time budgets, not for publishing)` : ``}.`,
      `- ${r.machine.cpu}, ${r.machine.cores} logical cores, ${r.machine.memoryGB} GB; ${r.machine.os}; Node ${r.machine.node}.`,
      `- Input: ${r.input.pages} guide pages, ${Math.round(r.input.bytes / 1000)} kB in all. Scaling shapes are generated by the script.`,
      `- ${r.rounds === 1 ? `One round` : `${r.rounds} rounds`}; each cell is the median of ${r.passes.min} to ${r.passes.max} timed passes.${r.rounds === 1 ? `` : ` Between rounds, the medians of the engine-alone and whole-preset rows moved by up to ${Math.round(spread * 100)}%.`}`,
      ...ids.map(
        (id) =>
          `- ${label(id)}: ${Object.entries(r.versions[id])
            .map(([name, version]) => `${name} ${version}`)
            .join(
              `, `
            )}; preset \`${presets[id]}\` ${r.mirrordown[presets[id]]}.`
      )
    ];
    return lines.join(`\n`);
  }
};

const marker = (name, end) =>
  `<!-- benchmarks:${name}:${end ? `end` : `start`} -->`;

export const blockNames = Object.keys(blocks);

/** The page's generated blocks, by name, made from the results. */
export const renderBlocks = (results) =>
  Object.fromEntries(blockNames.map((name) => [name, blocks[name](results)]));

/** The text between each pair of markers in the page, by block name. */
export const readBlocks = (page) =>
  Object.fromEntries(
    blockNames.map((name) => {
      const start = page.indexOf(marker(name, false));
      const end = page.indexOf(marker(name, true));
      if (start === -1 || end === -1 || end < start) {
        throw new Error(
          `The Benchmarks page has no ${marker(name, false)} … ${marker(name, true)} pair.`
        );
      }
      return [name, page.slice(start + marker(name, false).length, end).trim()];
    })
  );

/** The page with every block replaced by what the results make of it. */
export const writeBlocks = (page, results) => {
  readBlocks(page);
  const made = renderBlocks(results);
  let out = page;
  for (const name of blockNames) {
    const start = out.indexOf(marker(name, false)) + marker(name, false).length;
    const end = out.indexOf(marker(name, true));
    out = `${out.slice(0, start)}\n\n${made[name]}\n\n${out.slice(end)}`;
  }
  return out;
};
