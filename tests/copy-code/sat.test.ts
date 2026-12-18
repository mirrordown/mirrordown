import { describe, expect, it } from "vite-plus/test";
import {
  markdownToHtml,
  type HastContent,
  type HastVisitorInstance
} from "satteri";
import { copyCodeIds } from "../../packages/core/src";
import { satteriCopyCode } from "../../packages/sat-copy-code/src";
import { normalizeHtml } from "../utils/index.js";
import { fixture } from "./options.js";

describe("copy-code/sat", () => {
  it.each(fixture.cases())(
    "copy-code (sätteri): $name",
    ({ input, expected }) => {
      const { html } = markdownToHtml(input, {
        features: { gfm: false, frontmatter: false, smartPunctuation: false },
        hastPlugins: [satteriCopyCode()]
      });
      expect(normalizeHtml(html)).toBe(expected);
    }
  );
});

// A hast plugin listed before copy-code, rebuilding each code block's children: what markdown doesn't build, but a highlighter or another plugin may.
type ElementVisit = Extract<
  NonNullable<HastVisitorInstance[`element`]>,
  { filter: string[] }
>[`visit`];

const rebuild = (children: (code: HastContent) => HastContent[]) => () => ({
  name: `rebuild`,
  element: {
    filter: [`pre`],
    visit(...[pre, ctx]: Parameters<ElementVisit>): void {
      const [code] = pre.children;
      if (code) ctx.setField(pre, `children`, children(code));
    }
  }
});

const BUTTON = `class="markdown-copy-code"`;

describe("copy-code/sat: the blocks it finds", () => {
  // The plugin visits every element in document order and takes the element right after a `<pre>` for the `<pre>`'s only element child. A `<code>` further down, inside another element, is not a code block's.
  it("gives no button to a <pre> whose one element holds the <code>", () => {
    const { html } = markdownToHtml("```js\nlet a\n```\n", {
      hastPlugins: [
        rebuild((code) => [
          {
            type: `element`,
            tagName: `span`,
            properties: {},
            children: [code]
          } as HastContent
        ]),
        satteriCopyCode()
      ]
    });
    expect(normalizeHtml(html)).toBe(
      `<pre><span><code class="language-js">let a\n</code></span></pre>`
    );
  });

  // Only element children are counted: text beside the `<code>` leaves it the block's code, and its text is the code's alone.
  it("gives a button to a <pre> with text beside its <code>", () => {
    const { html } = markdownToHtml("```js\nlet a\n```\n", {
      hastPlugins: [
        rebuild((code) => [{ type: `text`, value: `\n` }, code]),
        satteriCopyCode()
      ]
    });
    expect(html).toContain(BUTTON);
    expect(html).toContain(`commandfor="${copyCodeIds()(`let a`)}"`);
  });
});
