// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference types="vite/client" />
import { describe, expect, it } from "vite-plus/test";
import { userEvent } from "vite-plus/test/browser";
import MarkdownIt from "markdown-it";
import { dataTables } from "../../packages/mdit-data-tables/src";
import css from "../../packages/mdit-data-tables/src/data-tables.css?inline";

// Sorting only exists in a browser: the client script's buttons, the order it puts the rows in, and what it tells a screen reader.
const style = document.createElement(`style`);
style.textContent = css;
document.head.append(style);

const render = (source: string): HTMLElement => {
  const host = document.createElement(`div`);
  host.innerHTML = new MarkdownIt().use(dataTables).render(source);
  document.body.append(host);
  const frame = host.querySelector<HTMLElement>(`.markdown-data-table`);
  if (!frame) throw new Error(`no data table`);
  return frame;
};

// Times written in two units, a gap, and names that only sort right with their numbers read as numbers.
const frame = render(
  [
    `| Name | Time ⬇️ |`,
    `| --- | --- |`,
    `| item 10 | 2 s |`,
    `| item 9 | — |`,
    `| item 1 | 5 ms |`,
    `| item 2 | 40 ms |`
  ].join(`\n`)
);
const headers = (): HTMLTableCellElement[] => [
  ...frame.querySelectorAll<HTMLTableCellElement>(`thead th`)
];
const names = (): string[] =>
  [...frame.querySelectorAll(`tbody tr`)].map(
    (row) => row.firstElementChild?.textContent ?? ``
  );
const button = (column: number): HTMLButtonElement => {
  const found = headers()[column]?.querySelector(`button`);
  if (!found) throw new Error(`no button in column ${column}`);
  return found;
};
const sorts = (): Array<string | null> =>
  headers().map((header) => header.getAttribute(`aria-sort`));
const announced = (): string =>
  frame.querySelector(`.markdown-data-live`)?.textContent ?? ``;
const AUTHOR = [`item 10`, `item 9`, `item 1`, `item 2`];

describe(`data-tables client`, () => {
  // Without the script nothing may look or announce itself as sortable: a header that claims to sort and doesn't is worse than none.
  it(`leaves the headers as text until the script loads`, () => {
    expect(frame.querySelector(`button`)).toBe(null);
    expect(sorts()).toStrictEqual([null, null]);
  });

  it(`makes each header a button, keeping its arrow`, async () => {
    await import(`../../packages/mdit-data-tables/src/client`);
    expect(button(0).textContent).toBe(`Name`);
    expect(button(1).querySelector(`.markdown-data-arrow`)?.textContent).toBe(
      `⬇️`
    );
  });

  // Numbers sort by what they mean: 5 ms before 40 ms before 2 s, though "2" < "40" < "5" as text. A gap has no place in either order, so it stays last both ways.
  it(`sorts numbers by value, gaps last, ascending then descending`, async () => {
    await userEvent.click(button(1));
    expect(names()).toStrictEqual([`item 1`, `item 2`, `item 10`, `item 9`]);
    expect(sorts()).toStrictEqual([null, `ascending`]);
    expect(announced()).toBe(`Sorted by Time, ascending`);
    await userEvent.click(button(1));
    expect(names()).toStrictEqual([`item 10`, `item 2`, `item 1`, `item 9`]);
    expect(sorts()).toStrictEqual([null, `descending`]);
  });

  // The third press gives the table back exactly as written: the author's order often carries meaning (a ranking, a chronology) no column holds.
  it(`restores the author's order on the third press`, async () => {
    await userEvent.click(button(1));
    expect(names()).toStrictEqual(AUTHOR);
    expect(sorts()).toStrictEqual([null, null]);
    expect(announced()).toBe(`Rows in their original order`);
  });

  // Text with numbers in it sorts as people read it: item 2 before item 10. Only the sorted header says it is sorted.
  it(`sorts text with its numbers read as numbers, one header sorted at a time`, async () => {
    await userEvent.click(button(1));
    await userEvent.click(button(0));
    expect(names()).toStrictEqual([`item 1`, `item 2`, `item 9`, `item 10`]);
    expect(sorts()).toStrictEqual([`ascending`, null]);
    await userEvent.click(button(0));
    await userEvent.click(button(0));
    expect(names()).toStrictEqual(AUTHOR);
  });

  // A header with no text would become a button with no name, which a screen reader can only call "button".
  it(`leaves an empty header alone`, async () => {
    const other = render(`| | a ⬆️ |\n| --- | --- |\n| x | 1 |\n| y | 2 |`);
    await expect.poll(() => other.querySelectorAll(`button`).length).toBe(1);
    expect(other.querySelector(`th`)?.querySelector(`button`)).toBe(null);
  });

  // A corner header often holds only the table's arrow. Its button still sorts, so what a screen reader hears must still say which column moved: "Sorted by , ascending" names nothing.
  it(`names a header that holds only an arrow by its place`, async () => {
    const other = render(`| ↕️ | a |\n| --- | --- |\n| y | 1 |\n| x | 2 |`);
    await expect.poll(() => other.querySelectorAll(`button`).length).toBe(2);
    await userEvent.click(
      other.querySelector<HTMLButtonElement>(`button`) ?? button(0)
    );
    expect(other.querySelector(`.markdown-data-live`)?.textContent).toBe(
      `Sorted by column 1, ascending`
    );
  });

  // A page can load the script twice: here from a second package, whose copy is a module of its own. A header with two buttons, or one with two listeners, would sort twice on one press and skip straight to descending.
  describe(`when the script is loaded a second time`, () => {
    it(`a header keeps one button, and one press sorts once`, async () => {
      await import(`../../packages/remd-data-tables/src/client`);
      expect(headers()[1]?.querySelectorAll(`button`)).toHaveLength(1);
      expect(frame.querySelectorAll(`.markdown-data-live`)).toHaveLength(1);
      await userEvent.click(button(1));
      expect(sorts()).toStrictEqual([null, `ascending`]);
      await userEvent.click(button(1));
      await userEvent.click(button(1));
    });

    // Both copies watch the page for new tables, as client-side navigation adds them.
    it(`a table added afterwards gets one button per header`, async () => {
      const added = render(
        `| Name | n ⬆️ |\n| --- | --- |\n| a | 2 |\n| b | 1 |`
      );
      await expect.poll(() => added.querySelectorAll(`button`).length).toBe(2);
      await userEvent.click(
        added.querySelectorAll<HTMLButtonElement>(`button`)[1] ?? button(1)
      );
      expect(added.querySelectorAll(`th`)[1]?.getAttribute(`aria-sort`)).toBe(
        `ascending`
      );
    });
  });
});
