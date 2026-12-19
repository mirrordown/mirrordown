import { describe, expect, it } from "vite-plus/test";
import {
  markdownToHtml,
  type HastContent,
  type HastVisitorInstance
} from "satteri";
import { satteriGithubAlerts } from "../../packages/sat-github-alerts/src";
import { satteriTabs } from "../../packages/sat-tabs/src";
import {
  BUILTIN_TAB_ICONS,
  tabIconMarkup
} from "../../packages/core/src/tab-icons";
import { satteriTabIcons } from "../../packages/sat-tab-icons/src";
import { normalizeHtml } from "../utils/index.js";
import { fixture } from "./options.js";

// A hast plugin listed before tab-icons, putting a group of its own in place of the paragraph `group`: an element the tabs plugin didn't render, with the group's class and rows of its own elements, as an attribute block decoded from text can give a block the class without the source spelling it.
type ElementVisit = Extract<
  NonNullable<HastVisitorInstance[`element`]>,
  { filter: string[] }
>[`visit`];

const el = (
  tagName: string,
  className: string[],
  children: HastContent[],
  properties: Record<string, unknown> = {}
): HastContent =>
  ({
    type: `element`,
    tagName,
    properties: { className, ...properties },
    children
  }) as HastContent;

const craft =
  (className: string[], lead: HastContent[], [label, panel]: string[]) =>
  () => ({
    name: `craft`,
    element: {
      filter: [`p`],
      visit(...[p, ctx]: Parameters<ElementVisit>): void {
        if (ctx.textContent(p) !== `group`) return;
        ctx.replaceNode(
          p,
          el(`div`, className, [
            ...lead,
            el(
              `div`,
              [`markdown-tabs-labels`],
              [
                el(
                  label,
                  [`markdown-tabs-label`],
                  [{ type: `text`, value: `npm` }]
                )
              ]
            ),
            el(
              `div`,
              [`markdown-tabs-panels`],
              [el(panel, [`markdown-tabs-panel`], [], { ariaLabel: `npm` })]
            )
          ])
        );
      }
    }
  });

// A group of tabs labelled `npm`, rendered with the plugin given.
const render = (plugin: ReturnType<typeof satteriTabIcons>): string =>
  markdownToHtml(`% npm\n> a\n`, {
    mdastPlugins: [satteriTabs()],
    hastPlugins: [plugin]
  }).html;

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

  // A group the tabs plugin didn't render is read as the walk of the whole tree read every group: its rows and their children by class, whatever their elements. Only the tabs plugin's own groups are paired as they are visited, known by their class coming first and their two rows; anything else with the class is read the old way, or its labels would lose their icons.
  it.each([
    {
      shape: `its class not first`,
      className: [`note`, `markdown-tabs`],
      lead: [],
      tags: [`span`, `div`]
    },
    {
      shape: `a third child`,
      className: [`markdown-tabs`],
      lead: [el(`p`, [], [{ type: `text`, value: `Note` }])],
      tags: [`span`, `div`]
    },
    // Its labels and panels are visited as the tabs plugin's are: read with the group, they must not be given a second icon.
    {
      shape: `a <label> and a <section> of its own`,
      className: [`note`, `markdown-tabs`],
      lead: [],
      tags: [`label`, `section`]
    }
  ])(
    "gives icons to a group the tabs plugin didn't render: $shape",
    ({ className, lead, tags }) => {
      const { html } = markdownToHtml(`group\n`, {
        hastPlugins: [craft(className, lead, tags), satteriTabIcons()]
      });
      const [label = ``] = tags;
      expect(html).toContain(
        `<${label} class="markdown-tabs-label">${tabIconMarkup(BUILTIN_TAB_ICONS.npm)}npm</${label}>`
      );
    }
  );

  // A label matched by its name alone keeps its markup by name, across documents, for the plugin instance that matched it: an instance given its own icon for the name must not get another instance's.
  it("keeps the icons of each plugin instance its own", () => {
    const custom = `<svg viewBox="0 0 1 1"><path d="M0 0h1v1H0z"/></svg>`;
    const builtin = satteriTabIcons();
    const mine = satteriTabIcons({ icons: { npm: custom } });
    const npm = `${tabIconMarkup(BUILTIN_TAB_ICONS.npm)}npm</label>`;
    expect(render(builtin)).toContain(npm);
    expect(render(mine)).toContain(`${tabIconMarkup(custom)}npm</label>`);
    expect(render(builtin)).toContain(npm);
  });
});
