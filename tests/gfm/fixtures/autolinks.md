<!-- @case: www -->

www.example.com

<!-- @case: www with a path -->

Visit www.commonmark.org/help for more information.

<!-- @case: trailing punctuation is not part of the link -->

see www.a.com. and www.b.com, and www.c.com?!

<!-- @case: http and https -->

http://a.com and https://a.com/x?y=1&z=2

<!-- @case: the scheme in capitals -->

HTTP://a.com

<!-- @case: other schemes are text -->

ftp://a.com

<!-- @case: a port and a path -->

http://a.com:80/x

<!-- @case: parentheses that balance stay in -->

www.google.com/search?q=Markup+(business)

<!-- @case: a closing parenthesis too many is left out -->

www.google.com/search?q=Markup+(business)))

<!-- @case: inside parentheses -->

(www.google.com/search?q=Markup+(business))

<!-- @case: an opening parenthesis inside -->

www.google.com/search?q=(business))+ok

<!-- @case: a trailing character reference is left out -->

www.google.com/search?q=commonmark&hl;

<!-- @case: an ampersand that is no reference stays in -->

www.google.com/search?q=commonmark&hl

<!-- @case: a less-than sign ends the link -->

www.commonmark.org/he<lp

<!-- @case: an underscore in the last two segments is no domain -->

www.a_b.c and http://a.b_c

<!-- @case: an underscore earlier in the domain is one -->

http://a_b.c.d

<!-- @case: a host without a dot -->

http://localhost

<!-- @case: an address -->

foo@bar.baz

<!-- @case: an address with a plus, a dash and dots -->

hello@mail+xyz.example isn't valid, but hello+xyz@mail.example is.

<!-- @case: an address with dots, dashes and underscores -->

a.b-c_d@a.b

<!-- @case: an address needs a dot in its domain -->

a@b

<!-- @case: an address ending in a dash or an underscore is none -->

a@b.c- and a@b.c_

<!-- @case: a dot after an address is not part of it -->

a.b-c_d@a.b.

<!-- @case: mailto and xmpp -->

mailto:foo@bar.baz and xmpp:foo@bar.baz/txt

<!-- @case: after a letter it is text -->

xhttp://a.com xwww.a.com 1www.a.com

<!-- @case: after a slash an address is text -->

/a@b.co x/a@b.co

<!-- @case: inside emphasis -->

_www.a.com_ *www.a.com* **https://a.com**

<!-- @case: inside strikethrough -->

~~www.a.com~~

<!-- @case: emphasis right after a URL is part of it -->

https://a.com**x**

<!-- @case: underscores and asterisks inside a path -->

http://a.com/*b* http://a.com/_b_

<!-- @case: non-ASCII in the host and the path -->

http://日本.jp/本

<!-- @case: after a CJK character -->

日本http://a.com 日本www.a.com

<!-- @case: a CJK full stop is part of the path -->

http://a.com。次

<!-- @case: an ellipsis is part of the path -->

http://a.com…

<!-- @case: percent escapes are kept -->

http://a.com/%20é

<!-- @case: the text of a link is not linked again -->

[www.a.com](u)

<!-- @case: a link destination is not text -->

[x](www.a.com)

<!-- @case: an image description is not linked -->

![www.a.com](u)

<!-- @case: in a code span it is code -->

`www.a.com`

<!-- @case: after an unclosed bracket -->

[http://a.com

<!-- @case: inside brackets that are no link -->

[x http://a.com] y

<!-- @case: a closing bracket at the end is left out -->

https://a.com]

<!-- @case: brackets after a URL -->

https://a.com[x]

<!-- @case: quotes inside a path -->

http://a.com/"q"

<!-- @case: an apostrophe at the end is left out -->

http://a.com'

<!-- @case: a backslash before www is text -->

\www.a.com

<!-- @case: a backslash before a scheme -->

a\https://a.com

<!-- @case: an escaped dot breaks the host -->

www\.a.com

<!-- @case: an escaped colon breaks the scheme -->

https\://a.com

<!-- @case: a bare scheme or www is text -->

http:// www. www http://.

<!-- @case: in a heading -->

# www.a.com

<!-- @case: in table cells -->

| www.a.com |
| --------- |
| a@b.co    |

<!-- @case: one per line -->

www.a.com
http://b.com

<!-- @case: a user in the URL -->

http://user@a.com

<!-- @case: a reference definition's destination is not linked -->

[x]: www.a.com

<!-- @case: after a pipe -->

a|https://a.com

<!-- @case: an ampersand that is no reference before trailing punctuation -->

www.a&~).

<!-- @case: a character reference without its semicolon -->

http://a.com/b&copy

<!-- @case: a character reference with its semicolon -->

http://a.com/b&copy;

<!-- @case: an IPv6 host is not one -->

http://[::1]/

<!-- @case: an IPv4 host -->

http://1.2.3.4

<!-- @case: a URL found on the second pass -->

"www.a.com" -www.b.com

<!-- @case: the second pass reads the domain's last two segments -->

-www.a_b.com -www.a.b_c

<!-- @case: without a span plugin, a closing run after a URL is the URL's -->

==see www.a.com== ++http://a.com++ ||www.b.com||

<!-- @case: without a span plugin, an opening run before an address is the address's -->

++a@b.co++ --c@d.co--

<!-- @case: www in capitals on the first pass, which takes an asterisk in the path from emphasis -->

WWW.A.COM*B*

<!-- @case: an address after a letter outside ASCII, which only the first pass links -->

日a@b.co
