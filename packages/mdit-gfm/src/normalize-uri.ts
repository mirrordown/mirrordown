const isAsciiAlphanumeric = (code: number): boolean =>
  (code >= 0x30 && code <= 0x39) ||
  (code >= 0x41 && code <= 0x5a) ||
  (code >= 0x61 && code <= 0x7a);

// The ASCII characters a URL keeps as they are.
const SAFE = /[!#$&-;=?-Z_a-z~]/;

/**
 * A URL with every character a URL cannot hold percent-encoded and well-formed `%XX` escapes kept, as micromark's `normalizeUri` writes it: remark-gfm's footnote ids and link addresses go through it, and Sätteri writes the same.
 */
export const normalizeUri = (value: string): string => {
  let result = ``;
  let start = 0;
  let index = 0;
  while (index < value.length) {
    const code = value.charCodeAt(index);
    let replace = ``;
    let skip = 0;
    if (
      code === 0x25 &&
      isAsciiAlphanumeric(value.charCodeAt(index + 1)) &&
      isAsciiAlphanumeric(value.charCodeAt(index + 2))
    ) {
      skip = 2;
    } else if (code < 0x80) {
      if (!SAFE.test(String.fromCharCode(code))) {
        replace = String.fromCharCode(code);
      }
    } else if (code > 0xd7_ff && code < 0xe0_00) {
      const next = value.charCodeAt(index + 1);
      if (code < 0xdc_00 && next > 0xdb_ff && next < 0xe0_00) {
        replace = String.fromCharCode(code, next);
        skip = 1;
      } else {
        replace = `�`;
      }
    } else {
      replace = String.fromCharCode(code);
    }
    if (replace) {
      result += value.slice(start, index) + encodeURIComponent(replace);
      start = index + skip + 1;
    }
    index += skip + 1;
  }
  return result + value.slice(start);
};
