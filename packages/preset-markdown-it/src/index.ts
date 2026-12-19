import type { MarkdownIt } from "@mirrordown/core/markdown-it";
import { abbr } from "@mirrordown/mdit-abbr";
import { attrs, type AttrsOptions } from "@mirrordown/mdit-attrs";
import {
  autolinkHeadings,
  type AutolinkHeadingsOptions
} from "@mirrordown/mdit-autolink-headings";
import { blockIds } from "@mirrordown/mdit-block-ids";
import { caption } from "@mirrordown/mdit-caption";
import { cjkBreaks } from "@mirrordown/mdit-cjk-breaks";
import { cjkFriendly } from "@mirrordown/mdit-cjk-friendly";
import { copyCode, type CopyCodeOptions } from "@mirrordown/mdit-copy-code";
import {
  dataTables,
  type DataTablesOptions
} from "@mirrordown/mdit-data-tables";
import { dl } from "@mirrordown/mdit-definition-list";
import { del } from "@mirrordown/mdit-del";
import { fileTree, type FileTreeOptions } from "@mirrordown/mdit-file-tree";
import { gfm, type GfmOptions } from "@mirrordown/mdit-gfm";
import { prompt, type PromptOptions } from "@mirrordown/mdit-prompt";
import {
  githubAlerts,
  type AlertOptions
} from "@mirrordown/mdit-github-alerts";
import { imageSize } from "@mirrordown/mdit-image-size";
import { ins } from "@mirrordown/mdit-ins";
import { kbd } from "@mirrordown/mdit-kbd";
import { lightbox, type LightboxOptions } from "@mirrordown/mdit-lightbox";
import { mark, type MarkOptions } from "@mirrordown/mdit-mark";
import {
  mermaidPele,
  type MermaidPeleOptions
} from "@mirrordown/mdit-mermaid-pele";
import { ruby, type RubyOptions } from "@mirrordown/mdit-ruby";
import { sectionize } from "@mirrordown/mdit-sectionize";
import { slug, type SlugOptions } from "@mirrordown/mdit-slug";
import { spoiler } from "@mirrordown/mdit-spoiler";
import { squeezeParagraphs } from "@mirrordown/mdit-squeeze-paragraphs";
import { steps, type StepsOptions } from "@mirrordown/mdit-steps";
import { sub } from "@mirrordown/mdit-sub";
import { sup } from "@mirrordown/mdit-sup";
import { tabs, type TabsOptions } from "@mirrordown/mdit-tabs";
import { tags, type TagsOptions } from "@mirrordown/mdit-tags";
import { taskLists, type TaskListsOptions } from "@mirrordown/mdit-task-lists";
import { tabIcons, type TabIconsOptions } from "@mirrordown/mdit-tab-icons";
import { unwrapImages } from "@mirrordown/mdit-unwrap-images";

/** Every feature is on by default: `false` turns one off, an options object configures it. */
export interface MirrordownOptions {
  abbr?: boolean;
  attrs?: boolean | AttrsOptions;
  autolinkHeadings?: boolean | AutolinkHeadingsOptions;
  blockIds?: boolean;
  caption?: boolean;
  cjkBreaks?: boolean;
  cjkFriendly?: boolean;
  copyCode?: boolean | CopyCodeOptions;
  dataTables?: boolean | DataTablesOptions;
  definitionList?: boolean;
  del?: boolean;
  fileTree?: boolean | FileTreeOptions;
  /** GitHub Flavored Markdown's footnotes, bare URLs and `<del>` strikethrough, which markdown-it lacks or renders otherwise; its tables are markdown-it's own. */
  gfm?: boolean | GfmOptions;
  githubAlerts?: boolean | AlertOptions;
  imageSize?: boolean;
  ins?: boolean;
  kbd?: boolean;
  lightbox?: boolean | LightboxOptions;
  mark?: boolean | MarkOptions;
  mermaidPele?: boolean | MermaidPeleOptions;
  prompt?: boolean | PromptOptions;
  ruby?: boolean | RubyOptions;
  sectionize?: boolean;
  slug?: boolean | SlugOptions;
  spoiler?: boolean;
  squeezeParagraphs?: boolean;
  steps?: boolean | StepsOptions;
  sub?: boolean;
  sup?: boolean;
  tabs?: boolean | TabsOptions;
  tags?: boolean | TagsOptions;
  tabIcons?: boolean | TabIconsOptions;
  taskLists?: boolean | TaskListsOptions;
  unwrapImages?: boolean;
}

/**
 * The full Mirrordown suite as one markdown-it plugin: `md.use(mirrordown, options)`. `inline-svg` is not included: it reads files from disk, so add `@mirrordown/mdit-inline-svg` yourself where that fits.
 */
