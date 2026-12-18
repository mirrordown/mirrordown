<!-- @case: a URL in brackets after a key is linked -->

[[k]](www.a.com)

<!-- @case: a protocol URL in brackets after a key -->

[[k]](http://a.com/x)

<!-- @case: an address in brackets after a key -->

[[k]](a@b.co)

<!-- @case: a URL that ends in equals signs keeps them -->

[[k]](https://a.com/?t=YWJj==)

<!-- @case: a shortened href is normalized -->

[[k]](http://a.com/%)

<!-- @case: a quote ends the URL and stays escaped -->

[[k]](www.a.com/"x')

<!-- @case: a title stays text -->

[[k]](www.a.com "t")

<!-- @case: javascript: is not linked -->

[[k]](javascript:alert(1))

<!-- @case: a URL after a key and a space -->

[[k]] www.a.com

<!-- @case: no key starts inside a bare URL -->

www.a.com/[[k]]

<!-- @case: a URL in a key -->

[[see www.a.com]]

<!-- @case: an escaped bracket is text before the URL -->

\[[k]](www.a.com)

<!-- @case: no URL is linked in the text of a written link -->

[a [[k]] www.b.com](/y)

<!-- @case: a reference link after a key stays a link -->

[[k]][r]

[r]: www.a.com

<!-- @case: in a heading -->

# [[k]](www.a.com)

<!-- @case: in a blockquote -->

> [[k]](www.a.com)

<!-- @case: in a list item -->

- [[k]](www.a.com)

<!-- @case: in a table cell -->

| h |
| - |
| [[k]](www.a.com) |

<!-- @case: in a code span it is code -->

`[[k]](www.a.com)`
