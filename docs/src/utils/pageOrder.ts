interface Page {
  id: string;
  data: { root?: boolean };
}

/**
 * The order of the docs pages, shared by the sidebar and the previous and next links so the two agree: by section, then the section's root page, then by path. Without the root rule, a page whose name sorts before the root's (`introduction/benchmarks` before `introduction/getting-started`) would come before the page that introduces the section.
 */
const section = ({ id }: Page): string => id.split(`/`).at(0) ?? id;

export const byPageOrder = (a: Page, b: Page): number =>
  section(a).localeCompare(section(b)) ||
  Number(Boolean(b.data.root)) - Number(Boolean(a.data.root)) ||
  a.id.localeCompare(b.id);
