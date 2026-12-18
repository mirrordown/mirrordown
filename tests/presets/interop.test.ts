import { describe, expect, it } from "vite-plus/test";
import { markdownIt, remark, satteri } from "./engines.js";

// What only shows when the whole suite runs together: each case here depends on the order a preset lists its plugins in, or on the escapes one plugin has to hand to the next. Alert icons are off so the titles stay readable.
const options = { githubAlerts: { icons: false } };
const md = markdownIt(options);
const rm = remark(options);
const sat = satteri(options);

/** The one rendering all three engines give, failing when they differ. */
const rendered = (input: string): string => {
  const html = md(input);
  expect(rm(input), "remark").toBe(html);
  expect(sat(input), "sätteri").toBe(html);
  return html;
};

const spoiler = (content: string): string =>
  `<label class="markdown-spoiler"><input type="checkbox" class="markdown-spoiler-toggle" aria-label="spoiler"><span class="markdown-spoiler-content">${content}</span></label>`;

const alert = (type: string, label: string, title: string, body: string) =>
  `<div class="markdown-alert" data-alert="${type}"><p class="markdown-alert-title" aria-label="${label}">${title}</p>${body}</div>`;

const item = (marker: string, label: string, text: string) =>
  `<li class="task-list-item" data-task="${marker}"><input type="checkbox" disabled aria-label="${label}"> ${text}</li>`;

