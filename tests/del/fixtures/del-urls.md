<!-- @case: a closing run ends a www URL -->

--see www.a.com--

<!-- @case: a closing run ends a protocol URL -->

--see https://a.com/x--

<!-- @case: the URL alone in the span -->

--www.a.com--

<!-- @case: the URL at the start of the document, text after -->

--www.a.com-- and more

<!-- @case: the URL in a span after a letter -->

x--www.a.com--

<!-- @case: what GFM lets trail the shorter URL is text in the span -->

--see www.a.com.--

<!-- @case: a quote ends the URL and stays escaped -->

--see www.a.com/"x'--

<!-- @case: a shortened href is normalized -->

--see http://a.com/%--

<!-- @case: a run that closes nothing stays in the URL -->

see https://a.com/?t=YWJj--

<!-- @case: a span closed earlier leaves the run to the URL -->

--a-- see www.a.com--

<!-- @case: a run inside the URL is the URL's -->

--see www.a.com/a--b

<!-- @case: a run with URL text after it is the URL's -->

--see www.a.com--x

<!-- @case: only the first URL's run closes the span -->

--see www.a.com-- and http://b.com--

<!-- @case: two spans close two runs -->

----see www.a.com----

<!-- @case: no span starts inside a bare URL -->

see www.a.com/--x-- now

<!-- @case: a link the author wrote takes spans in its text -->

[--a--](www.a.com)

<!-- @case: no URL is linked in the text of a written link -->

[--see www.a.com--](/x)

<!-- @case: angle brackets keep the run in the URL -->

--see <https://a.com/?t=YWJj-->--

<!-- @case: a backslash before the run is the URL's, not an escape -->

--see www.a.com\--

<!-- @case: a character reference is not a run -->

--see www.a.com&#61;&#61;

<!-- @case: javascript: is not linked -->

--see javascript:alert(1)--

<!-- @case: an address in the span -->

--see a@b.co--

<!-- @case: the span ends a line -->

--see www.a.com--
next

<!-- @case: in a heading -->

# --see www.a.com--

<!-- @case: in a blockquote -->

> --see www.a.com--

<!-- @case: in a list item -->

- --see www.a.com--

<!-- @case: in a code span the run is code -->

`--see www.a.com--`

<!-- @case: in a table cell -->

| h |
| - |
| --see www.a.com-- |

<!-- @case: an opening run before an address that closes -->

--a@b.co--

<!-- @case: an opening run before an address in a sentence -->

x --a@b.co-- y

<!-- @case: an opening run before an address, text after it in the span -->

--a@b.co and more--

<!-- @case: an opening run that opens nothing stays in the address -->

--a@b.co

<!-- @case: a longer opening run keeps its first marker -->

---a@b.co---

<!-- @case: the marker inside the address is the address's -->

--a-b@c.co--
