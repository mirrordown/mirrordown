import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import MarkdownIt14 from "markdown-it-14";
import { mirrordown } from "../../packages/preset-markdown-it/src";
import { options as mermaidPele } from "../mermaid-pele/options.js";
import { parseCases } from "../utils/index.js";

// The markdown-it packages take markdown-it 14 or 15 as their peer, and the same built files run on both. So the whole preset, on every fixture input of every set, renders the same on either.
const testsDir = join(import.meta.dirname, "..");
const inputs = readdirSync(testsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap(({ name: feature }) => {
    const fixtures = join(testsDir, feature, "fixtures");
    let files: string[];
    try {
      files = readdirSync(fixtures).filter((file) => file.endsWith(".md"));
    } catch {
      return [];
    }
    return files.flatMap((file) =>
      parseCases(readFileSync(join(fixtures, file), "utf8")).map(
        ({ name, input }) => ({ name: `${feature}/${file} › ${name}`, input })
      )
    );
  });

// Where markdown-it's own output differs between the majors, by configuration and input, with the reason. An entry stays only while the difference does: the test fails when a listed input renders the same.
const differences = new Map<string, string>([
  [
    `raw HTML and links › tags/tags-gfm.md › a bare url with a fragment is never a tag`,
    "linkify-it 6, which markdown-it 15 uses, links a www. address without a scheme only when fuzzy links are turned on"
  ]
]);

const configs = [
  ["markdown-it's defaults", {}],
  ["raw HTML and links", { html: true, linkify: true }]
] as const;

describe.each(configs)("markdown-it 14 and 15, %s", (config, options) => {
  const fifteen = new MarkdownIt(options).use(mirrordown, { mermaidPele });
  const fourteen = new MarkdownIt14(options).use(mirrordown, { mermaidPele });

  it("load the whole preset", () => {
    expect(fourteen.render("# Title")).toBe(fifteen.render("# Title"));
  });

  it.each(inputs)("$name", ({ name, input }) => {
    if (differences.has(`${config} › ${name}`)) {
      expect(fourteen.render(input)).not.toBe(fifteen.render(input));
    } else {
      expect(fourteen.render(input)).toBe(fifteen.render(input));
    }
  });
});
