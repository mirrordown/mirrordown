import { describe, expect, it } from "vite-plus/test";
import { engines } from "../presets/engines.js";

// markdown-it reads a task box only once its block rules are done, so a step or tab header written after the box is text there: the box's line starts no block. remark and Sätteri read the box while parsing, and steps and tabs then found a header at the start of the item's text. They follow markdown-it. A header on the item's next line starts a block in every engine, box or not.
const options = {
  slug: false,
  autolinkHeadings: false,
  sectionize: false
} as const;
const renders = engines.map(([, make]) => make(options));
const all = (input: string): string[] => renders.map((render) => render(input));

const STEP = `<ol class="markdown-steps"><li class="markdown-steps-item" data-step="1"><p class="markdown-steps-title">Step</p></li></ol>`;

describe("task-lists: a header after a task box", () => {
  it.each([
    [
      `- [x] @1. Step`,
      `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> @1. Step</li></ul>`
    ],
    [
      `- [ ] % Tab`,
      `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" disabled> % Tab</li></ul>`
    ],
    [
      `- [?] @1. Step`,
      `<ul class="contains-task-list"><li class="task-list-item" data-task="?"><input type="checkbox" disabled aria-label="Question"> @1. Step</li></ul>`
    ],
    [
      `> - [x] @1. Step\n>   > body`,
      `<blockquote><ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> @1. Step\n<blockquote><p>body</p></blockquote></li></ul></blockquote>`
    ]
  ])("is text on the box's line: %j", (input, expected) => {
    expect(all(input)).toEqual([expected, expected, expected]);
  });

  it("starts steps on the item's next line", () => {
    const expected = `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> task\n${STEP}</li></ul>`;
    expect(all(`- [x] task\n  @1. Step`)).toEqual([
      expected,
      expected,
      expected
    ]);
  });

  it("starts tabs on the item's next line", () => {
    const [mdit, ...others] = all(`- [x] task\n  % Tab\n  > b`);
    expect(mdit).toContain(
      `<section class="markdown-tabs-panel" aria-label="Tab"><p>b</p></section>`
    );
    expect(others).toEqual([mdit, mdit]);
  });
});
