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

const signed = (value) => `${value < 0 ? `−` : `+`}${ms(Math.abs(value))}`;

const megabytes = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;

const table = (head, rows, align) =>
  [
    `| ${head.join(` | `)} |`,
    `| ${align.map((a) => (a === `r` ? `---:` : `---`)).join(` | `)} |`,
    ...rows.map((row) => `| ${row.join(` | `)} |`)
  ].join(`\n`);

const ids = engines.map(({ id }) => id);
const engineHead = (first) => [first, ...ids.map(label)];
const engineAlign = [`l`, ...ids.map(() => `r`)];

// A cell with the time and, beside it, how many times the reference that is.
const withRatio = (value, reference) =>
  value === undefined ? `—` : `${ms(value)} (${times(value / reference)})`;

const fastest = (cells) =>
  Math.min(...ids.map((id) => cells[id]?.median ?? Infinity));

const kebab = (key) => key.replaceAll(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const featureName = (key) =>
  existsSync(
    join(root, `docs`, `public`, `guide`, `plugins`, `${kebab(key)}.md`)
  )
    ? `[${key}](/guide/plugins/${kebab(key)})`
    : key;

const blocks = {
  summary: (r) => {
    const alone = r.alone.gfm;
    const all = r.suite.all;
    const aloneBest = fastest(alone);
    const allBest = fastest(all);
    const native = (id) => {
      const files = r.install[id].native;
      return files.length === 0
        ? `No, JavaScript only`
        : `Yes, ${files.map((f) => megabytes(f.bytes)).join(` + `)} on ${r.machine.platform}`;
    };
    return table(
      engineHead(``),
      [
        [
          `Engine alone, GFM, ms`,
          ...ids.map((id) => withRatio(alone[id].median, aloneBest))
        ],
        [
          `Whole preset, ms`,
          ...ids.map((id) => withRatio(all[id].median, allBest))
        ],
        [
          `Whole preset ÷ engine alone`,
          ...ids.map((id) => times(all[id].median / alone[id].median))
        ],
        [
          `Installed size, engine alone`,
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
      ],
      // Left: this table mixes words with numbers.
      engineHead(``).map(() => `l`)
    );
  },
  alone: (r) =>
    table(
      engineHead(`Guide pages`),
      [
        [`CommonMark`, r.alone.commonmark],
        [`GFM`, r.alone.gfm]
      ].map(([name, cells]) => [
        name,
        ...ids.map((id) => withRatio(cells[id].median, fastest(cells)))
      ]),
      engineAlign
    ),
  suite: (r) =>
    table(
      engineHead(`Guide pages`),
      [
        [`Engine alone, GFM`, r.alone.gfm],
        [`Preset, every feature off`, r.suite.none],
        [`Whole preset, diagrams off`, r.suite.all]
      ].map(([name, cells]) => [
        name,
        ...ids.map((id) => withRatio(cells[id].median, r.alone.gfm[id].median))
      ]),
      engineAlign
    ),
  // Against the preset with every feature off, not the engine alone: that run is set up exactly as each feature's run is, and is timed beside them.
  features: (r) =>
    table(
      engineHead(`Feature`),
      Object.entries(r.features).map(([key, cells]) => [
        featureName(key),
        ...ids.map((id) =>
          cells[id] === undefined
            ? `not in the preset`
            : `${signed(cells[id].median - r.suite.none[id].median)} (${times(cells[id].median / r.suite.none[id].median)})${cells[id].actsAlone ? `` : ` ¹`}`
        )
      ]),
      engineAlign
    ),
  scaling: (r) =>
    table(
      engineHead(`Shape`),
      // Integer keys keep their numeric order: the smaller size first.
      Object.entries(r.scaling).map(([shape, cells]) => {
        const [small, large] = Object.keys(cells);
        return [
          shape,
          ...ids.map((id) => {
            const a = cells[small][id].median;
            const b = cells[large][id].median;
            return `${ms(a)} → ${ms(b)} (${times(b / a)})`;
          })
        ];
      }),
      engineAlign
    ),
  install: (r) =>
    table(
      [
        `Engine`,
        `Packages you add`,
        `Packages installed`,
        `Size on disk`,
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
      }),
      [`l`, `l`, `r`, `r`, `l`]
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
