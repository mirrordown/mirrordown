<!-- @case: times in a whole-table scope compare each with its row's first -->

| Bundle time ⬇️ | esbuild | parcel 2 | rollup 4 + terser | webpack 5 |
| --- | --- | --- | --- | --- |
| 10 × three.js | 0.39s | 14.91s | 34.10s | 41.21s |
| one copy | 40ms | 1.5s | 3.4s | 4.1s |

<!-- @case: a zero time, or a zero reference, is left uncolored -->

| Size ⬇️ | before | after |
| --- | --- | --- |
| a | 1 MB | 0 B |
| b | 0 B | 2 MB |
| c | 2 MB | 1 MB |

<!-- @case: ratios diverge around 1x on a log scale -->

| suite ⬇️ | Octane | React 19 | Preact 10 | Solid 2.0 |
| --- | --- | --- | --- | --- |
| js-framework | 1x | 2.5x | 2.4x | 1.1x |
| memo-wall | 1x | 6.1x | 7.6x | 0.40x |
| async-waterfall | 1x | 12x | 9.0x | — |
| bundle-size | 1× | 0.97× | 0.59× | 0.70× |

<!-- @case: signed changes diverge around 0, with the minus sign U+2212 -->

| Scenario | Change ⬇️ |
| --- | --- |
| material-ui build time | −10% |
| Outlook Web build time | −18% |
| typescript npm Package Size | −41% |
| hypothetical regression | +5% |

<!-- @case: a negative value is enough to diverge -->

| ↕️ | Sepal length | Sepal width |
| --- | --- | --- |
| Sepal length | 1.00 | −0.12 |
| Sepal width | −0.12 | 1.00 |

<!-- @case: unsigned percentages run from 0 to 100, flipped by down -->

| Scenario | Relative to TS 4.9 ⬇️ |
| --- | --- |
| material-ui build time | 90% |
| Playwright build time | 88% |
| typescript npm Package Size | 59% |

<!-- @case: each column with an arrow has its own scale and best -->

| Weights | Acc@1 ⬆️ | Params ⬇️ | GFLOPS ⬇️ | Notes |
| --- | --- | --- | --- | --- |
| ResNet18 V1 | 69.758 | 11.7M | 1.81 | small |
| ResNet50 V2 | 80.858 | 25.6M | 4.09 | |
| ViT B/16 V1 | 81.072 | 86.6M | 17.56 | large |

<!-- @case: a row's arrow scales that row -->

| 2025 | Jan | Feb | Mar |
| --- | --- | --- | --- |
| vite ↕️ | 80.4M | 85.4M | 97.7M |
| webpack | 112.9M | 116.5M | 124.8M |
| parcel ↕️ | 0.8M | 0.8M | 1.0M |

<!-- @case: a column beats a row, and a row beats the table -->

| ⬆️ | a | b ⬇️ | c |
| --- | --- | --- | --- |
| one | 1 | 1 | 1 |
| two ⬇️ | 2 | 2 | 4 |
| three | 3 | 3 | 3 |

<!-- @case: a column in another unit takes no part in the table's scale, and both share one ramp -->

| Bundle ⬇️ | cold | warm | Size ⬇️ |
| --- | --- | --- | --- |
| one | 1s | 2s | 5 MB |
| two | 2s | 1s | 3 MB |

<!-- @case: columns of every kind of scale share the plainest ramp -->

| Name | Ratio ⬇️ | Change ↕️ | Score ⬆️ | Count ↕️ |
| --- | --- | --- | --- | --- |
| a | 1x | +1 | 1 | 10 |
| b | 2x | −1 | 2 | 20 |
| c | — | 0 | 3 | 30 |

<!-- @case: a column of numbers and missing marks is numeric, sorted by value -->

| Name | Time ⬇️ | Notes |
| --- | --- | --- |
| a | 5 ms | fast |
| b | 2 s | — |
| c | N/A | slow |
| d | – | |
| e | - | n/a |

<!-- @case: a column of numbers without an arrow is numeric too, and the first column never is -->

| Year | Score ⬆️ | Runs |
| --- | --- | --- |
| 2024 | 1 | 1,024 |
| 2025 | 2 | 12 |

