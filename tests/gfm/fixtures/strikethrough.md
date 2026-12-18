<!-- @case: two tildes on each side -->

~~gone~~

<!-- @case: inside a sentence -->

a ~~b~~ c

<!-- @case: around strong emphasis -->

~~**a**~~

<!-- @case: inside strong emphasis -->

**~~a~~**

<!-- @case: around a link -->

~~[a](u)~~

<!-- @case: in a heading -->

# ~~a~~

<!-- @case: in a table cell -->

| ~~a~~ |
| ----- |
| b     |

<!-- @case: across a soft line break -->

~~a
b~~

<!-- @case: not across paragraphs -->

~~a

b~~

<!-- @case: three tildes on each side are text -->

x ~~~a~~~

<!-- @case: two tildes do not close against three -->

x ~~a~~~

<!-- @case: three tildes do not close against two -->

x ~~~a~~

<!-- @case: four tildes inside are text -->

~~a~~~~b~~

<!-- @case: a single tilde inside is text -->

~~a~ b~~

<!-- @case: an opening run before a space is not one -->

~~ a~~

<!-- @case: an escaped tilde breaks the run -->

\~~a~~

<!-- @case: in a code span it is code -->

`~~a~~`

<!-- @case: a run of three inside a word is text -->

a~~~b~~~c
