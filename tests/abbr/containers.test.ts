import { describe, expect, it } from "vite-plus/test";
import { engines } from "../presets/engines.js";

// markdown-it reads a definition line wherever a line starts a block, so it also does in the containers the other sets build from text: an alert's body, a step's body, a tab's panel, a definition. remark and Sätteri read the same lines out of the paragraphs those plugins hand on, whatever order the presets run them in. A task box is not where a block starts: markdown-it reads the box only after its block rules, so `- [x] *[L]: r` is text.
const options = {
  githubAlerts: { icons: false },
  slug: false,
  autolinkHeadings: false,
  sectionize: false,
  copyCode: false
} as const;
const L = `<abbr title="r">L</abbr>`;

describe.each(engines)(
  "abbr in other sets' containers (%s)",
  (_engine, make) => {
    const render = make(options);

    it("reads no definition on a lazy line under an alert's marker, as in any quote", () => {
      expect(render(`> [!NOTE]\n*[L]: r`)).toContain(
        `</p><p>*[L]: r</p></div>`
      );
    });

    it("reads a definition line right under an alert's marker", () => {
      expect(render(`> [!NOTE]\n> *[L]: r\n> L`)).toBe(
        `<div class="markdown-alert" data-alert="note"><p class="markdown-alert-title" aria-label="Note">Note</p><p>${L}</p></div>`
      );
    });

    it("reads a definition line between lines of a step's body and keeps the body", () => {
      expect(render(`@1. A\n> b\n> *[L]: r\n> L`)).toBe(
        `<ol class="markdown-steps"><li class="markdown-steps-item" data-step="1"><p class="markdown-steps-title">A</p><div class="markdown-steps-body"><p>b</p><p>${L}</p></div></li></ol>`
      );
      expect(render(`@1. A\n> *[L]: r\n\nL`)).toBe(
        `<ol class="markdown-steps"><li class="markdown-steps-item" data-step="1"><p class="markdown-steps-title">A</p><div class="markdown-steps-body"></div></li></ol><p>${L}</p>`
      );
    });

    it("reads a definition line in a tab's panel", () => {
      expect(render(`% A\n> b\n> *[L]: r\n> L`)).toContain(
        `<section class="markdown-tabs-panel" aria-label="A"><p>b</p><p>${L}</p></section>`
      );
    });

    it("reads a definition line in a definition, which stays tight", () => {
      expect(render(`Term\n: d\n  *[L]: r\n  L`)).toBe(
        `<dl><dt>Term</dt><dd>d${L}</dd></dl>`
      );
    });

    // The definition line ends the paragraph in markdown-it, so what follows it is read as it is after a blank line: a block id standing alone names the paragraph before it, an attribute block standing alone after a paragraph names nothing.
    it("reads a block id or an attribute block after a definition line as after a blank line", () => {
      expect(render(`a\n*[L]: r\n^d`)).toBe(`<p id="^d">a</p>`);
      expect(render(`> a\n> *[L]: r\n> ^d`)).toBe(
        `<blockquote id="^d"><p>a</p></blockquote>`
      );
      expect(render(`a\n*[L]: r\n{.k}`)).toBe(`<p>a</p>`);
    });

    // The plugins before abbr rebuild the paragraphs they touch: a span plugin, an alert's body, the paragraph after a step's header. The lines of what they build are still read.
    it("reads a definition line in a paragraph another plugin rebuilt", () => {
      expect(render(`[[a]]\n*[L]: r\nL`)).toBe(
        `<p><kbd>a</kbd></p><p>${L}</p>`
      );
      expect(render(`==a==\n*[L]: r\nL ==b==`)).toBe(
        `<p><mark>a</mark></p><p>${L} <mark>b</mark></p>`
      );
      expect(render(`@1. A\n*[L]: r\nL`)).toBe(
        `<ol class="markdown-steps"><li class="markdown-steps-item" data-step="1"><p class="markdown-steps-title">A</p></li></ol><p>${L}</p>`
      );
      expect(render(`% A\n*[L]: r\n\nL`)).toContain(
        `<section class="markdown-tabs-panel" aria-label="A"></section></div></div><p>${L}</p>`
      );
      expect(render(`> [!NOTE]\n> *[L]: r\n> [[a]] L`)).toContain(
        `</p><p><kbd>a</kbd> ${L}</p></div>`
      );
    });

    it("keeps the caption of a paragraph a definition line follows", () => {
      expect(render(`a\n~: cap\n*[L]: r`)).toBe(
        `<figure class="markdown-caption"><p>a</p><figcaption>cap</figcaption></figure>`
      );
    });

    it("reads no definition after a task box, and reads one on the item's next line", () => {
      expect(render(`- [x] *[L]: r\n\nL`)).toBe(
        `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> *[L]: r</li></ul><p>L</p>`
      );
      expect(render(`- [x] a\n  *[L]: r\n  L`)).toBe(
        `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> a${L}</li></ul>`
      );
    });
  }
);

// KNOWN DIFFERENCE, pinned so it can't drift unnoticed, not a contract. A definition whose title is only an attribute block or a block id: markdown-it reads the line as a definition before any other rule, so the title is the block. Sätteri's parser reads attribute blocks before any plugin runs, and the block-ids plugins of remark and Sätteri run before abbr in the presets, so there the block is taken first and gives its element the class or id; the line left is then still read as a definition.
describe("abbr: a title that is only an attribute block or a block id (engines differ)", () => {
  const [[, mditMake], [, remdMake], [, satMake]] = engines;
  const mdit = mditMake(options);
  const remd = remdMake(options);
  const sat = satMake(options);

  it.each([
    [`- *[L]: {.k}`, `<ul><li></li></ul>`, `<ul><li class="k"></li></ul>`],
    [
      `> *[L]: ^d`,
      `<blockquote></blockquote>`,
      `<blockquote id="^d"></blockquote>`
    ]
  ])("%s", (input, lineBased, taken) => {
    expect(mdit(input)).toBe(lineBased);
    expect(remd(input)).toBe(taken);
    expect(sat(input)).toBe(taken);
  });
});

// KNOWN DIFFERENCE, pinned so it can't drift unnoticed, not a contract. An attribute block or a block id on the line before a definition line: markdown-it reads the definition first, so the block stands alone in its paragraph and names nothing at the start of the document. Sätteri's parser reads attribute blocks before any plugin runs, and the attrs and block-ids plugins of remark and Sätteri run before abbr in the presets, so there the block is text of a longer paragraph.
describe("abbr: a block on the line before a definition (engines differ)", () => {
  const [[, mditMake], [, remdMake], [, satMake]] = engines;
  const mdit = mditMake(options);
  const remd = remdMake(options);
  const sat = satMake(options);

  it.each([`{.k}\n*[L]: r`, `^d\n*[L]: r`])("%j", (input) => {
    const text = `<p>${input.split(`\n`)[0]}</p>`;
    expect(mdit(input)).toBe(``);
    expect(remd(input)).toBe(text);
    expect(sat(input)).toBe(text);
  });
});