<!-- @case: every form of the arrows with a better end -->

| Name | ⬆️ | ⬆ | ↑ | ⬇️ | ⬇ | ↓ |
| --- | --- | --- | --- | --- | --- | --- |
| a | 1 | 1 | 1 | 1 | 1 | 1 |
| b | 2 | 2 | 2 | 2 | 2 | 2 |

<!-- @case: both forms of the arrow with no better end -->

| Name | ↕️ | ↕ |
| --- | --- | --- |
| a | 1 | 1 |
| b | 2 | 2 |

<!-- @case: a row of times and a row of ratios share one ramp -->

|  | one | two | three |
| --- | --- | --- | --- |
| Time ⬇️ | 20 ms | 300 ms | 4 ms |
| Against the first ⬇️ | 1x | 15x | 0.2x |

<!-- @case: an arrow with no better end beside one with: low to high, and the best stays marked -->

| Name | Time ⬇️ | Params ↕️ |
| --- | --- | --- |
| a | 1 ms | 10 |
| b | 2 ms | 30 |
| c | 3 ms | 20 |

<!-- @case: times and ratios on one diverging ramp read as better and worse -->

| ⬇️ | base | next | Ratio ⬇️ |
| --- | --- | --- | --- |
| a | 1s | 2s | 2x |
| b | 2s | 1s | 0.5x |

<!-- @case: only the first arrow in a cell counts -->

| Name | Time ⬇️ not ⬆️ |
| --- | --- |
| a | 1 |
| b | 2 |

<!-- @case: an arrow in a code span is text -->

| Name | `⬆️` |
| --- | --- |
| a | 1 |
| b | 2 |

<!-- @case: an arrow after a code span holding one -->

| Name | `↓` means lower ↑ |
| --- | --- |
| a | 1 |
| b | 2 |

<!-- @case: an arrow inside emphasis and a link is wrapped where it stands -->

| Name | **Score ⬆️** | [Time ↓](https://example.com) |
| --- | --- | --- |
| a | 1 | 1 |
| b | 2 | 2 |

<!-- @case: an arrow written as character references -->

| Name | Score &#x2B06;&#xFE0F; |
| --- | --- |
| a | 1 |
| b | 2 |

<!-- @case: an arrow in a body cell after the first is text -->

| Name | Score |
| --- | --- |
| a | 1 ⬆️ |
| b | 2 |

<!-- @case: a table with no arrow is unchanged -->

| Name | Score |
| --- | --- |
| a | 1 |
| b | 2 |

<!-- @case: an arrow over text colors nothing and stays text -->

| Name ⬆️ | Notes ⬇️ |
| --- | --- |
| a | fast |
| b | slow |

<!-- @case: a scope of mixed families colors nothing -->

| Name | Value ⬆️ |
| --- | --- |
| a | 5 MB |
| b | 3s |

<!-- @case: all-equal values color nothing -->

| Name | Score ⬆️ |
| --- | --- |
| a | 5 |
| b | 5 |

<!-- @case: all-equal percentages still color, with no best -->

| Name | Share ⬆️ |
| --- | --- |
| a | 50% |
| b | 50% |

<!-- @case: every tie for the best is marked -->

| Name | Errors ⬇️ |
| --- | --- |
| a | 2 |
| b | 1 |
| c | 1 |

<!-- @case: missing values, text, code and images in a scope -->

| Name | Value ⬆️ |
| --- | --- |
| a | 1,200 |
| b | — |
| c | n/a |
| d | `3,400` |
| e | ![5](five.png) |
| f | 2.5 K |

<!-- @case: a header with no body colors nothing -->

| Name | Score ⬆️ |
| --- | --- |

<!-- @case: a short row is read by column -->

| Name | x ⬆️ | y ⬆️ |
| --- | --- | --- |
| a | 1 |
| b | 2 | 3 |
| c | 3 | 4 |

<!-- @case: in a blockquote -->

> | Name | Score ⬆️ |
> | --- | --- |
> | a | 1 |
> | b | 2 |

<!-- @case: in a list -->

- A list item:

  | Name | Score ⬇️ |
  | --- | --- |
  | a | 1 |
  | b | 2 |
