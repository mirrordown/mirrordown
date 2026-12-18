import { expect, it, describe } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";
import { markdownToHtml } from "satteri";
import { steps } from "../../packages/mdit-steps/src";
import { tabs } from "../../packages/mdit-tabs/src";
import { remarkSteps, stepsHastHandlers } from "../../packages/remd-steps/src";
import { remarkTabs, tabsHastHandlers } from "../../packages/remd-tabs/src";
import { normalizeHtml } from "../utils/index.js";
import { satteriSteps } from "../../packages/sat-steps/src";
import { satteriTabs } from "../../packages/sat-tabs/src";

const md = new MarkdownIt().use(steps).use(tabs);

const remd = (src: string) =>
  normalizeHtml(
    String(
      unified()
        .use(remarkParse)
        .use(remarkGfm)
        .use(remarkSteps)
        .use(remarkTabs)
        .use(remarkRehype, {
          handlers: { ...stepsHastHandlers, ...tabsHastHandlers } as never
        })
        .use(rehypeStringify, { allowDangerousHtml: true })
        .processSync(src)
    )
  );

// The same plugins in Sätteri, in the same order.
const sat = (src: string) =>
  normalizeHtml(
    markdownToHtml(src, {
      features: { gfm: true, frontmatter: false, smartPunctuation: false },
      mdastPlugins: [satteriSteps(), satteriTabs()]
    }).html
  );

// ── Flat tabs inside a step body ──────────────────────────────────────────────

describe("steps + tabs: flat tabs inside a single step body", () => {
  const input = `@1. Install the package
> % npm
> > \`\`\`sh
> > npm install my-pkg
> > \`\`\`
> % pnpm
> > \`\`\`sh
> > pnpm add my-pkg
> > \`\`\``;

  it("remark: step renders with correct structure", () => {
    const result = remd(input);
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('data-step="1"');
  });

  it("remark: tabs render inside the step body", () => {
    const result = remd(input);
    expect(result).toContain('class="markdown-tabs"');
    expect(result).toContain('aria-label="npm"');
    expect(result).toContain('aria-label="pnpm"');
  });

  it("remark: code fences inside tabs render", () => {
    const result = remd(input);
    expect(result).toContain("<code");
    expect(result).toContain("npm install my-pkg");
    expect(result).toContain("pnpm add my-pkg");
  });

  it("markdown-it: step renders with correct structure", () => {
    const result = normalizeHtml(md.render(input));
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('data-step="1"');
  });

  it("markdown-it: tabs render inside the step body", () => {
    const result = normalizeHtml(md.render(input));
    expect(result).toContain('class="markdown-tabs"');
  });

  it("renders in Sätteri what remark does", () => {
    expect(sat(input)).toBe(remd(input));
  });

  it("renders in markdown-it what remark does", () => {
    expect(normalizeHtml(md.render(input))).toBe(remd(input));
  });
});

// ── Multiple steps each containing tabs ───────────────────────────────────────

describe("steps + tabs: multiple steps each containing tabs", () => {
  const input = `@1. Choose a package manager
> % npm
> > Use npm for Node projects.
>
> % yarn
> > Use yarn for Yarn workspaces.

@2. Run the install command
> % npm
> > \`\`\`sh
> > npm install
> > \`\`\`
> % yarn
> > \`\`\`sh
> > yarn
> > \`\`\``;

  it("remark: both steps render", () => {
    const result = remd(input);
    expect(result).toContain('data-step="1"');
    expect(result).toContain('data-step="2"');
  });

  it("remark: tabs render inside each step body", () => {
    const result = remd(input);
    // Two separate tab groups — two occurrences of the class
    expect(
      result.match(/class="markdown-tabs"/g)?.length
    ).toBeGreaterThanOrEqual(2);
  });

  it("remark: content from different steps does not bleed across tab groups", () => {
    const result = remd(input);
    expect(result).toContain("Use npm for Node projects");
    expect(result).toContain("npm install");
  });

  it("markdown-it: both steps and their tabs render", () => {
    const result = normalizeHtml(md.render(input));
    expect(result).toContain('data-step="1"');
    expect(result).toContain('data-step="2"');
    expect(result).toContain('class="markdown-tabs"');
  });

  it("renders in Sätteri what remark does", () => {
    expect(sat(input)).toBe(remd(input));
  });

  it("renders in markdown-it what remark does", () => {
    expect(normalizeHtml(md.render(input))).toBe(remd(input));
  });
});

// ── Nested tabs (%%}) inside a step body ─────────────────────────────────────

