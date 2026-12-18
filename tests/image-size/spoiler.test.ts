import { describe, expect, it } from "vite-plus/test";
import { engines, markdownIt, remark, satteri } from "../presets/engines.js";
import { only } from "./presets.js";

const spoiler = (content: string): string =>
  `<label class="markdown-spoiler"><input type="checkbox" class="markdown-spoiler-toggle" aria-label="spoiler"><span class="markdown-spoiler-content">${content}</span></label>`;

describe.each(engines)("image-size + spoiler (%s)", (_engine, render) => {
  const html = render(only(`imageSize`, `spoiler`));

  // The spoiler's two pipes are outside the image, so the single `|` inside is the size's.
  it("hides a sized image", () => {
    expect(html("||![a|100](u.jpg)||")).toBe(
      `<p>${spoiler('<img src="u.jpg" alt="a" width="100">')}</p>`
    );
  });

  it("hides a sized image beside text", () => {
    expect(html("A ||twist ![a|100x50](u.jpg)|| here")).toBe(
      `<p>A ${spoiler('twist <img src="u.jpg" alt="a" width="100" height="50">')} here</p>`
    );
  });
});

// An image's alt is its description's plain text, without a spoiler's pipes, in every engine; the size after it is read from that text. remark and Sätteri run the spoiler plugin before this one, as markdown-it has read the spoiler before its size rule runs, so a size written inside the pipes is read too.
describe("image-size + spoiler: a spoiler inside the description", () => {
  const options = only(`imageSize`, `spoiler`);

  it.each([
    ["![a ||b|| c|100](u.jpg)", "a b c"],
    ["![||a|100||](u.jpg)", "a"]
  ])("%j has the alt %j and the width in every engine", (input, alt) => {
    const expected = `<p><img src="u.jpg" alt="${alt}" width="100"></p>`;
    expect(markdownIt(options)(input)).toBe(expected);
    expect(remark(options)(input)).toBe(expected);
    expect(satteri(options)(input)).toBe(expected);
  });
});
