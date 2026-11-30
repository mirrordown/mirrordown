// markdown-it block state subclassing requires casting state.constructor; no narrower type exists.
/* oxlint-disable typescript/no-unsafe-type-assertion */
import type { PluginWithOptions } from "markdown-it";
import type StateBlock from "markdown-it/lib/rules_block/state_block.mjs";
import type Token from "markdown-it/lib/token.mjs";
import type { TabFrame, TabsBlock, TabsOptions } from "./types.js";
import {
  parseTabHeader,
  stripContinuation,
  stripAttrs,
  groupId,
  blockId,
  isLazyLine,
  lazyParagraph,
  paragraphOpen,
  CONTINUATION_RE
} from "./utils.js";

export type { TabsOptions };

/** markdown-it plugin for tabbed content blocks. */
export const tabs: PluginWithOptions<TabsOptions> = (md, options = {}) => {
  const { containerClass = "markdown-tabs" } = options;

  md.block.ruler.before("blockquote", "tabs", tabsRule, {
    alt: ["paragraph", "reference"]
  });

  // markdown-it renders every attribute as `name="value"`; emit the boolean
  // `hidden` and `checked` bare, as hast does, so both engines match.
  md.renderer.rules["tab_input"] = (tokens, idx, opts, _env, self): string =>
    self
      .renderToken(tokens, idx, opts)
      .replaceAll(/ (hidden|checked)=""/g, " $1");

  // A label's plain text, as the remark and Sätteri plugins compute it: the rendered label without its tags and with markdown-it's escapes undone, so the aria-label is escaped once when rendered, and without a trailing attrs block. It's rendered from the label's own tokens with the document's env, so it reads what the label shows: a link through a reference definition counts as its text.
  const plainLabel = (label: Token | undefined, env: unknown): string =>
    stripAttrs(
      md.renderer
        .renderInline(label?.children ?? [], md.options, env)
        .replaceAll(/<[^>]+>/g, "")
        .replaceAll("&quot;", '"')
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&")
    );

  // A group's ids are set once the whole document is tokenized, so they depend neither on when a group was parsed nor on anything kept between parses. Groups are numbered in the order their tokens are in, which is document order, as the remark and Sätteri plugins number them: a group another rule parses late into its place (a prompt's preview) counts where it is. The label text the ids hash is read after the inline rules and the core rules installed before this one have run. An author's own `for` or `data-tabs-group` (through attrs) is kept.
  const fill = (
    token: Token | undefined,
    name: string,
    value: string
  ): void => {
    if (token?.attrGet(name) === "") token.attrSet(name, value);
  };
  md.core.ruler.push("tabs_ids", (state) => {
    const { tokens } = state;
    let groups = 0;
    for (const [index, token] of tokens.entries()) {
      if (token.type !== "tabs_open") continue;
      // This group's own inputs, labels and panels, in order; a group nested in a panel has its own.
      const inputs: Token[] = [];
      const labels: Token[] = [];
      const texts: string[] = [];
      const panels: Token[] = [];
      let depth = 0;
      for (let i = index + 1; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.type === "tabs_open") depth++;
        else if (t.type === "tabs_close") {
          if (depth === 0) break;
          depth--;
        } else if (depth > 0) continue;
        else if (t.type === "tab_input") inputs.push(t);
        else if (t.type === "tab_label_open") {
          labels.push(t);
          texts.push(plainLabel(tokens[i + 1], state.env));
        } else if (t.type === "tab_panel_open") panels.push(t);
      }
      const gId = groupId(texts);
      const bId = blockId(groups++, gId);
      fill(token, "data-tabs-group", gId);
      for (const [k, input] of inputs.entries()) {
        const inputId = `${bId}-${k}`;
        input.attrSet("name", bId);
        input.attrSet("id", inputId);
        fill(labels[k], "for", inputId);
        panels[k]?.attrSet("aria-label", texts[k] ?? "");
      }
    }
  });

  function tabsRule(
    state: StateBlock,
    startLine: number,
    endLine: number,
    silent: boolean
  ): boolean {
    const pos = state.bMarks[startLine] + state.tShift[startLine];
    const max = state.eMarks[startLine];
    const lineText = state.src.slice(pos, max);

    // Must start with a depth-1 tab header
    const firstHeader = parseTabHeader(lineText);
    if (!firstHeader) return false;
    if (firstHeader.depth !== 1) return false;

    // As a line that would interrupt a paragraph, a header written outside the block the paragraph is in (short of a list item's content) doesn't: CommonMark continues the paragraph with it, which is all the other engines can read there.
    if (silent) return state.sCount[startLine] >= state.blkIndent;

    const block: TabsBlock = { frames: [], currentDepth: 0 };
    let currentFrame: TabFrame | null = null;
    let nextLine = startLine;
    // Whether the group ended at a line that continues the last header's paragraph.
    let lazyEnd = false;
    // A line indented four columns or more past the block the tabs are in: CommonMark reads no `>` marker there, as markdown-it's own block rules read none.
    const indented = (line: number): boolean =>
      state.sCount[line] - state.blkIndent >= 4;

    const flushFrame = (): void => {
      if (currentFrame) block.frames.push(currentFrame);
      currentFrame = null;
    };

    while (nextLine < endLine) {
      const linePos = state.bMarks[nextLine] + state.tShift[nextLine];
      const lineMax = state.eMarks[nextLine];
      const line = state.src.slice(linePos, lineMax);

      const header = parseTabHeader(line);
      if (header) {
        const { depth } = header;

        // No depth jumps greater than +1
        if (depth > block.currentDepth + 1) break;

        flushFrame();
        block.currentDepth = depth;
        currentFrame = {
          depth,
          label: header.label,
          open: header.open,
          bodyLines: []
        };
        nextLine++;
        continue;
      }

      if (currentFrame !== null) {
        if (state.isEmpty(nextLine)) {
          // At the top level, a blank line ends the group. Inside a container (a blockquote, list item, step body or tab panel), as in the remark plugin, it doesn't when a header or a body line follows: those blank lines are the container's own `>` lines.
          if (state.level === 0) break;
          let after = nextLine;
          while (after < endLine && state.isEmpty(after)) after++;
          const following =
            after < endLine
              ? state.src.slice(
                  state.bMarks[after] + state.tShift[after],
                  state.eMarks[after]
                )
              : "";
          // A line written outside the block the tabs are in (a list item) ends that block after a blank line, and the tabs with it.
          if (state.sCount[after] < state.blkIndent) break;
          // Indented four columns or more, it is indented code.
          if (after < endLine && indented(after)) break;
          if (parseTabHeader(following)) {
            nextLine = after;
            continue;
          }
          if (!CONTINUATION_RE.test(following)) break;
          for (; nextLine < after; nextLine++) {
            currentFrame.bodyLines.push(null);
          }
          continue;
        }

        // A `>` line written outside the block the tabs are in (a list item) is a blockquote after that block, as CommonMark reads it, not more of the panel. A header there still continues the tabs: CommonMark continues the paragraph before it with it, which is how the other engines find it.
        if (
          CONTINUATION_RE.test(line) &&
          state.sCount[nextLine] >= state.blkIndent
        ) {
          if (indented(nextLine)) {
            // CommonMark continues a paragraph with such a line: the header's, which ends the tabs since a label is one line, or the panel's last, where it stays as text (its `>` escaped, so the panel's own rules read it as text wherever that paragraph is nested). After a blank line there is no paragraph to continue, and the line is indented code after the tabs.
            if (currentFrame.bodyLines.length === 0) lazyEnd = true;
            if (lazyEnd || !paragraphOpen(state, currentFrame.bodyLines)) break;
            currentFrame.bodyLines.push(`\\${line}`);
            nextLine++;
            continue;
          }
          // A bare `>` is a blank line within the panel body.
          currentFrame.bodyLines.push(stripContinuation(line));
          nextLine++;
          continue;
        }
      }

      // Line is neither a header nor a continuation â€” block ends
      // A line CommonMark lazily continues the panel's last paragraph with stays in the list item the tabs are in, as a paragraph after the tabs; any other ends the item too.
      if (
        currentFrame !== null &&
        isLazyLine(state, nextLine, endLine) &&
        paragraphOpen(state, currentFrame.bodyLines)
      ) {
        lazyEnd = true;
      }
      break;
    }

    flushFrame();

    if (block.frames.length === 0) return false;

    state.line = nextLine;

    emitTabsTokens(
      state,
      block.frames,
      startLine,
      nextLine - 1,
      containerClass
    );
    if (lazyEnd) lazyParagraph(state, nextLine, endLine);

    return true;
  }

  function emitTabsTokens(
    state: StateBlock,
    frames: TabFrame[],
    startLine: number,
    endLine: number,
    containerClass: string
  ): void {
    emitFrames(state, frames, 0, containerClass, startLine, endLine);
  }

  function emitFrames(
    state: StateBlock,
    frames: TabFrame[],
    parentDepth: number,
    containerClass: string,
    mapStart?: number,
    mapEnd?: number
  ): void {
    const targetDepth = parentDepth + 1;

    let i = 0;
    while (i < frames.length) {
      const frame = frames[i];
      if (frame.depth !== targetDepth) {
        i++;
        continue;
      }

      // Collect all frames at targetDepth and deeper until depth drops back
      const group: TabFrame[] = [];
      let j = i;
      while (j < frames.length) {
        if (frames[j].depth < targetDepth) break;
        group.push(frames[j]);
        j++;
      }

      // Determine which tab is open: first explicit %+, else first tab
      const explicitOpenIdx = group.findIndex(
        (f) => f.depth === targetDepth && f.open
      );

      // Emit container <div>. Its group id, and the ids of its inputs and labels, are placeholders here, in the place they render in: the `tabs_ids` core rule sets them.
      const divOpen = state.push("tabs_open", "div", 1);
      divOpen.attrSet("class", containerClass);
      divOpen.attrSet("data-tabs-group", "");
      // The map ends at the last line of the tabs (inclusive: the rule passes `nextLine - 1`), where markdown-it's own tokens end at the line after their last (exclusive). Rules and editors that read the map (scroll sync in a preview) depend on it as it is, so it stays; a reader that needs the exclusive end adds one.
      if (mapStart !== undefined && mapEnd !== undefined) {
        divOpen.map = [mapStart, mapEnd];
      }
      divOpen.block = true;
      divOpen.meta = { attrsRole: "container" };

      // Emit <div class="...-labels"> containing all radio inputs + labels
      const labelsOpen = state.push("tabs_labels_open", "div", 1);
      labelsOpen.attrSet("class", `${containerClass}-labels`);
      labelsOpen.block = true;

      let labelK = 0;
      let labelIdx = 0;
      while (labelK < group.length) {
        const f = group[labelK];
        if (f.depth !== targetDepth) {
          labelK++;
          continue;
        }
        const isOpen =
          explicitOpenIdx >= 0 ? labelK === explicitOpenIdx : labelIdx === 0;

        // <input type="radio">
        const inputTok = state.push("tab_input", "input", 0);
        inputTok.attrSet("type", "radio");
        inputTok.attrSet("name", "");
        inputTok.attrSet("id", "");
        inputTok.attrSet("hidden", "");
        if (isOpen) inputTok.attrSet("checked", "");

        // <label>
        const labelOpen = state.push("tab_label_open", "label", 1);
        labelOpen.attrSet("class", `${containerClass}-label`);
        labelOpen.attrSet("for", "");
        labelOpen.meta = { attrsRole: "containerItem", attrsItemTitle: true };

        const labelInline = state.push("inline", "", 0);
        labelInline.content = f.label;
        labelInline.children = [];

        state.push("tab_label_close", "label", -1);

        // Find child frames for this tab (needed later for panels)
        const childStart = labelK + 1;
        let childEnd = childStart;
        while (childEnd < group.length && group[childEnd].depth > targetDepth) {
          childEnd++;
        }

        labelIdx++;
        labelK = childEnd;
      }

      state.push("tabs_labels_close", "div", -1);

      // Emit <div class="...-panels"> containing all sections
      const panelsOpen = state.push("tabs_panels_open", "div", 1);
      panelsOpen.attrSet("class", `${containerClass}-panels`);
      panelsOpen.block = true;

      let panelK = 0;
      while (panelK < group.length) {
        const f = group[panelK];
        if (f.depth !== targetDepth) {
          panelK++;
          continue;
        }

        // Find child frames
        const childStart = panelK + 1;
        let childEnd = childStart;
        while (childEnd < group.length && group[childEnd].depth > targetDepth) {
          childEnd++;
        }
        const children = group.slice(childStart, childEnd);

        // <section>
        const sectionOpen = state.push("tab_panel_open", "section", 1);
        // Its `aria-label`, the label's plain text, is set by the `tabs_ids` core rule.
        sectionOpen.attrSet("class", `${containerClass}-panel`);
        sectionOpen.block = true;

        // Tokenize panel body
        if (f.bodyLines.length > 0) {
          const bodyContent = f.bodyLines.map((line) => line ?? "").join("\n");
          // Token maps inside the body index its lines, without the `>` markers.
          sectionOpen.meta = { attrsSource: bodyContent };
          const oldParentType = state.parentType;
          state.parentType = "blockquote" as typeof state.parentType;
          const oldLineMax = state.lineMax;

          // The body's last line ends with a line ending, as every line of a blockquote's content does: a fence or indented code the end of the panel closes keeps its last line's.
          const childState = new (state.constructor as typeof StateBlock)(
            `${bodyContent}\n`,
            state.md,
            state.env,
            state.tokens
          );
          // Panel tokens nest inside the tabs tokens, so core rules that only act at the top level (such as sectionize) leave them alone.
          childState.level = state.level;
          // A blank line written without the panel's `>` ends the blocks before it, as CommonMark ends a blockquote there (the other engines get two blockquotes). So each run of lines between such blank lines is tokenized on its own: a list or a fence doesn't continue across one.
          let runStart = 0;
          for (let l = 0; l <= f.bodyLines.length; l++) {
            if (l < f.bodyLines.length && f.bodyLines[l] !== null) continue;
            if (l > runStart) {
              childState.lineMax = l;
              childState.md.block.tokenize(childState, runStart, l);
            }
            runStart = l + 1;
          }

          state.parentType = oldParentType;
          state.lineMax = oldLineMax;
        }

        // Nested tabs within this panel
        if (children.length > 0) {
          emitFrames(state, children, targetDepth, containerClass);
        }

        state.push("tab_panel_close", "section", -1);

        panelK = childEnd;
      }

      state.push("tabs_panels_close", "div", -1);

      const divClose = state.push("tabs_close", "div", -1);
      divClose.block = true;
      divClose.meta = { attrsRole: "container" };

      i = j;
    }
  }
};
