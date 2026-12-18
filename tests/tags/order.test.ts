import { describe, expect, it } from "vite-plus/test";
import { markdownToHtml, type MdastPluginInstance } from "satteri";
import { satteriKbd } from "../../packages/sat-kbd/src";
import { satteriMark } from "../../packages/sat-mark/src";
import { satteriSteps } from "../../packages/sat-steps/src";
import { satteriTabs } from "../../packages/sat-tabs/src";
import { satteriTags } from "../../packages/sat-tags/src";

// Sätteri's tags plugin lists a document's tags without reading the tree again: it places each tag it makes by the indices of its parent and ancestors, and its own among the parent's children, and sorts by that. The list must be the one a reading of the finished tree in document order gives, which is what a plugin listed right after it reads here, including where other plugins have moved nodes away from where they were written (tabs puts every label before the panels).

interface Node {
  type: string;
  children?: readonly Node[];
}

type Hook = NonNullable<MdastPluginInstance["after"]>;

// Synchronous, so `markdownToHtml` returns its result directly.
const reread: { name: string; after: (...args: Parameters<Hook>) => void } = {
  name: `reread`,
  after(root, ctx) {
    const found: string[] = [];
    const read = (node: Node): void => {
      const [first] = node.children ?? [];
      if (
        node.type === `tag` &&
        first &&
        `value` in first &&
        typeof first.value === `string`
      ) {
        found.push(first.value.slice(1));
        return;
      }
      for (const child of node.children ?? []) read(child);
    };
    read(root);
    ctx.data.reread = found;
  }
};

const lists = (input: string): [unknown, unknown] => {
  const { data } = markdownToHtml(input, {
    features: { gfm: true, frontmatter: false, smartPunctuation: false },
    mdastPlugins: [
      satteriKbd(),
      satteriMark(),
      satteriSteps(),
      satteriTabs(),
      satteriTags(),
      reread
    ]
  });
  return [data.tags, data.reread];
};

const inputs: [name: string, input: string][] = [
  [`around and inside emphasis`, `#a *#b* #c *x #d **#e** #f* #g`],
  [`in a link's neighbours`, `#a [#not](x) #b *[#no](y) #c*`],
  [
    `across blocks`,
    `# #h1 *#h2*\n\n- #l1 *#l2*\n  - #l3\n\n> #q1\n> *#q2*\n\n| #t1 | *#t2* |\n| --- | --- |\n| #t3 | #t4 |\n\n#p1 ==#p2== [[#k1]] #p3`
  ],
  [`in a footnote`, `#a[^1] #b\n\n[^1]: #f1 *#f2*\n\n#c`],
  [
    `in tabs, whose labels come before their panels`,
    `#before\n\n% #l1\n> #p1 *#p2*\n% #l2 *#l3*\n> #p3\n>\n> %% #n1\n> > #n2\n> %% #n3\n> > #n4\n\n#after`
  ],
  [`in steps`, `#a\n\n@1. #s1 *#s2*\n>  #b1 *#b2*\n@1. #s3\n>  #b3\n\n#z`],
  [`many in one run`, `#a #b #c\n#d *#e #f* #g\n#h`]
];

describe("tags (sätteri): the list follows the finished tree", () => {
  it.each(inputs)("%s", (_name, input) => {
    const [listed, read] = lists(input);
    expect(listed).toEqual(read);
  });
});
