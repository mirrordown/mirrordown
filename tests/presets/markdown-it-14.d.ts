// `markdown-it-14` is markdown-it 14 installed under another name, for `markdown-it-majors.test.ts`, and it ships no types. The test only builds an instance, adds the preset and renders, which markdown-it 15's types describe as well.
declare module "markdown-it-14" {
  import MarkdownIt from "markdown-it";

  export default MarkdownIt;
}