describe("steps + tabs: nested tabs inside a step body", () => {
  const input = `@1. Set up your framework
> % Frontend
> %% React
> > Install React and ReactDOM.
>
> %% Vue
> > Install Vue.
> % Backend
> > Use any server runtime.`;

  it("remark: step renders", () => {
    const result = remd(input);
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('data-step="1"');
  });

  it("remark: outer and inner tabs render inside step body", () => {
    const result = remd(input);
    // At minimum two tab group wrappers: outer + nested
    expect(
      result.match(/class="markdown-tabs"/g)?.length
    ).toBeGreaterThanOrEqual(2);
    expect(result).toContain('aria-label="Frontend"');
    expect(result).toContain('aria-label="Backend"');
    expect(result).toContain('aria-label="React"');
    expect(result).toContain('aria-label="Vue"');
  });

  it("markdown-it: nested tabs inside step render", () => {
    const result = normalizeHtml(md.render(input));
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('class="markdown-tabs"');
  });

  it("renders in Sätteri what remark does", () => {
    expect(sat(input)).toBe(remd(input));
  });

  it("renders in markdown-it what remark does", () => {
    expect(normalizeHtml(md.render(input))).toBe(remd(input));
  });
});

// ── Tabs inside a nested step (@@) ────────────────────────────────────────────

describe("steps + tabs: tabs inside a nested step body", () => {
  const input = `@1. Configure the project
@@1. Pick a bundler
> % Vite
> > Fast dev server and build tool.
>
> % Webpack
> > Mature and highly configurable.
@@2. Install dependencies
> \`\`\`sh
> npm install
> \`\`\`
@2. Start the server
> \`\`\`sh
> npm run dev
> \`\`\``;

  it("remark: top-level and nested steps render", () => {
    const result = remd(input);
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('class="markdown-steps-list"');
    expect(result).toContain('data-step="1"');
    expect(result).toContain('data-step="2"');
  });

  it("remark: tabs render inside the nested step body", () => {
    const result = remd(input);
    expect(result).toContain('class="markdown-tabs"');
    expect(result).toContain('aria-label="Vite"');
    expect(result).toContain('aria-label="Webpack"');
  });

  it("remark: sibling nested step without tabs renders normally", () => {
    const result = remd(input);
    expect(result).toContain("npm install");
    expect(result).toContain("npm run dev");
  });

  it("markdown-it: nested steps and tabs render", () => {
    const result = normalizeHtml(md.render(input));
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('class="markdown-tabs"');
  });

  it("renders in Sätteri what remark does", () => {
    expect(sat(input)).toBe(remd(input));
  });

  it("renders in markdown-it what remark does", () => {
    expect(normalizeHtml(md.render(input))).toBe(remd(input));
  });
});

// ── Step body with both prose and tabs ────────────────────────────────────────

describe("steps + tabs: step body containing both prose and tabs", () => {
  const input = `@1. Install using your preferred package manager
> Choose the one that matches your project:
>
> % npm
> > \`\`\`sh
> > npm install my-pkg
> > \`\`\`
> % pnpm
> > \`\`\`sh
> > pnpm add my-pkg
> > \`\`\``;

  it("remark: step renders with prose and tabs both present", () => {
    const result = remd(input);
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('class="markdown-tabs"');
    expect(result).toContain("Choose the one that matches your project");
  });

  it("markdown-it: prose and tabs coexist inside step body", () => {
    const result = normalizeHtml(md.render(input));
    expect(result).toContain('class="markdown-steps"');
    expect(result).toContain('class="markdown-tabs"');
    expect(result).toContain("Choose the one that matches your project");
  });

  it("renders in Sätteri what remark does", () => {
    expect(sat(input)).toBe(remd(input));
  });

  it("renders in markdown-it what remark does", () => {
    expect(normalizeHtml(md.render(input))).toBe(remd(input));
  });
});

// ── Steps alongside tabs at the root level ────────────────────────────────────

describe("steps + tabs: steps and tabs adjacent at the root level", () => {
  const input = `% npm
> \`\`\`sh
> npm install
> \`\`\`
% pnpm
> \`\`\`sh
> pnpm add
> \`\`\`

@1. Verify the install
> \`\`\`sh
> node -e "require('my-pkg')"
> \`\`\``;

  it("remark: both render independently", () => {
    const result = remd(input);
    expect(result).toContain('class="markdown-tabs"');
    expect(result).toContain('class="markdown-steps"');
    expect(result).not.toContain('class="markdown-tabs markdown-steps"');
  });

  it("markdown-it: both render independently", () => {
    const result = normalizeHtml(md.render(input));
    expect(result).toContain('class="markdown-tabs"');
    expect(result).toContain('class="markdown-steps"');
  });

  it("renders in Sätteri what remark does", () => {
    expect(sat(input)).toBe(remd(input));
  });

  it("renders in markdown-it what remark does", () => {
    expect(normalizeHtml(md.render(input))).toBe(remd(input));
  });
});

// ── Tab groups across steps ───────────────────────────────────────────────────

const engines: [string, (src: string) => string][] = [
  ["markdown-it", (src) => normalizeHtml(md.render(src))],
  ["remark", remd],
  ["Sätteri", sat]
];

// A group's labels, and the radio name its inputs share.
const groups = (html: string) =>
  [
    ...html.matchAll(/<div class="markdown-tabs-labels">(?<strip>.*?)<\/div>/g)
  ].map(([, strip = ""]) => ({
    labels: [...strip.matchAll(/<label[^>]*>(?<label>.*?)<\/label>/g)].map(
      ([, label]) => label
    ),
    names: [
      ...new Set(
        [...strip.matchAll(/name="(?<name>[^"]+)"/g)].map(([, name]) => name)
      )
    ]
  }));

