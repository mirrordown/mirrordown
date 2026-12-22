// The data tables' optional client script: import it once per page. Without it a data table is a plain table that scrolls in its frame, and nothing on it looks clickable. With it, each header becomes a button that sorts the rows by its column: ascending, then descending, then back to the author's order. Numbers sort by the value the plugin wrote in `data-value`, so `5 ms` comes before `2 s`; other columns sort as text, with the numbers in it compared as numbers. Tables that client-side navigation swaps in are upgraded too.

const FRAME = `.markdown-data-table`;

// Set on each frame once it is upgraded. On the element, not in this module: a page can load the script twice (from two of the packages, a bundler's duplicate, a dev server's reload), and a second copy must not give a header a second button, where one click would sort twice.
const UPGRADED = Symbol.for(`mirrordown.data-tables`);

type Direction = `ascending` | `descending`;

// A header's name for the announcement: its text without the arrow's emoji.
const nameOf = (header: HTMLElement): string => {
  const copy = header.cloneNode(true);
  if (!(copy instanceof HTMLElement)) return ``;
  for (const arrow of copy.querySelectorAll(`.markdown-data-arrow`)) {
    arrow.remove();
  }
  return copy.textContent.trim();
};

// A column sorts by number when it holds a number and nothing else but the gaps the plugin marked.
const isNumeric = (
  rows: readonly HTMLTableRowElement[],
  column: number
): boolean => {
  let found = false;
  for (const row of rows) {
    const cell = row.cells[column];
    if (cell?.dataset.value !== undefined) found = true;
    else if (cell?.dataset.missing === undefined) return false;
  }
  return found;
};

const upgrade = (frame: HTMLElement): void => {
  const marked: HTMLElement & { [UPGRADED]?: true } = frame;
  if (marked[UPGRADED]) return;
  const table = frame.querySelector(`table`);
  const headRow = table?.tHead?.rows[0];
  const body = table?.tBodies[0];
  if (!table || !headRow || !body) return;
  marked[UPGRADED] = true;

  // The author's order, to come back to exactly.
  const original = [...body.rows];
  const headers = [...headRow.cells];
  const collator = new Intl.Collator(
    frame.closest(`[lang]`)?.getAttribute(`lang`) ?? undefined,
    { numeric: true }
  );
  const live = document.createElement(`div`);
  live.className = `markdown-data-live`;
  live.setAttribute(`aria-live`, `polite`);
  frame.append(live);
  let sorted: { column: number; direction: Direction } | undefined;

  const sort = (column: number): void => {
    // Ascending first, then descending, then the author's order.
    const direction: Direction | undefined =
      sorted?.column === column
        ? sorted.direction === `ascending`
          ? `descending`
          : undefined
        : `ascending`;
    sorted = direction ? { column, direction } : undefined;
    for (const header of headers) header.removeAttribute(`aria-sort`);
    const header = headers[column];
    if (!direction || !header) {
      body.append(...original);
      live.textContent = `Rows in their original order`;
      return;
    }
    header.setAttribute(`aria-sort`, direction);
    const sign = direction === `ascending` ? 1 : -1;
    const rows = isNumeric(original, column)
      ? original.toSorted((a, b) => {
          const first = a.cells[column]?.dataset.value;
          const second = b.cells[column]?.dataset.value;
          // A gap stays last, whichever way the column is sorted.
          if (first === undefined || second === undefined) {
            return Number(first === undefined) - Number(second === undefined);
          }
          return (Number(first) - Number(second)) * sign;
        })
      : original.toSorted(
          (a, b) =>
            collator.compare(
              a.cells[column]?.textContent ?? ``,
              b.cells[column]?.textContent ?? ``
            ) * sign
        );
    body.append(...rows);
    // A header that holds only an arrow has no name of its own, so it goes by its place.
    const name = nameOf(header) || `column ${column + 1}`;
    live.textContent = `Sorted by ${name}, ${direction}`;
  };

  headers.forEach((header, column) => {
    // A header with nothing in it would make a button with no name.
    if (header.textContent.trim() === ``) return;
    const button = document.createElement(`button`);
    button.type = `button`;
    button.className = `markdown-data-sort`;
    button.append(...header.childNodes);
    const icon = document.createElement(`span`);
    icon.className = `markdown-data-sort-icon`;
    icon.setAttribute(`aria-hidden`, `true`);
    button.append(icon);
    header.append(button);
    button.addEventListener(`click`, () => sort(column));
  });
};

const upgradeAll = (root: ParentNode): void => {
  for (const frame of root.querySelectorAll<HTMLElement>(FRAME)) upgrade(frame);
};

upgradeAll(document);
new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node instanceof HTMLElement) {
        if (node.matches(FRAME)) upgrade(node);
        else upgradeAll(node);
      }
    }
  }
}).observe(document.documentElement, { childList: true, subtree: true });

// A module, so its names stay out of the global scope.
export {};
