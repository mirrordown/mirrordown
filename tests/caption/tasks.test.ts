import { describe, expect, it } from "vite-plus/test";
import { engines } from "../presets/engines.js";

// A task's box is the item's, not the paragraph's: remark draws it from the item and Sätteri from GFM's `checked`, before the item's blocks. When a caption makes the task's paragraph a figure, the box stays before the figure, also where the box is drawn in the paragraph (markdown-it's task-lists, and Sätteri's for the markers GFM does not read).
const options = {
  slug: false,
  autolinkHeadings: false,
  sectionize: false
} as const;
const FIGURE = `<figure class="markdown-caption">`;

describe.each(engines)("caption in a task item (%s)", (_engine, make) => {
  const render = make(options);

  it.each([
    [
      `- [ ] Task\n  ~: cap`,
      `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" disabled>${FIGURE}<p>Task</p><figcaption>cap</figcaption></figure></li></ul>`
    ],
    [
      `> - [?] Task\n>   more\n>   ~: cap`,
      `<blockquote><ul class="contains-task-list"><li class="task-list-item" data-task="?"><input type="checkbox" disabled aria-label="Question">${FIGURE}<p>Task\nmore</p><figcaption>cap</figcaption></figure></li></ul></blockquote>`
    ],
    [
      `- [x] ![a](a.png)\n  ~: cap`,
      `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled>${FIGURE}<img src="a.png" alt="a"><figcaption>cap</figcaption></figure></li></ul>`
    ],
    // In a loose list the item's paragraphs show, and the box is drawn in one of its own.
    [
      `- [x] Task\n  ~: cap\n\n  more`,
      `<ul class="contains-task-list"><li class="task-list-item"><p><input type="checkbox" checked disabled></p>${FIGURE}<p>Task</p><figcaption>cap</figcaption></figure><p>more</p></li></ul>`
    ]
  ])("keeps the box before the figure: %j", (input, expected) => {
    expect(render(input)).toBe(expected);
  });

  it("captions a list of tasks in a tab's panel, also with a box GFM does not read", () => {
    for (const box of [`[x]`, `[?]`]) {
      expect(render(`% A\n> - ${box} Task\n> ~: cap`)).toContain(
        `<section class="markdown-tabs-panel" aria-label="A">${FIGURE}<ul class="contains-task-list">`
      );
    }
  });

  it("keeps the box in the item when the caption is the whole list's", () => {
    expect(render(`- [ ] Task\n~: cap`)).toBe(
      `${FIGURE}<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" disabled> Task</li></ul><figcaption>cap</figcaption></figure>`
    );
  });
});
