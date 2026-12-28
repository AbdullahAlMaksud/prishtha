import { ToolButton } from "@/features/workspace/tool-hint";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  $createParagraphNode,
  $getSelection,
  FORMAT_TEXT_COMMAND,
  FORMAT_ELEMENT_COMMAND,
  UNDO_COMMAND,
  REDO_COMMAND,
  type LexicalEditor,
} from "lexical";
import { $createHeadingNode, $createQuoteNode, type HeadingTagType } from "@lexical/rich-text";
import {
  INSERT_UNORDERED_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_CHECK_LIST_COMMAND,
} from "@lexical/list";
import { TOGGLE_LINK_COMMAND } from "@lexical/link";
import { $setBlocksType } from "@lexical/selection";
import {
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Undo2,
  Redo2,
  ChevronDown,
  ChevronUp,
  Ellipsis,
} from "lucide-react";
import { FormatPicker, type Picker } from "@/features/rich-text-editor/format-picker";
import { $insertBlock } from "@/features/rich-text-editor/insert-block";
import { blocks } from "@/features/blocks/catalog";
import { fitTools } from "@/features/rich-text-editor/utils/fit-tools";
import type { MarkdownCommand } from "@/features/blocks/format-markdown";

interface IFormatProps {
  mode: "markdown" | "rich";
  editor: LexicalEditor | null;
  defaultSize: number;
  markdown: React.RefObject<((command: MarkdownCommand) => void) | null>;
  collapsed: boolean;
  toggle: () => void;
}
type Command = MarkdownCommand | "underline";
function formatRich(e: LexicalEditor, id: Command) {
  switch (id) {
    case "undo":
      return e.dispatchCommand(UNDO_COMMAND, undefined);
    case "redo":
      return e.dispatchCommand(REDO_COMMAND, undefined);
    case "bold":
    case "underline":
    case "italic":
    case "inline":
    case "strike":
      return e.dispatchCommand(
        FORMAT_TEXT_COMMAND,
        id === "inline" ? "code" : id === "strike" ? "strikethrough" : id
      );
    case "link": {
      const url = window.prompt("Link URL (leave empty to remove)", "https://");
      if (url === null) return;
      if (url && !/^(https?:\/\/|mailto:)/i.test(url))
        return window.alert("Use an http, https or mailto link.");
      return e.dispatchCommand(TOGGLE_LINK_COMMAND, url || null);
    }
    case "bullet":
      return e.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
    case "number":
      return e.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
    case "check":
      return e.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
    case "quote":
      return e.update(() => $setBlocksType($getSelection(), $createQuoteNode));
    case "text":
      return e.update(() => $setBlocksType($getSelection(), $createParagraphNode));
  }
  if (/^h[1-6]$/.test(id))
    return e.update(() =>
      $setBlocksType($getSelection(), () => $createHeadingNode(id as HeadingTagType))
    );
  const block = blocks.find((b) => b.id === id);
  if (block) e.update(() => $insertBlock(block));
}
const special = {
  undo: { name: "Undo", icon: Undo2 },
  redo: { name: "Redo", icon: Redo2 },
  underline: { name: "Underline", icon: Underline },
};
const alignments = {
  left: AlignLeft,
  center: AlignCenter,
  right: AlignRight,
  justify: AlignJustify,
};
type Tool = Command | keyof typeof alignments | Picker;
function toolSlots(id: Tool) {
  if (id === "font-size") return 3.5;
  return id === "insert" || id === "font-family" ? 4 : 1;
}

function toolbarGroups(rich: boolean): Tool[][] {
  const groups: Tool[][] = [
    ["undo", "redo"],
    rich ? ["bold", "italic", "underline"] : ["bold", "italic", "strike", "inline"],
  ];
  if (rich)
    groups.push(["font-family", "font-size"], ["strike", "inline", "color", "background-color"]);
  groups.push(
    ["h1", "h2", "h3"],
    ["bullet", "number", "check", "quote"],
    rich ? ["link", "table"] : ["link", "table", "image"]
  );
  if (rich) groups.push(["left", "center", "right", "justify"], ["insert"]);
  groups.push(
    ["text", "h4", "h5", "h6"],
    rich ? ["code", "divider", "callout"] : ["code", "divider", "callout", "footnote"]
  );
  return groups;
}
const RICH_GROUPS = toolbarGroups(true);
const MARKDOWN_GROUPS = toolbarGroups(false);