// Block ids number the document's groups in the order they open, so groups with the same labels never share radio names: shared names would let one group's tabs switch the other's.
describe("steps + tabs: identical tab groups in two steps stay independent", () => {
  const input = `@1. Choose
> % npm
> > Use npm.
> % yarn
> > Use yarn.
@2. Install
> % npm
> > npm install
> % yarn
> > yarn`;

  it.each(engines)("%s", (_, render) => {
    const [first, second] = groups(render(input));
    expect(first?.labels).toEqual(["npm", "yarn"]);
    expect(second?.labels).toEqual(["npm", "yarn"]);
    expect(first?.names).toHaveLength(1);
    expect(second?.names).toHaveLength(1);
    expect(first?.names[0]).not.toBe(second?.names[0]);
  });
});

// Inside a step body, a blank `>` line is the body's own; at the top level a blank line ends a group, but inside a container the group goes on when another entry follows.
describe("steps + tabs: a blank `>` line between tab entries in a step body keeps one group", () => {
  const input = `@1. Choose
> % npm
> > Use npm.
>
> % yarn
> > Use yarn.`;

  it.each(engines)("%s", (_, render) => {
    expect(groups(render(input)).map(({ labels }) => labels)).toEqual([
      ["npm", "yarn"]
    ]);
  });
});

// ── Sub-steps and tabs ────────────────────────────────────────────────────────

// A sub-step's body carries its parent step's single `>`, not one per nesting level, so a panel's second line inside it is still the panel's: counted as deeper, remark and Sätteri moved it out of the tab group, or out of the sub-step.
describe("steps + tabs: a sub-step's body lines stay where they're written", () => {
  it.each([
    [
      "tabs in a sub-step's body",
      "@1. A\n@@1. B\n> % T\n> > one\n> > two",
      '<section class="markdown-tabs-panel" aria-label="T"><p>one\ntwo</p></section>'
    ],
    [
      "a sub-step in a tab panel",
      "% Tab\n> @1. Step\n> @@1. Sub\n> > line one\n> > line two",
      '<p class="markdown-steps-title">Sub</p><div class="markdown-steps-body"><p>line one\nline two</p></div>'
    ]
  ])("%s", (_, input, fragment) => {
    const expected = normalizeHtml(md.render(input));
    expect(expected).toContain(fragment);
    expect(remd(input)).toBe(expected);
    expect(sat(input)).toBe(expected);
  });
});

// The lines that end a step group are rebuilt as the blocks they're written as, so the tab header among them and its `>` body are a paragraph and a blockquote again, which is what the tabs recognition (it runs after steps) looks for. Flattened into one paragraph, remark and Sätteri rendered the tab group as text.
describe("steps + tabs: a tab group directly after a step group, without a blank line", () => {
  const input = "@1. A\n> body\n% Tab\n> t";
  it("is a tab group in every engine", () => {
    const expected = normalizeHtml(md.render(input));
    expect(expected).toMatch(
      /^<ol class="markdown-steps">.*<\/ol><div class="markdown-tabs".*aria-label="Tab"><p>t<\/p><\/section>/s
    );
    expect(remd(input)).toBe(expected);
    expect(sat(input)).toBe(expected);
  });
});

const afterTabs = (html: string): string =>
  html.slice(html.lastIndexOf("</section></div></div>") + 22);

// A step header directly under a tab group's last panel is a lazy continuation of that panel's paragraph in CommonMark, and markdown-it's rules, reading line by line, end the panel there and start the steps. Steps run before tabs in remark and Sätteri, so steps take the header and the lines after it out of the quote that follows a tab header before tabs build the panel. The other order (a tab header under a step's body) reads the same in every engine, and so does this one with a blank line between.
describe("steps + tabs: a step header directly after a tab group", () => {
  const stepsList =
    '<ol class="markdown-steps"><li class="markdown-steps-item" data-step="1"><p class="markdown-steps-title">A</p><div class="markdown-steps-body"><p>body</p></div></li></ol>';

  it.each([
    "% Tab\n> t\n@1. A\n> body",
    "% Tab\n> t\n\n@1. A\n> body",
    "% Tab\n> t\n% Two\n> u\n@1. A\n> body"
  ])("starts the steps in every engine: %j", (input) => {
    const expected = normalizeHtml(md.render(input));
    expect(afterTabs(expected)).toBe(stepsList);
    expect(remd(input)).toBe(expected);
    expect(sat(input)).toBe(expected);
  });

  it.each([
    ["in a blockquote", "> % Tab\n> > t\n> @1. A\n> > body"],
    ["in a list item", "- % Tab\n  > t\n  @1. A\n  > body"],
    ["in a step's body", "@1. S\n> % Tab\n> > t\n> @1. A\n> > body"]
  ])("starts the steps %s, as in markdown-it", (_, input) => {
    const expected = normalizeHtml(md.render(input));
    expect(expected).toContain(stepsList);
    expect(remd(input)).toBe(expected);
    expect(sat(input)).toBe(expected);
  });
});
