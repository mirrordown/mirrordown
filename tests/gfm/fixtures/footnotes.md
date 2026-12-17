<!-- @case: a reference and its definition -->

a[^1]

[^1]: note

<!-- @case: two references to one footnote -->

a[^1] b[^1]

[^1]: note

<!-- @case: numbered by first reference, not by definition -->

a[^B] c[^a]

[^a]: A
[^b]: B

<!-- @case: a label matches whatever its case -->

a[^Note]

[^NOTE]: n

<!-- @case: the definition before the reference -->

[^1]: first

a[^1]

<!-- @case: several paragraphs and a list -->

a[^1]

[^1]: one

    two

    - x

<!-- @case: a fenced code block -->

a[^1]

[^1]:
    ```
    c
    ```

<!-- @case: a lazy line -->

a[^1]

[^1]: one
lazy

<!-- @case: a line indented less than four columns ends it -->

a[^1]

[^1]: n

  text

<!-- @case: a definition interrupts a paragraph -->

a[^1]
[^1]: n

<!-- @case: a definition three spaces in -->

a[^1]

   [^1]: three

<!-- @case: a definition four spaces in is code -->

a[^1]

    [^1]: four

<!-- @case: a footnote only another footnote references -->

a[^1]

[^1]: n[^2]

[^2]: m

<!-- @case: two footnotes that reference each other -->

a[^1]

[^1]: n[^2]

[^2]: m[^1]

<!-- @case: a definition in a quote -->

> q[^1]
>
> [^1]: in quote

<!-- @case: a definition in a list item -->

- i[^1]

  [^1]: in item

<!-- @case: a reference without a definition is text -->

a[^1]

<!-- @case: a definition without a reference is not written -->

[^1]: note

<!-- @case: the first of two definitions is the footnote -->

a[^1]

[^1]: first
[^1]: second

<!-- @case: in emphasis -->

*a[^1]*

[^1]: n

<!-- @case: in a heading -->

# H[^1]

[^1]: n

<!-- @case: in a table cell -->

| a[^1] |
| ----- |
| b     |

[^1]: n

<!-- @case: after an exclamation mark -->

![^1]

[^1]: n

<!-- @case: followed by a destination -->

[^1](u)

[^1]: n

<!-- @case: after a link label -->

[a][^1]

[^1]: n

<!-- @case: before a reference label -->

[^1][a]

[^1]: n

[a]: /u

<!-- @case: escaped -->

a\[^1]

[^1]: n

<!-- @case: in a code span -->

`[^1]`

[^1]: n

<!-- @case: labels outside ASCII and with quotes -->

a[^é&"] b[^日本]

[^é&"]: n
[^日本]: m

<!-- @case: an escaped bracket in a label -->

a[^a\]b]

[^a\]b]: n

<!-- @case: a heading as the definition -->

a[^1]

[^1]: # H

<!-- @case: a table in the definition -->

a[^1]

[^1]: | a |
    | - |
    | b |

<!-- @case: a quote as the definition -->

a[^1]

[^1]: > q

<!-- @case: a heading after a paragraph in the definition -->

a[^1]

[^1]: p

    ## H

<!-- @case: an empty label is no label -->

a[^]

[^]: n

<!-- @case: a caret as the label -->

a[^^]

[^^]: n

<!-- @case: an empty definition -->

[^1]

[^1]:

next

<!-- @case: two blank lines inside -->

a[^1]

[^1]: n


    far

<!-- @case: labels named like an object's own properties -->

a[^constructor] b[^__proto__]

[^constructor]: c
[^__proto__]: p

<!-- @case: no space after the colon -->

a[^1]

[^1]:n

<!-- @case: a definition that reads like a link reference definition -->

a[^1]

[^1]: http://x.y

<!-- @case: an inline footnote is text -->

a ^[inline]

<!-- @case: two references side by side -->

a[^1][^2]

[^1]: n

[^2]: m

<!-- @case: a bare URL in the definition -->

a[^1]

[^1]: see www.a.com

<!-- @case: a footnote in a link's text is not the link's label -->

[a][^1]

[^1]: /u

<!-- @case: a reference after a bare URL -->

www.a.com[^1]

[^1]: n

<!-- @case: many references, numbered by first use -->

c[^c] a[^a] b[^b] a[^a] c[^c] c[^c]

[^a]: A
[^b]: B
[^c]: C

<!-- @case: a long label -->

a[^aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa]

[^aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa]: n

<!-- @case: a footnote referenced from the page and from another footnote has a back-link for each -->

a[^1] b[^2]

[^1]: b[^2]

[^2]: c

<!-- @case: a footnote that references itself -->

a[^2] [^1]

[^1]: b[^2]

[^2]: c[^2]
