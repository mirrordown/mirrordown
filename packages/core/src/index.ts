export {
  carryEscapes,
  escapedIndices,
  maskEscaped,
  unmaskEscaped,
  maskTreeEscapes,
  textEscapes,
  type TextLikeNode
} from "./escapes.js";
export {
  ALERT_ALIASES,
  DEFAULT_TITLE,
  ICONS,
  createAlertResolver,
  isAlertMarkerLine,
  matchAlertMarker,
  plainText,
  splitAlertParagraph,
  type AlertMarker,
  type AlertOptions,
  type AlertParagraph,
  type AlertResolver,
  type AlertType,
  type PhrasingLike
} from "./github-alerts/index.js";
export {
  Scanner,
  bareLinkText,
  closingRun,
  cutLiteral,
  gfmAutolinksEnabled,
  insideLinks,
  literalAt,
  mayStart,
  openingRun,
  passAt,
  restAddress,
  segments,
  type Literal,
  type LiteralPass,
  type Segment,
  type UrlRun
} from "./autolink-literals.js";
export { createDelimitedTransform, type DelimiterMarker } from "./delimited.js";
export { splitSourceLines } from "./lazy.js";
export {
  cjkFriendlyEnabled,
  delimiterFlanking,
  enableCjkFriendly,
  type CharacterClass,
  type Flanking,
  type Neighbour
} from "./flanking.js";
export { SKIP, someNode, visit, type VisitAnswer } from "./visit.js";
export { micromarkAfter, micromarkBefore } from "./flanking-micromark.js";
export {
  HIGHLIGHT_MARKERS,
  createHighlightMarkers,
  type HighlightMarker,
  type HighlightMarkers,
  type HighlightVariant,
  type MarkOptions
} from "./highlight-markers.js";
export { createKbdTransform, mayHoldKeys } from "./kbd.js";
export {
  mayHoldSpans,
  scanSpans,
  type Positioned,
  type ScanContext,
  type SpanHost,
  type SpanNodes,
  type SpanParent,
  type SpanTransform
} from "./spans.js";
export {
  addProperties,
  claimTrailingAttributes,
  createAttributeReader,
  leadingAttributes
} from "./span-attributes.js";
export { scriptSyntax, type ScriptSyntax } from "./scripts.js";
export {
  LIGHTBOX_MARKER,
  MARKDOWN_PARAGRAPH,
  headingRank,
  isEmptyParagraph,
  isImageParagraph,
  isCaptionFigure,
  lightboxDialog,
  lightboxId,
  lightboxTrigger,
  sectionize,
  unwrapImageParagraph,
  type HastElementLike,
  type HastLike
} from "./hast.js";
export {
  createAbbreviationScan,
  cutDefinitionLines,
  paragraphRange,
  parseAbbreviations,
  type AbbreviationPart,
  type DefinitionCut
} from "./abbr.js";
export {
  createTagCollector,
  scanTags,
  tagAncestors,
  tagChildren,
  tagHref,
  tagKey,
  type TagNodes,
  type TagPart,
  type TagsOptions
} from "./tags.js";
export {
  mayHoldSteps,
  processSteps,
  processStepsInChildren,
  type StepsItemNode,
  type StepsListNode,
  type StepsTitleNode
} from "./steps.js";
export {
  mayHoldTabs,
  processTabs,
  processTabsInChildren,
  stripAttrs,
  tabLabelText,
  tabsBlockId,
  type TabsItemNode,
  type TabsLabelNode,
  type TabsListNode
} from "./tabs.js";
export { editableTree, type EditableTree, type TreeNode } from "./editable.js";
export {
  mergeProperties,
  placeCutAttributes,
  type ReadAttributes
} from "./cut-attributes.js";
export {
  placeAttributeParagraphs,
  takeAttributeParagraphs
} from "./attribute-paragraphs.js";
export {
  inlineSvgMarkup,
  svgSpriteId,
  type InlineSvgLimits
} from "./inline-svg.js";
export {
  hastAttributes,
  mermaidDiagram,
  mermaidFailure,
  mermaidIdPrefixes,
  mermaidSource,
  mermaidSvg,
  type MermaidAttribute
} from "./mermaid-pele.js";
export {
  containersKept,
  definitionColumn,
  itemColumns,
  startsBlock,
  type LineContainer
} from "./line-containers.js";
export {
  CAPTION_CLASS,
  figureProperties,
  isCaptionLine,
  processCaptions,
  startsCaption,
  stripCaptionMarker
} from "./caption.js";
export {
  COPY_CODE_CLASS,
  COPY_CODE_COMMAND,
  COPY_CODE_ICONS,
  COPY_CODE_TEXT,
  copyCodeBlock,
  copyCodeIds,
  copyCodeOptedOut,
  copyCodeText,
  createCopyCodeButton,
  type CopyCodeOptions,
  type CopyCodeState
} from "./copy-code.js";
export { parseImageSize, type ImageSize } from "./image-size.js";
export {
  TASK_MARKERS,
  createTaskResolver,
  matchTaskBox,
  startAfterBox,
  type TaskBox,
  type TaskBoxContext,
  type TaskBoxMatch,
  type TaskListsOptions,
  type TaskMarkerResolver,
  type TaskPoint
} from "./task-lists.js";
export {
  blankAfterMarker,
  cutMarker,
  processBlockIds,
  resolveBlockIds,
  titleMarkerWritten,
  trailingMarker,
  trimBlankEnd,
  type BlockIdEdits,
  type BlockMarker
} from "./block-ids.js";
export {
  codePointBefore,
  isCjkAmbiguousPunctuationSequence,
  isCjkCharacter,
  isEastAsianWide,
  isHangul,
  isIdeographicVariationSelector,
  isNonEmojiVariationSelector
} from "./cjk.js";
export {
  DATA_ARROW_CLASS,
  DATA_BEST_CLASS,
  DATA_KEY_CLASS,
  DATA_RAMP_CLASS,
  DATA_SWATCH_CLASS,
  DATA_TABLE_CLASS,
  DATA_TABLE_LEGEND_CLASS,
  DATA_TABLE_SCROLL_CLASS,
  DATA_TABLES_LABELS,
  MAYBE_DATA_ARROW,
  dataLegend,
  dataTablesLabels,
  findDataArrow,
  readDataNumber,
  readDataTable,
  type DataArrow,
  type DataArrowMatch,
  type DataCell,
  type DataFamily,
  type DataLegendKey,
  type DataLegendPart,
  type DataNumber,
  type DataScale,
  type DataTableAnnotations,
  type DataTableInput,
  type DataTablesLabels,
  type DataTablesOptions
} from "./data-tables/index.js";
export {
  cjkBreakRemoved,
  removeCjkBreaks,
  type CjkBreakNode,
  type CjkBreakWriter
} from "./cjk-breaks.js";
