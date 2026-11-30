export function parseCases(
  fixtureMd: string
): Array<{ name: string; input: string }> {
  const sections: Array<{ name: string; input: string }> = [];
  const pattern = /<!--\s*@case:\s*(.+?)\s*-->/g;
  let match: RegExpExecArray | null;
  let lastName = "";
  let lastEnd = 0;

  while ((match = pattern.exec(fixtureMd)) !== null) {
    if (lastName) {
      sections.push({
        name: lastName,
        input: fixtureMd.slice(lastEnd, match.index).trim()
      });
    }
    lastName = match[1].trim();
    lastEnd = match.index + match[0].length;
  }

  if (lastName) {
    sections.push({ name: lastName, input: fixtureMd.slice(lastEnd).trim() });
  }

  return sections;
}

// A tag, allowing `>` inside quoted attribute values.
const TAG = /<(?:[^"'>]|"[^"]*"|'[^']*')*>/g;

// Engines spell character references differently, and plugins can't change
// that: markdown-it writes `&lt;` `&amp;` `&quot;` `&gt;`, while hast writes
// `&#x3C;` `&#x26;` and leaves `"` and `>` bare in text. An apostrophe is bare
// in markdown-it's attributes and escaped in hast's (`&#x27;`); attribute values
// are double-quoted, so it's safe bare everywhere. Unify the spellings so
// fixtures compare plugin output, not serializer style. Text gets `"` and `>`
// decoded (both are safe unescaped there); inside tags `<` and `>` are decoded
// too (hast leaves both bare in attribute values, where they need no escape),
// but a quote in an attribute value must stay escaped. A raw `&`, or a raw `<`
// in text, is never produced, so a missing escape still fails.
const canonicalReferences = (html: string): string => {
  const spelling = (s: string): string =>
    s
      .replaceAll(/&#(?:x3c|60);/gi, "&lt;")
      .replaceAll(/&#(?:x26|38);/gi, "&amp;")
      .replaceAll(/&#(?:x22|34);/gi, "&quot;")
      .replaceAll(/&#(?:x3e|62);/gi, "&gt;")
      .replaceAll(/&#(?:x27|39);/gi, "'");
  let out = "";
  let last = 0;
  for (const match of html.matchAll(TAG)) {
    out += spelling(html.slice(last, match.index))
      .replaceAll("&quot;", '"')
      .replaceAll("&gt;", ">");
    out += spelling(match[0]).replaceAll("&lt;", "<").replaceAll("&gt;", ">");
    last = match.index + match[0].length;
  }
  return (
    out +
    spelling(html.slice(last)).replaceAll("&quot;", '"').replaceAll("&gt;", ">")
  );
};

// Engines differ in the line breaks they put between block tags (markdown-it writes one after each block, hast writes none), so whitespace between two tags is dropped when it holds a line break. Nothing else is: a plain space between inline tags (`</em> <code>`) and a non-breaking space (`<li>&nbsp;</li>`, which `\s` would match) are content, and an engine that loses either must fail. A soft line break between two inline tags is the one case this still hides.
export function normalizeHtml(html: string): string {
  const joined = canonicalReferences(html).replaceAll(
    />[ \t\f]*[\n\r][ \t\n\f\r]*</g,
    "><"
  );
  // The ends are trimmed with a scan, not with `/^[ \t\n\f\r]+|[ \t\n\f\r]+$/g`: that pattern tries the end of the text from every character of a long run of spaces inside it, which took seconds on a 50,000-space run and made every engine look slow.
  const space = " \t\n\f\r";
  let start = 0;
  let end = joined.length;
  while (start < end && space.includes(joined.charAt(start))) start++;
  while (end > start && space.includes(joined.charAt(end - 1))) end--;
  return joined.slice(start, end);
}

export function parseFixture(
  fixtureMd: string,
  fixtureHtml: string
): Array<{ name: string; input: string; expected: string }> {
  const split = (content: string): Array<{ name: string; content: string }> => {
    const sections: Array<{ name: string; content: string }> = [];
    const pattern = /<!--\s*@case:\s*(.+?)\s*-->/g;
    let match: RegExpExecArray | null;
    let lastName = "";
    let lastEnd = 0;

    while ((match = pattern.exec(content)) !== null) {
      if (lastName) {
        sections.push({
          name: lastName,
          content: content.slice(lastEnd, match.index).trim()
        });
      }
      lastName = match[1].trim();
      lastEnd = match.index + match[0].length;
    }

    if (lastName) {
      sections.push({ name: lastName, content: content.slice(lastEnd).trim() });
    }

    return sections;
  };

  const inputs = split(fixtureMd);
  const expecteds = split(fixtureHtml);

  // Pair by name, not position, so a missing, extra, or reordered case fails
  // loudly instead of silently comparing against a neighbour's expectation.
  const byName = new Map<string, string>();
  for (const { name, content } of expecteds) {
    if (byName.has(name)) throw new Error(`Duplicate expected case: ${name}`);
    byName.set(name, content);
  }
  const names = new Set<string>();
  const cases = inputs.map(({ name, content }) => {
    if (names.has(name)) throw new Error(`Duplicate fixture case: ${name}`);
    names.add(name);
    const expected = byName.get(name);
    if (expected === undefined) throw new Error(`No expected case: ${name}`);
    return { name, input: content, expected: normalizeHtml(expected) };
  });
  const extra = [...byName.keys()].filter((name) => !names.has(name));
  if (extra.length > 0) {
    throw new Error(`Expected cases without a fixture: ${extra.join(", ")}`);
  }
  return cases;
}
