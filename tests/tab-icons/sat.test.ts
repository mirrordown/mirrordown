import { describe, expect, it } from "vite-plus/test";
import { markdownToHtml } from "satteri";
import { satteriGithubAlerts } from "../../packages/sat-github-alerts/src";
import { satteriTabs } from "../../packages/sat-tabs/src";
import {
  BUILTIN_TAB_ICONS,
  tabIconMarkup
} from "../../packages/core/src/tab-icons";
import { satteriTabIcons } from "../../packages/sat-tab-icons/src";
import { normalizeHtml } from "../utils/index.js";
import { fixture } from "./options.js";

describe("tab-icons/sat", () => {
  it.each(fixture.cases())(
    "tab-icons (sätteri): $name",
    ({ input, expected }) => {
      const { html } = markdownToHtml(input, {
        features: { gfm: false, frontmatter: false, smartPunctuation: false },
        mdastPlugins: [satteriTabs()],
        hastPlugins: [satteriTabIcons()]
      });
      expect(normalizeHtml(html)).toBe(expected);
    }
  );

  // The plugin reads groups two ways: without the container class in the source it pairs each label with its panel as it visits them in document order, and with the class written (an attribute block may have put it on any element) it reads each group's rows. Both must give a label the same icon and its panel the same name.
  it.each(fixture.cases())(
    "tab-icons (sätteri): $name, with the container class named in the document",
    ({ input, expected }) => {
      const { html } = markdownToHtml(`${input}\n\nmarkdown-tabs\n`, {
        features: { gfm: false, frontmatter: false, smartPunctuation: false },
        mdastPlugins: [satteriTabs()],
        hastPlugins: [satteriTabIcons()]
      });
      expect(normalizeHtml(html)).toBe(
        normalizeHtml(`${expected}\n<p>markdown-tabs</p>`)
      );
    }
  );

  // Labels and panels are paired as they are visited: a group's panels come after all its labels, and a group nested in a panel comes between its parent's panels. A label after a nested group must still take its own panel's name, not the nested group's.
  it("pairs each label with its own panel around nested groups", () => {
    const { html } = markdownToHtml(
      `% npm\n> % yarn\n> > yarn add\n> % pnpm\n> > pnpm add\n% bun\n> bun add\n`,
      {
        features: { gfm: false, frontmatter: false, smartPunctuation: false },
        mdastPlugins: [satteriTabs()],
        hastPlugins: [satteriTabIcons()]
      }
    );
    for (const name of [`npm`, `yarn`, `pnpm`, `bun`] as const) {
      expect(html).toContain(
        `${tabIconMarkup(BUILTIN_TAB_ICONS[name])}${name}</label>`
      );
    }
  });

  // An attribute block can give another block the group class with a character reference, which the source doesn't spell: that block is not a group and has no labels, so it must not take the panel of the group it sits in.
  it("pairs labels with panels around a block given the group class by a character reference", () => {
    const { html } = markdownToHtml(
      `% A\n> > [!NOTE]\n> > x\n> {class="markdown&#45;tabs"}\n% npm\n> two\n% yarn\n> three\n`,
      {
        features: {
          gfm: false,
          frontmatter: false,
          smartPunctuation: false,
          attributes: true
        },
        mdastPlugins: [satteriTabs(), satteriGithubAlerts()],
        hastPlugins: [satteriTabIcons()]
      }
    );
    expect(html).toContain(`<div class="markdown-alert markdown-tabs"`);
    for (const name of [`npm`, `yarn`] as const) {
      expect(html).toContain(
        `${tabIconMarkup(BUILTIN_TAB_ICONS[name])}${name}</label>`
      );
    }
  });
});