export const mirrordown = (
  md: MarkdownIt,
  options: MirrordownOptions = {}
): void => {
  // `true` (or unset) uses the plugin's defaults.
  const configured = <O extends object>(
    setting: boolean | O | undefined,
    plugin: (md: MarkdownIt, options?: O) => void
  ): void => {
    if (setting === false) return;
    md.use(plugin, setting === true ? undefined : setting);
  };
  const on = (
    setting: boolean | undefined,
    plugin: (md: MarkdownIt) => void
  ): void => {
    if (setting !== false) md.use(plugin);
  };

  // tab-icons finds the tabs plugin's groups by class, so it takes the tabs plugin's `containerClass` unless given its own.
  const tabsClass =
    typeof options.tabs === `object` ? options.tabs.containerClass : undefined;
  const tabIconsSetting =
    options.tabIcons === false || tabsClass === undefined
      ? options.tabIcons
      : {
          containerClass: tabsClass,
          ...(typeof options.tabIcons === `object` ? options.tabIcons : {})
        };

  // Anywhere in the list: it amends what `scanDelims` answers after the other plugins' overrides of it (mdit-sub's), so every delimiter takes its rule.
  on(options.cjkFriendly, cjkFriendly);
  on(options.abbr, abbr);
  // Its rule runs right before `linkify` wherever it is listed: after the rules that make or change an image's description (ruby's verbatim alt, a prompt's preview, an alert's title), before the alert label that reads it and before the image plugins below (caption, lightbox, unwrap-images). Before attrs, whose rule sits there too: an attribute block's `title` then follows the size, as in remark and Sätteri.
  on(options.imageSize, imageSize);
  // Before prompt: both read a list item's text right after inline parsing, and markdown-it runs the rules added there in the reverse of the order they were added, so prompt has to parse a preview's text before this looks for boxes in it. Its rule also runs before attrs and abbr wherever it is added, so they read an item's text without its box, as they read GFM's tasks in the other engines.
  configured(options.taskLists, taskLists);
  // Before slug, so explicit `{#id}` attributes win.
  configured(options.attrs, attrs);
  on(options.definitionList, dl);
  on(options.del, del);
  configured(options.githubAlerts, githubAlerts);
  on(options.ins, ins);
  on(options.kbd, kbd);
  configured(options.mark, mark);
  configured(options.ruby, ruby);
  configured(options.steps, steps);
  on(options.spoiler, spoiler);
  on(options.sub, sub);
  on(options.sup, sup);
  configured(options.tabs, tabs);
  // After tabs and attrs: it reads the labels they leave.
  configured(tabIconsSetting, tabIcons);
  // Registered after abbr and alerts: each puts a core rule straight after `linkify`, where the one registered last runs first. Tags are read before abbreviations are marked, as in the other presets, and before an alert's title is labelled.
  configured(options.tags, tags);
  // After github-alerts and abbr: all three add a rule right after `linkify`, and the one added last runs first, so block-ids takes a marker off an alert's title before the alert's label is read from it, and before abbr reads the text. Its rule runs after attrs whatever the order (an id written with `{#name}` is the block's), and before caption and slug, which add theirs at the end of the chain (a heading a marker names keeps that id).
  on(options.blockIds, blockIds);
  // After the containers, whose blocks it captions.
  on(options.caption, caption);
  // Its footnotes are written at the end of the core chain, after caption's rule (a caption in a footnote is its last block, so the back-links follow it) and before the rules below, which change the page's markup where remark's rehype plugins do, footnotes included: sectionize, slug and autolink-headings treat the footnotes' heading as the other presets do. Its other rules sit where they need to wherever it is added: bare URLs are linked right after inline parsing, before tags, abbr and block-ids read the text, and footnote references are read before links.
  configured(options.gfm, gfm);
  configured(options.mermaidPele, mermaidPele);
  configured(options.fileTree, fileTree);
  configured(options.prompt, prompt);
  configured(options.copyCode, copyCode);
  // Its rule goes at the end of the core chain, so after attrs, whose blocks leave the cells and put their classes on the table, and after the inline plugins whose text it reads, as remark and Sätteri run it after all their mdast plugins. With copy-code, as the other presets list it among their tree plugins; it reads only tables, which the rules after it leave alone.
  configured(options.dataTables, dataTables);
  on(options.sectionize, sectionize);
  // Before autolink-headings, which links to the ids slug sets.
  configured(options.slug, slug);
  configured(options.autolinkHeadings, autolinkHeadings);
  configured(options.lightbox, lightbox);
  on(options.unwrapImages, unwrapImages);
  // Its rule goes at the end of the core chain, so after caption's, which joins a table caption's rows with soft breaks; every other rule that reads a block's lines runs earlier wherever it is registered. Before squeeze-paragraphs, which stays last: a removed break never leaves a paragraph empty.
  on(options.cjkBreaks, cjkBreaks);
  on(options.squeezeParagraphs, squeezeParagraphs);
};