describe("presets: the plugins together", () => {
  // remark and Sätteri fix an alert title's `aria-label` when the alerts plugin runs, so it has to run after every plugin that rewrites inline text, or the label announces the raw markers.
  describe("an alert's title is read after the inline plugins have formatted it", () => {
    it("labels the title with its text, not its markers", () => {
      expect(
        rendered("> [!NOTE] Press [[Ctrl]] ==m== ++i++ ||s||\n> body")
      ).toBe(
        alert(
          "note",
          "Press Ctrl m i s",
          `Press <kbd>Ctrl</kbd> <mark>m</mark> <ins>i</ins> ${spoiler("s")}`,
          "<p>body</p>"
        )
      );
    });

    it("labels a ruby in the title with its base and reading", () => {
      expect(rendered("> [!NOTE] {漢字|かんじ}\n> body")).toBe(
        alert(
          "note",
          "漢字かんじ",
          "<ruby>漢字<rt>かんじ</rt></ruby>",
          "<p>body</p>"
        )
      );
    });

    it("keeps an escaped delimiter literal on both sides of the title's line break", () => {
      expect(rendered("> [!NOTE] ==a== \\==b==\n> x \\==y== ==z==")).toBe(
        alert(
          "note",
          "a ==b==",
          "<mark>a</mark> ==b==",
          "<p>x ==y== <mark>z</mark></p>"
        )
      );
    });
  });

  // markdown-it's steps and tabs rules take a header's `>` lines before any blockquote exists. remark and Sätteri only match that when steps and tabs run before alerts: otherwise the alert takes the lines first and the step or panel loses its body.
  describe("a marker line directly under a step or tab header is body text", () => {
    it("stays in the step's body", () => {
      expect(rendered("@1. Step\n> [!TIP]\n> body")).toBe(
        '<ol class="markdown-steps"><li class="markdown-steps-item" data-step="1"><p class="markdown-steps-title">Step</p><div class="markdown-steps-body"><p>[!TIP]\nbody</p></div></li></ol>'
      );
    });

    it("stays in the tab's panel", () => {
      const html = rendered("% Tab\n> [!NOTE]\n> body");
      expect(html).toContain(
        '<section class="markdown-tabs-panel" aria-label="Tab"><p>[!NOTE]\nbody</p></section>'
      );
      expect(html).not.toContain("markdown-alert");
    });

    it("is still an alert when it is quoted inside the body", () => {
      expect(rendered("@1. Step\n> > [!TIP]\n> > body")).toContain(
        `<div class="markdown-steps-body">${alert("tip", "Tip", "Tip", "<p>body</p>")}</div>`
      );
      expect(rendered("% Demo\n> > [!NOTE]\n> > x\n>\n% Code\n> y")).toContain(
        `<section class="markdown-tabs-panel" aria-label="Demo">${alert("note", "Note", "Note", "<p>x</p>")}</section>`
      );
    });

    it("is still an alert after the blank line that ends the step", () => {
      expect(
        rendered("@1. Step\n>  Do this.\n\n> [!NOTE]\n> A note.")
      ).toContain(`</ol>${alert("note", "Note", "Note", "<p>A note.</p>")}`);
    });
  });

  // remark's ruby plugin rebuilds a ruby from its source text, so whatever an earlier plugin did inside the braces is lost: abbr and the delimiter plugins have to come after it.
  describe("the inline plugins apply inside a ruby", () => {
    it("abbreviates a base and a reading", () => {
      expect(rendered("*[HTML]: Hyper Text\n\n{HTML|ruby} {漢字|HTML}")).toBe(
        '<p><ruby><abbr title="Hyper Text">HTML</abbr><rt>ruby</rt></ruby> <ruby>漢字<rt><abbr title="Hyper Text">HTML</abbr></rt></ruby></p>'
      );
    });

    it("formats a base", () => {
      expect(rendered("{==漢字==|かんじ}")).toBe(
        "<p><ruby><mark>漢字</mark><rt>かんじ</rt></ruby></p>"
      );
    });

    it("formats a reading", () => {
      expect(rendered("{a|==a== ++b++ --c-- [[K]]}")).toBe(
        "<p><ruby>a<rt><mark>a</mark> <ins>b</ins> <del>c</del> <kbd>K</kbd></rt></ruby></p>"
      );
    });
  });

  // Sätteri's tabs plugin writes a label and its panel's `aria-label` when it runs, from the label as it is then, so it has to run after the inline plugins. In remark and markdown-it the label is read later; the case is the same for all three.
  describe("a tab's label is read after the inline plugins have formatted it", () => {
    it("formats the label and names the panel with its text", () => {
      const html = rendered(
        "% ==Hot== [[K]] tab\n> body\n% {漢字|かんじ} ||s||\n> x"
      );
      expect(html).toContain("<mark>Hot</mark> <kbd>K</kbd> tab</label>");
      expect(html).toContain(
        `<ruby>漢字<rt>かんじ</rt></ruby> ${spoiler("s")}</label>`
      );
      expect(html).toContain('aria-label="Hot K tab"');
      expect(html).toContain('aria-label="漢字かんじ s"');
    });
  });

  // A prompt's preview is its text rendered as part of the page. remark and Sätteri build it in a plugin of its own, which has to run before the inline plugins for them to reach the preview.
  describe("a prompt's preview is formatted like the rest of the page", () => {
    it("applies the inline plugins inside it", () => {
      expect(
        rendered(
          "```prompt\nSay ==hi== to {漢字|かんじ} with [[K]] --x-- ++y++.\n```"
        )
      ).toContain(
        "<p>Say <mark>hi</mark> to <ruby>漢字<rt>かんじ</rt></ruby> with <kbd>K</kbd> <del>x</del> <ins>y</ins>.</p>"
      );
    });
  });

  // markdown-it claims a key when the parser reaches `[[`, so delimiters inside it never pair with ones outside. remark and Sätteri match that only when kbd runs before the plugins whose delimiters could cross the brackets.
  describe("a key's brackets isolate the delimiters inside it", () => {
    it.each([
      ["--[[a--]]--", "<p><del><kbd>a--</kbd></del></p>"],
      ["++[[a++]]++", "<p><ins><kbd>a++</kbd></ins></p>"],
      ["[[a --b]] c--", "<p><kbd>a --b</kbd> c--</p>"],
      ["==[[a==]]==", "<p><mark><kbd>a==</kbd></mark></p>"],
      ["[[a ==b]] c==", "<p><kbd>a ==b</kbd> c==</p>"],
      ["||[[a||]]||", `<p>${spoiler("<kbd>a||</kbd>")}</p>`]
    ])("%s", (input, expected) => {
      expect(rendered(input)).toBe(expected);
    });

    it("still formats a balanced pair inside the key", () => {
      expect(rendered("[[--a--]] [[==b==]]")).toBe(
        "<p><kbd><del>a</del></kbd> <kbd><mark>b</mark></kbd></p>"
      );
    });
  });

  // A plugin that splits a text node hands the pieces on without their source positions, so it must also hand on which characters were escaped, or the next plugin reads `\==` as a delimiter.
  describe("an escaped delimiter is text, whichever plugin ran before the one that reads it", () => {
    it.each([
      ["--a-- \\==b==", "<p><del>a</del> ==b==</p>"],
      ["--\\++a++--", "<p><del>++a++</del></p>"],
      ["[[k]] \\||a||", "<p><kbd>k</kbd> ||a||</p>"],
      [
        "*[HTML]: Hyper Text\n\nHTML \\==a==",
        '<p><abbr title="Hyper Text">HTML</abbr> ==a==</p>'
      ]
    ])("%s", (input, expected) => {
      expect(rendered(input)).toBe(expected);
    });
  });

  // remark and Sätteri read a definition from a paragraph that is one plain line of text, so abbr has to run before the plugins that would format that line. It is why abbr cannot move after alerts and attrs, which would settle two of the cases pinned below.
  describe("an abbreviation's definition is read before the other plugins format it", () => {
    it("keeps another plugin's delimiters in the title as written", () => {
      expect(rendered("*[a]: Hyper ==Text== [[K]] --x--\n\na z")).toBe(
        '<p><abbr title="Hyper ==Text== [[K]] --x--">a</abbr> z</p>'
      );
    });
  });

  // GFM reads `[ ]` and `[x]` while remark and Sätteri parse, before any plugin; task-lists reads the other markers, and every box in markdown-it, after. The inline plugins, attrs and abbr have to find an item's text without its box either way, so task-lists comes before them in the remark and Sätteri presets (in markdown-it its rule runs before theirs wherever it is added), and before prompt in the markdown-it preset, whose rule parses a preview's text where this one looks for boxes.
  describe("a task item's text is read without its box", () => {
    it("by the inline plugins", () => {
      expect(
        rendered("- [?] ==m== [[K]] --d-- ++i++ ||s|| {漢字|かんじ}")
      ).toBe(
        `<ul class="contains-task-list">${item("?", "Question", `<mark>m</mark> <kbd>K</kbd> <del>d</del> <ins>i</ins> ${spoiler("s")} <ruby>漢字<rt>かんじ</rt></ruby>`)}</ul>`
      );
    });

    it("by attrs, which put the task's class after the block's", () => {
      expect(rendered("- [?] a {.cls}\n- [x] b {.cls}")).toBe(
        '<ul class="contains-task-list"><li class="cls task-list-item" data-task="?"><input type="checkbox" disabled aria-label="Question"> a</li><li class="cls task-list-item"><input type="checkbox" checked disabled> b</li></ul>'
      );
    });

    it("by abbr", () => {
      expect(rendered("*[x]: ex\n\n- [x] x\n- [?] x")).toBe(
        `<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" checked disabled> <abbr title="ex">x</abbr></li>${item(
          "?",
          "Question",
          '<abbr title="ex">x</abbr>'
        )}</ul>`
      );
    });

    it("in a prompt's preview", () => {
      expect(rendered("```prompt\n- [?] Ask\n```")).toContain(
        `<div class="markdown-prompt-preview"><ul class="contains-task-list">${item("?", "Question", "Ask")}</ul></div>`
      );
    });

    it("in a tab's panel and a step's body", () => {
      expect(rendered("% Tab\n> - [/] a")).toContain(
        `<section class="markdown-tabs-panel" aria-label="Tab"><ul class="contains-task-list">${item("/", "In progress", "a")}</ul></section>`
      );
      expect(rendered("@1. Step\n> - [!] a")).toContain(
        `<div class="markdown-steps-body"><ul class="contains-task-list">${item("!", "Important", "a")}</ul></div>`
      );
    });

    it("in an alert", () => {
      expect(rendered("> [!NOTE]\n> - [-] a")).toBe(
        alert(
          "note",
          "Note",
          "Note",
          `<ul class="contains-task-list">${item("-", "Cancelled", "a")}</ul>`
        )
      );
    });

    // GFM's own task list, which markdown-it now renders the same through the set.
    it("as GFM renders it, in every engine", () => {
      expect(rendered("- [ ] todo\n- [x] done")).toBe(
        '<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox" disabled> todo</li><li class="task-list-item"><input type="checkbox" checked disabled> done</li></ul>'
      );
    });
  });

  // Known differences no order of plugins removes. Each is pinned so a change in any engine shows up here; when one is fixed in its plugin, move the case to the groups above.
  describe("pinned: where the engines still differ", () => {
    // The next two are no longer differences, kept here as the cases that used to be. markdown-it replaces terms after inline parsing, so an alert's keyword and an attribute block are read before a term in them is wrapped. remark's and Sätteri's abbr once had to run first, while a definition was still one plain line of text; it reads definitions from their source now, so the presets run it after alerts and attrs, in markdown-it's order.
    it("an abbreviation equal to an alert's keyword leaves the alert an alert, in every engine", () => {
      const input = "*[NOTE]: A note abbr\n\n> [!NOTE]\n> body NOTE";
      const term = '<abbr title="A note abbr">NOTE</abbr>';
      const expected = alert("note", "Note", "Note", `<p>body ${term}</p>`);
      expect(md(input)).toBe(expected);
      expect(rm(input)).toBe(expected);
      expect(sat(input)).toBe(expected);
    });

    it("a term inside an attribute block is part of the block, in every engine", () => {
      const definition = "*[HTML]: Hyper Text\n\n";
      const term = '<abbr title="Hyper Text">HTML</abbr>';
      const paragraph = `${definition}Text HTML {.HTML}`;
      expect(md(paragraph)).toBe(`<p class="HTML">Text ${term}</p>`);
      expect(sat(paragraph)).toBe(md(paragraph));
      expect(rm(paragraph)).toBe(md(paragraph));

      const value = `${definition}Text {data-x="HTML"}`;
      expect(md(value)).toBe('<p data-x="HTML">Text</p>');
      expect(sat(value)).toBe(md(value));
      expect(rm(value)).toBe(md(value));
    });

    // No longer a difference, kept here as the case that used to be one. remark parses a ruby with the document and Sätteri's ruby plugin runs first, so by the time abbr runs the definition is not one plain line of text. abbr reads a definition from its source, as markdown-it does, so what the title holds does not matter.
    it("a definition whose title holds a ruby is still a definition, in every engine", () => {
      const input = "*[a]: Hyper {x|y}\n\na z";
      const defined = '<p><abbr title="Hyper {x|y}">a</abbr> z</p>';
      expect(md(input)).toBe(defined);
      expect(rm(input)).toBe(defined);
      expect(sat(input)).toBe(defined);
    });

    // No longer differences, kept here as the cases that used to be ones: markdown-it read `[^1]: Note.` as a link reference definition and left bare URLs as text, until the preset added mdit-gfm.
    it("footnotes are GFM's, in every preset", () => {
      expect(rendered("Text[^1] and x^2^.\n\n[^1]: Note.")).toBe(
        '<p>Text<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup> and x<sup>2</sup>.</p><section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label"><a class="anchor" aria-hidden="true" tabindex="-1" href="#footnote-label"></a>Footnotes</h2><ol><li id="user-content-fn-1"><p>Note. <a href="#user-content-fnref-1" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p></li></ol></section>'
      );
    });

    it("bare URLs are GFM's too", () => {
      expect(rendered("see www.example.com now")).toBe(
        '<p>see <a href="http://www.example.com">www.example.com</a> now</p>'
      );
    });

    // GFM's strikethrough is `<del>` in every preset, and the preset keeps single tildes for subscript: a run of three tildes is text.
    it("strikes through with `<del>` and leaves `~` to subscript", () => {
      expect(rendered("~~gone~~ and H~2~O and ~~~x~~~")).toBe(
        "<p><del>gone</del> and H<sub>2</sub>O and ~~~x~~~</p>"
      );
    });

    // remark and Sätteri run the `==`, `++`, `--` and `||` spans over the tree after GFM has made a bare URL a link, so they form inside its text. markdown-it's span rules read the source while the URL is read, and a URL is one piece of text there.
    it("a span written inside a bare URL is formed only in remark and Sätteri", () => {
      const input = "see www.a.com/==x== now";
      expect(md(input)).toBe(
        '<p>see <a href="http://www.a.com/==x==">www.a.com/==x==</a> now</p>'
      );
      expect(rm(input)).toBe(
        '<p>see <a href="http://www.a.com/==x==">www.a.com/<mark>x</mark></a> now</p>'
      );
      expect(sat(input)).toBe(rm(input));
    });

    // `[[k]](url)` is a link in GFM, whose text is `[k]`, and remark's and Sätteri's kbd plugins take the link apart into a key and the text after it, so the URL, a link's destination, stays text. markdown-it's kbd rule reads `[[k]]` before any link, and the URL after it is a bare URL.
    it("a URL in brackets right after a key is linked only in markdown-it", () => {
      const input = "[[k]](www.a.com)";
      expect(md(input)).toBe(
        '<p><kbd>k</kbd>(<a href="http://www.a.com">www.a.com</a>)</p>'
      );
      expect(rm(input)).toBe("<p><kbd>k</kbd>(www.a.com)</p>");
      expect(sat(input)).toBe(rm(input));
    });

    // Each engine writes a column's alignment its own way; none is a plugin's doing.
    it("an aligned table column is written three ways", () => {
      const input = "| a |\n| :-: |\n| 1 |";
      expect(md(input)).toContain('<th style="text-align:center">a</th>');
      expect(rm(input)).toContain('<th align="center">a</th>');
      expect(sat(input)).toContain('<th style="text-align: center">a</th>');
    });
  });

  // A tag opens only at the start of its parent's content or after whitespace. An alert puts its icon at the start of its title, which is decoration, not content: a tag that starts the title has to stay one whichever engine built the alert, and whichever of the two plugins ran first. Icons are on here, as they are by default.
  describe("a tag starts an alert's title, icon or not", () => {
    const withIcons = [markdownIt(), remark(), satteri()];
    const tag = '<a class="tag" href="#urgent">#urgent</a>';

    it.each([
      ["a plain alert", "> [!NOTE] #urgent fix\n> body"],
      ["a foldable alert", "> [!TIP]- #urgent fix\n> body"],
      ["a title that is only a tag", "> [!WARNING] #urgent"]
    ])("in %s", (_name, input) => {
      const html = withIcons.map((render) => render(input));
      expect(html).toStrictEqual(html.map(() => html[0]));
      expect(html[0]).toContain(`</svg>${tag}`);
    });

    it("and without icons", () => {
      expect(rendered("> [!NOTE] #urgent fix\n> body")).toContain(
        `aria-label="#urgent fix">${tag} fix</p>`
      );
    });
  });

  // markdown-it's footnotes are tokens the preset's later plugins read like any others: the Footnotes heading is a heading to slug, autolink-headings and sectionize, which mdit-gfm has to come before, and a note's text is inline text to every inline plugin.
  describe("footnotes from GFM with the other plugins", () => {
    it("gives the Footnotes heading its anchor, inside the section it ends", () => {
      expect(rendered("# Title\n\nText[^1]\n\n[^1]: Note.")).toBe(
        '<section data-depth="1"><h1 id="title"><a class="anchor" aria-hidden="true" tabindex="-1" href="#title"></a>Title</h1><p>Text<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup></p><section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label"><a class="anchor" aria-hidden="true" tabindex="-1" href="#footnote-label"></a>Footnotes</h2><ol><li id="user-content-fn-1"><p>Note. <a href="#user-content-fnref-1" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p></li></ol></section></section>'
      );
    });

    it("reads abbreviations, tags, spans and block ids in a note", () => {
      const input =
        "*[HTML]: Hyper Text\n\nA[^1] #tag\n\n[^1]: HTML ==m== ++i++ ~~d~~ [[K]] ||s|| #in ^blk";
      expect(rendered(input)).toBe(
        `<p>A<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup> <a class="tag" href="#tag">#tag</a></p><section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label"><a class="anchor" aria-hidden="true" tabindex="-1" href="#footnote-label"></a>Footnotes</h2><ol><li id="user-content-fn-1"><p id="^blk"><abbr title="Hyper Text">HTML</abbr> <mark>m</mark> <ins>i</ins> <del>d</del> <kbd>K</kbd> ${spoiler("s")} <a class="tag" href="#in">#in</a> <a href="#user-content-fnref-1" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p></li></ol></section>`
      );
    });

    // A reference is no text of the title or label it is written in: an accessible name and a tab group's id are made from the text around it. markdown-it rendered a tab's label to find its text, and read the reference's number into it. A heading's slug is the exception in every engine: it is made from the heading as rendered, number included.
    it.each([
      ["a heading", "# Title[^1]\n\n[^1]: n", 'id="title1"'],
      ["a tab's label", "% One[^1]\n> a\n\n[^1]: n", 'aria-label="One"'],
      ["a step's title", "@1. Step[^1]\n> a\n\n[^1]: n", "Step<sup>"],
      ["an alert's title", "> [!NOTE] T[^1]\n> b\n\n[^1]: n", 'aria-label="T"'],
      ["a caption", "text\n~: cap[^1]\n\n[^1]: n", "cap<sup>"],
      ["a term", "Term[^1]\n: d\n\n[^1]: n", "<dt>Term<sup>"]
    ])("reads a reference in %s alike", (_name, input, holds) => {
      expect(rm(input)).toBe(md(input));
      expect(sat(input)).toBe(md(input));
      expect(md(input)).toContain(holds);
    });

    it("keeps an alert in a note, and a reference in an alert", () => {
      const input = "> [!NOTE]\n> A[^1]\n\n[^1]: n\n\n    > [!TIP]\n    > t";
      expect(rendered(input)).toBe(
        `${alert("note", "Note", "Note", '<p>A<sup><a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref aria-describedby="footnote-label">1</a></sup></p>')}<section data-footnotes class="footnotes"><h2 class="sr-only" id="footnote-label"><a class="anchor" aria-hidden="true" tabindex="-1" href="#footnote-label"></a>Footnotes</h2><ol><li id="user-content-fn-1"><p>n</p>${alert("tip", "Tip", "Tip", "<p>t</p>")}<a href="#user-content-fnref-1" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></li></ol></section>`
      );
    });
  });
});
