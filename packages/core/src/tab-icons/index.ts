// Tab icons, shared by the markdown-it, rehype and Sätteri plugins: which icon a tab label gets, and the markup it renders as. A label names its icon with a marker (`[!npm] Install`), or, without one, its text is matched to an icon, as vitepress-plugin-group-icons matches its code-group labels (MIT, © 2024-present Leo): a keyword as a whole word of the label, else a file name or extension it ends with.
import { mermaidSvg } from "../mermaid-pele.js";
import { BUILTIN_TAB_ICONS } from "./builtin.js";
import type { TabIcon, TabIconsOptions } from "./types.js";

export { BUILTIN_TAB_ICONS };
export type { TabIcon, TabIconsOptions };

/** The class each icon's `<svg>` takes. */
export const TAB_ICON_CLASS = "markdown-tab-icon";

// A marker at the start of a label: `[!keyword]`, then spaces.
const MARKER = /^\[!(?<keyword>[^\]\s]+)\][ \t]*/;

// The marker that turns matching off for one label.
const NONE = `none`;

const escapeRegExp = (value: string): string =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/g, `\\$&`);

// A keyword matches a whole word, optionally followed by a `js`, `rc` or `ignore` suffix or digits: `vite` matches `vite.config.ts`, `Vite 8` and `VitePress`, but not `invite.ts`.
const keywordPattern = (keyword: string): RegExp =>
  new RegExp(
    `(?<![a-z])${escapeRegExp(keyword)}(?:js|rc|ignore)?(?![a-z])`,
    `i`
  );

// An extension that isn't at the end of the label: `.env` matches `.env.local`, but `.c` doesn't match `test.c456789`.
const extensionPattern = (extension: string): RegExp =>
  new RegExp(
    `${/^[a-z0-9]/i.test(extension) ? `(?<![a-z0-9])` : ``}${escapeRegExp(extension)}(?![a-z0-9])`,
    `i`
  );

/** What a tab label becomes: its icon, if it has one, and its text without its marker. */
export interface TabLabelIcon {
  icon: TabIcon | undefined;
  /** The marker at the start of the label's text (`[!npm] `), to remove from it, or `""`. */
  marker: string;
  /** The label's text without its marker: the marker's keyword when nothing else is left. */
  label: string;
}

/**
 * A resolver for tab labels' icons under a plugin's options. Given a label's plain text, it returns the icon for its `[!keyword]` marker (an unknown keyword isn't a marker; `[!none]` gives no icon), or, without one, the icon its text matches: the longest keyword that is a whole word of the label (case-insensitive, also after splitting camelCase), else the longest file name or extension it ends with, else one in it. Your icons come before the built-in ones. `lead` is the text the label's markup starts with, `""` when it starts with an element: a marker counts only when that text starts with it, so one inside markup (`**[!npm]**`) or split by it (`[!n**p**m]`) stays as written, and an engine can always cut the marker off that first text node. One case is read across nodes: a keyword the abbr plugin wrapped (`[!`, the abbreviation, `] Install`), where the engines pass the three texts joined and take the marker out of the three.
 */
