<!-- @case: basic word -->

--Delete--

<!-- @case: start of sentence -->

--Delete me-- and leave me

<!-- @case: end of sentence -->

leave me and --Delete me--

<!-- @case: middle of sentence -->

leave me and --Delete me-- and leave me

<!-- @case: multiple del -->

--first deleted-- and --second deleted--

<!-- @case: spaces prevent match -->

foo -- bar -- baz

<!-- @case: adjacent to word chars -->

foo--bar--baz

<!-- @case: wrapping strong -->

--**bold deleted**--

<!-- @case: wrapping emphasis -->

--_italic deleted_--

<!-- @case: inside strong -->

**--deleted inside bold--**

<!-- @case: inside emphasis -->

_--deleted inside italic--_

<!-- @case: in heading -->

## --Deleted heading--

<!-- @case: in list items -->

- --first item--
- --second item--

<!-- @case: in blockquote -->

> --blockquote content--

<!-- @case: mixed inline content -->

--**bold** and regular--

<!-- @case: unclosed opening -->

foo --bar

<!-- @case: escaped opening delimiter is literal -->

\--text--

<!-- @case: escaped closing delimiter is literal -->

--text\--

<!-- @case: escaped backslash keeps the delimiter -->

\\--text--

<!-- @case: an odd-length run leaves its extra marker outside the span -->

---a---

<!-- @case: a closer pairs with the nearest opener -->

--a --b--

<!-- @case: spans nest -->

--a --b-- c--

<!-- @case: a run between spaces neither opens nor closes -->

--a --- b--

<!-- @case: a dash written as a character reference does not open a span -->

&#45;-a--

<!-- @case: a dash written as a character reference does not close a span -->

--a&#45;-

<!-- @case: referenced dashes are literal text -->

&#45;&#45;a&#45;&#45;

<!-- @case: a referenced dash between two runs is the span's content -->

--&#45;--

<!-- @case: an escaped character after a run counts as punctuation -->

a--\*b--

<!-- @case: an escaped character before a run counts as punctuation -->

--a\*--b

<!-- @case: a character reference after a run counts as punctuation -->

a--&eacute;b--

<!-- @case: a character reference before a run counts as punctuation -->

--a&eacute;--b

<!-- @case: a referenced letter is still a reference beside a run -->

a--&#97;b--

<!-- @case: an escape after an astral character reference is honoured -->

&#x1F600; \--a--

<!-- @case: autolink text is literal -->

<http://x.com/--a-->

<!-- @case: an astral symbol beside a run counts as punctuation -->

a--😀b--

<!-- @case: a line of dashes under text is a setext underline, not a delimiter -->

--foo
--

<!-- @case: a span on the line above a setext underline still forms -->

--a--
---

<!-- @case: without GFM: a bare URL in the span stays text -->

--see www.a.com--

<!-- @case: without GFM: an address in the span stays text -->

--a@b.co--

<!-- @case: without GFM: an angle-bracket URL in the span stays a link -->

--see <http://a.com>--
