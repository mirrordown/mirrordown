import { describe, expect, it } from "vite-plus/test";
import MarkdownIt from "markdown-it";
import { engines } from "./engines.js";

// An image's alt is its description's plain text. markdown-it runs its inline rules inside the description and writes the alt from the text they leave, so no span's markers are in it; remark and Sätteri hold the alt as a string the parser wrote, and each span plugin takes its markers out of it the same way. The plugins that read the alt afterwards (image-size, lightbox) read the same text in all three.
const options = {
  slug: false,
  autolinkHeadings: false,
  sectionize: false,
  copyCode: false
} as const;

describe.each(engines)(
  "an image's alt with the presets (%s)",
  (_engine, make) => {
    const render = make(options);

    it.each([
      // Every span plugin's markers, beside the parser's own emphasis.
      ["![*a* --b-- ++c++ ==d== [[E]] ||f||](x.png)", "a b c d E f"],
      // A colour marker names a variant, so it is not text either; a label's emoji is.
      ["![==🟢 a== ==🐛 Bug==](x.png)", " a 🐛 Bug"],
      // An image in a link, and one in another's description.
      ["[![==a==](x.png)](/u)", "a"],
      ["![a ![--b--](y.png)](x.png)", "a b"],
      // An escaped marker or one written as a character reference is text, whatever surrounds it.
      ["![*\\==a==*](x.png)", "==a=="],
      ["![==a== &#61;=b==](x.png)", "a ==b=="]
    ])("%j has the alt %j", (input, alt) => {
      expect(render(input)).toContain(` alt="${alt}"`);
    });

    it("reads a size from the description without the markers", () => {
      expect(render("![==a==|100](x.png)")).toBe(
        `<img src="x.png" alt="a" width="100">`
      );
    });

    it("gives the lightbox's images the alt without the markers", () => {
      const html = render("!![==a==](x.png)");
      expect(html.match(/ alt="a"/g)).toHaveLength(2);
      expect(html).not.toContain(`==`);
    });

    it("reads a spoiler in a table cell, where its pipes are written escaped", () => {
      expect(render("| h |\n| - |\n| ![a \\|\\|b\\|\\|](x.png) |")).toContain(
        `<td><img src="x.png" alt="a b"></td>`
      );
    });
  }
);

// A code span in a description is CommonMark's, not a plugin's. markdown-it 14 writes an alt from its text tokens only and leaves the code span out; markdown-it 15 keeps its text, as remark and Sätteri do. The presets follow the markdown-it they run on, so this reads what the installed one does and pins the rest: our markers are out of the alt either way.
describe("a code span in an image's description", () => {
  const input = "![a `b` --c--](x.png)";
  const keepsCode = new MarkdownIt()
    .render("![`b`](x.png)")
    .includes(`alt="b"`);
  it.each(engines)("%s", (engine, make) => {
    expect(make(options)(input)).toBe(
      engine === "markdown-it" && !keepsCode
        ? `<img src="x.png" alt="a  c">`
        : `<img src="x.png" alt="a b c">`
    );
  });
});
