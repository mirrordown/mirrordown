// A project that uses the preset and every markdown-it plugin through the packages' built declarations. `markdown-it-types.test.ts` type-checks it once against markdown-it 15's own types and once against 14's `@types/markdown-it`: the declarations must name only what both have.
import MarkdownIt from "markdown-it";
import {
  mirrordown,
  type MirrordownOptions
} from "@mirrordown/preset-markdown-it";
import { abbr } from "@mirrordown/mdit-abbr";
import { attrs } from "@mirrordown/mdit-attrs";
import { autolinkHeadings } from "@mirrordown/mdit-autolink-headings";
import { blockIds } from "@mirrordown/mdit-block-ids";
import { caption } from "@mirrordown/mdit-caption";
import { cjkBreaks } from "@mirrordown/mdit-cjk-breaks";
import { cjkFriendly } from "@mirrordown/mdit-cjk-friendly";
import { copyCode } from "@mirrordown/mdit-copy-code";
import { dl } from "@mirrordown/mdit-definition-list";
import { del } from "@mirrordown/mdit-del";
import { fileTree } from "@mirrordown/mdit-file-tree";
import { gfm } from "@mirrordown/mdit-gfm";
import { githubAlerts } from "@mirrordown/mdit-github-alerts";
import { imageSize } from "@mirrordown/mdit-image-size";
import { inlineSvg } from "@mirrordown/mdit-inline-svg";
import { ins } from "@mirrordown/mdit-ins";
import { kbd } from "@mirrordown/mdit-kbd";
import { lightbox } from "@mirrordown/mdit-lightbox";
import { mark } from "@mirrordown/mdit-mark";
import { mermaidPele } from "@mirrordown/mdit-mermaid-pele";
import { prompt } from "@mirrordown/mdit-prompt";
import { ruby } from "@mirrordown/mdit-ruby";
import { sectionize } from "@mirrordown/mdit-sectionize";
import { slug } from "@mirrordown/mdit-slug";
import { spoiler } from "@mirrordown/mdit-spoiler";
import { squeezeParagraphs } from "@mirrordown/mdit-squeeze-paragraphs";
import { steps } from "@mirrordown/mdit-steps";
import { sub } from "@mirrordown/mdit-sub";
import { sup } from "@mirrordown/mdit-sup";
import { tabIcons } from "@mirrordown/mdit-tab-icons";
import { tabs } from "@mirrordown/mdit-tabs";
import { tags } from "@mirrordown/mdit-tags";
import { taskLists } from "@mirrordown/mdit-task-lists";
import { unwrapImages } from "@mirrordown/mdit-unwrap-images";

const options: MirrordownOptions = { slug: { prefix: `doc-` }, kbd: false };

export const preset: string = new MarkdownIt()
  .use(mirrordown, options)
  .render(`# Title`);

export const plugins: string = new MarkdownIt()
  .use(abbr)
  .use(attrs, { rule: [`heading`] })
  .use(autolinkHeadings, { behavior: `wrap` })
  .use(blockIds)
  .use(caption)
  .use(cjkBreaks)
  .use(cjkFriendly)
  .use(copyCode, {})
  .use(dl)
  .use(del)
  .use(fileTree, {})
  .use(gfm, { strikethrough: false })
  .use(githubAlerts, { icons: false })
  .use(imageSize)
  .use(inlineSvg, { maxImageSize: 1024 })
  .use(ins)
  .use(kbd)
  .use(lightbox, {})
  .use(mark, {})
  // The option's type reaches the callback: `token` is the plugin's token type, not an implicit `any`.
  .use(mermaidPele, { errorFallback: (token) => token.content })
  .use(prompt, {})
  .use(ruby, { rp: [`(`, `)`] })
  .use(sectionize)
  .use(slug, { prefix: `doc-` })
  .use(spoiler)
  .use(squeezeParagraphs)
  .use(steps, {})
  .use(sub)
  .use(sup)
  .use(tabIcons, {})
  .use(tabs, { containerClass: `tabs` })
  .use(tags, { href: (name) => `/tags/${name}` })
  .use(taskLists, {})
  .use(unwrapImages)
  .render(`text`);