export function Format({ mode, editor, defaultSize, markdown, collapsed, toggle }: IFormatProps) {
  const rich = mode === "rich";
  const groups = rich ? RICH_GROUPS : MARKDOWN_GROUPS;
  const [{ visible, overflow }, setLayout] = useState<ReturnType<typeof fitTools<Tool>>>({
    visible: [],
    overflow: [],
  });
  const [more, setMore] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const bar = ref.current;
    if (!bar || collapsed) return;
    const track = bar.querySelector<HTMLElement>(".format-track")!;
    const fold = bar.querySelector<HTMLButtonElement>(".fold")!;
    const observer = new ResizeObserver(([entry]) => {
      const size = fold.getBoundingClientRect().width;
      if (!size) return;
      // Each separator has a flex gap on both sides.
      const gap = 2 * parseFloat(getComputedStyle(track).columnGap);
      const layout = fitTools(groups, entry.contentRect.width, size, gap, toolSlots);
      setLayout(layout);
      if (!layout.overflow.length) setMore(false);
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [collapsed, groups]);

  useLayoutEffect(() => {
    const bar = ref.current;
    if (!more || !bar) return;
    const positionMenu = () =>
      bar.style.setProperty("--bar-bottom", bar.getBoundingClientRect().bottom + "px");
    positionMenu();
    window.addEventListener("resize", positionMenu);
    return () => window.removeEventListener("resize", positionMenu);
  }, [more]);

  useEffect(() => {
    if (!more) return;
    function outside(event: Event) {
      if (!ref.current?.contains(event.target as Node)) setMore(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setMore(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [more]);
  function run(action: (e: LexicalEditor) => void) {
    setMore(false);
    if (editor) editor.focus(() => action(editor));
  }
  function tool(id: Tool) {
    if (id === "left" || id === "center" || id === "right" || id === "justify") {
      const Icon = alignments[id];
      return (
        <ToolButton
          key={id}
          aria-label={"Align " + id}
          onClick={() => run((e) => e.dispatchCommand(FORMAT_ELEMENT_COMMAND, id))}
        >
          <Icon />
        </ToolButton>
      );
    }
    if (
      id === "color" ||
      id === "background-color" ||
      id === "insert" ||
      id === "font-family" ||
      id === "font-size"
    )
      return (
        <FormatPicker
          key={id}
          id={id}
          editor={editor}
          defaultSize={defaultSize}
          closeMore={() => setMore(false)}
        />
      );
    const { name, icon: Icon } =
      id === "undo" || id === "redo" || id === "underline"
        ? special[id]
        : blocks.find((b) => b.id === id)!;
    return (
      <ToolButton
        key={id}
        aria-label={name}
        onClick={() => {
          setMore(false);
          if (rich) run((e) => formatRich(e, id));
          else if (id !== "underline") markdown.current?.(id);
        }}
      >
        <Icon />
      </ToolButton>
    );
  }
  const label = collapsed ? "Expand formatting toolbar" : "Collapse formatting toolbar";
  const fold = (
    <ToolButton
      className="fold"
      aria-expanded={!collapsed}
      aria-label={label}
      onClick={() => {
        setMore(false);
        toggle();
      }}
    >
      {collapsed ? <ChevronDown /> : <ChevronUp />}
    </ToolButton>
  );
  return (
    <nav
      ref={ref}
      style={
        {
          "--select-slots": toolSlots("insert"),
          "--size-slots": toolSlots("font-size"),
        } as React.CSSProperties
      }
      className={"format-bar" + (collapsed ? " collapsed" : "")}
      data-mode={mode}
      aria-label={rich ? "Rich text formatting" : "Markdown formatting"}
      onMouseDown={(e) => {
        if ((e.target as Element).closest("button")) e.preventDefault();
      }}
    >
      {collapsed ? (
        fold
      ) : (
        <div className="format-track">
          {visible.map((group) => (
            <Fragment key={group[0]}>
              <div className="format-group">{group.map(tool)}</div>
              <span className="format-separator" />
            </Fragment>
          ))}
          <div className="format-group">
            {overflow.length > 0 && (
              <ToolButton
                aria-label="More formatting"
                aria-expanded={more}
                onClick={() => setMore(!more)}
              >
                <Ellipsis />
              </ToolButton>
            )}
            {fold}
          </div>
          {more && (
            <div className="flyout format-extra">
              <div className="format-grid">{overflow.map(tool)}</div>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