export const createTabIconResolver = (
  options: TabIconsOptions = {}
): ((label: string, lead?: string) => TabLabelIcon) => {
  const { builtin = true, match = true } = options;
  // An icon's markup takes its class and `aria-hidden` on its `<svg>` root, so anything else (an `<img>`, an XML declaration or a comment before the `<svg>`) would render unsized and be announced. It is refused here, when the plugin is created, with the key at fault.
  const isSvg = (markup: unknown): boolean =>
    typeof markup === `string` && /^\s*<svg\b/.test(markup);
  // What a caller without the types may have passed.
  const given: Record<
    string,
    string | { light?: unknown; dark?: unknown } | null | undefined
  > = options.icons ?? {};
  for (const [key, icon] of Object.entries(given)) {
    // `undefined` is left alone: it takes a built-in icon away.
    if (icon === undefined) continue;
    const parts = typeof icon === `object` ? [icon?.light, icon?.dark] : [icon];
    if (!parts.every(isSvg)) {
      throw new TypeError(
        `tab-icons: the icon for "${key}" must be SVG markup that starts with <svg, or a { light, dark } pair of such markup`
      );
    }
  }
  // Keys are matched without regard to case, so they're merged that way too: `NPM` replaces the built-in `npm`.
  const custom = Object.fromEntries(
    Object.entries(options.icons ?? {}).map(([key, icon]) => [
      key.toLowerCase(),
      icon
    ])
  );
  // Yours first, then the built-in ones you didn't replace: the sort by length below is stable, so of two keywords of one length yours is tried first.
  const icons: Record<string, TabIcon> = {
    ...custom,
    ...(builtin ? BUILTIN_TAB_ICONS : {}),
    ...custom
  };
  const byLength = (
    entries: Array<[string, TabIcon]>
  ): Array<[string, TabIcon]> =>
    entries.sort(([a], [b]) => b.length - a.length);
  const keywords = byLength(
    Object.entries(icons).filter(([key]) => !key.includes(`.`))
  ).map(([key, icon]) => [keywordPattern(key), icon] as const);
  const extensions = (
    source: Record<string, TabIcon>
  ): Array<readonly [string, RegExp, TabIcon]> =>
    byLength(Object.entries(source).filter(([key]) => key.includes(`.`))).map(
      ([key, icon]) => [key.toLowerCase(), extensionPattern(key), icon] as const
    );
  // Your extensions first, so a custom `.vitepress` matches `.vitepress/config.ts` before the built-in `.ts` does.
  const extensionGroups = [
    extensions(custom),
    extensions(builtin ? BUILTIN_TAB_ICONS : {})
  ];
  const named = new Map(
    Object.entries(icons).map(([key, icon]) => [key.toLowerCase(), icon])
  );

  const matchText = (label: string): TabIcon | undefined => {
    const words = [
      label,
      label.replaceAll(
        /(?<lower>[a-z0-9])(?<upper>[A-Z])/g,
        `$<lower> $<upper>`
      )
    ];
    const keyword = keywords.find(([pattern]) =>
      words.some((word) => pattern.test(word))
    );
    if (keyword) return keyword[1];
    const lower = label.toLowerCase();
    for (const group of extensionGroups) {
      const found =
        group.find(([extension]) => lower.endsWith(extension)) ??
        group.find(([, pattern]) => pattern.test(label));
      if (found) return found[2];
    }
    return undefined;
  };

  return (label, lead = label) => {
    const marker = MARKER.exec(label);
    const keyword = marker?.groups?.keyword?.toLowerCase();
    if (
      marker &&
      keyword &&
      (keyword === NONE || named.has(keyword)) &&
      lead.startsWith(marker[0].trimEnd())
    ) {
      const rest = label.slice(marker[0].length);
      return {
        icon: keyword === NONE ? undefined : named.get(keyword),
        marker: marker[0],
        label: rest || (keyword === NONE ? `` : (marker[1] ?? ``))
      };
    }
    return {
      icon: match ? matchText(label) : undefined,
      marker: ``,
      label
    };
  };
};

/**
 * The markup for a tab icon, to go before the label's text: the `<svg>` with the icon class and `aria-hidden` (the label names the tab), or, for a light and dark pair, both, marked `data-scheme="light"` and `"dark"` for the stylesheet to show one.
 */
// A pair renders both variants for now. Icons that adapt with `light-dark()` would need one SVG each, and a single sprite sheet recolored through SVG link parameters (https://pepelsbey.dev/articles/svg-link-params/) would need none per label; the `TabIcon` type leaves room for both.
export const tabIconMarkup = (icon: TabIcon): string => {
  const svg = (markup: string, scheme?: string): string =>
    mermaidSvg(markup.trim(), [
      [`class`, TAB_ICON_CLASS],
      [`aria-hidden`, `true`],
      ...(scheme ? ([[`data-scheme`, scheme]] as Array<[string, string]>) : [])
    ]);
  return typeof icon === `string`
    ? svg(icon)
    : svg(icon.light, `light`) + svg(icon.dark, `dark`);
};
