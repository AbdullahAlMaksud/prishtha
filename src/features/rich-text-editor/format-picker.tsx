import { useLayoutEffect, useRef, useState } from "react";

import * as Popover from "@radix-ui/react-popover";
import { $getSelectionStyleValueForProperty } from "@lexical/selection";
import {
  $getSelection,
  $isRangeSelection,
  $setSelection,
  HISTORY_PUSH_TAG,
  type LexicalEditor,
  type RangeSelection,
} from "lexical";
import {
  Baseline,
  Calendar,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  Columns2,
  Eraser,
  Figma,
  FileImage,
  Highlighter,
  ImageIcon,
  MessageSquare,
  Minus,
  Palette,
  Plus,
  Scissors,
  SquareSigma,
  StickyNote,
  Youtube,
} from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { $insertCustomBlock } from "@/features/rich-text-editor/insert-block";
import {
  $applyTextStyle,
  $fontValue,
  $inheritedSize,
  $stepFontSize,
  DEFAULT_FONT,
  FONT_FAMILIES,
  FONT_SIZES,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  type FontProperty,
} from "@/features/rich-text-editor/font-format";
import { ToolButton, ToolHint } from "@/features/workspace/tool-hint";

const BLOCK_OPTIONS = [
  ["image", "Image", ImageIcon],
  ["pagebreak", "Page break", Scissors],
  ["sticky", "Sticky note", StickyNote],
  ["date", "Date", Calendar],
  ["columns", "Columns", Columns2],
  ["equation", "Equation", SquareSigma],
  ["collapsible", "Collapsible section", ChevronDown],
  ["poll", "Poll", ChartNoAxesColumn],
  ["excalidraw", "Whiteboard", Palette],
  ["youtube", "YouTube", Youtube],
  ["figma", "Figma", Figma],
  ["gif", "GIF", FileImage],
  ["tweet", "X / Tweet", MessageSquare],
] as const;

const SWATCHES = [
  ["Black", "#171717"],
  ["Slate", "#475569"],
  ["Gray", "#94a3b8"],
  ["Silver", "#cbd5e1"],
  ["Snow", "#f1f5f9"],
  ["White", "#ffffff"],
  ["Red", "#bc4343"],
  ["Orange", "#c97917"],
  ["Green", "#24785f"],
  ["Blue", "#536ac2"],
  ["Purple", "#965ab6"],
  ["Pink", "#be3978"],
  ["Coral", "#ff8b80"],
  ["Yellow", "#ffe564"],
  ["Mint", "#72e6a4"],
  ["Sky", "#83cbff"],
  ["Lilac", "#caa6ff"],
  ["Rose", "#ff9ed2"],
  ["Peach", "#ffdbce"],
  ["Lemon", "#fff5b0"],
  ["Sage", "#ccf4d7"],
  ["Ice", "#d0ecff"],
  ["Lavender", "#e8dbff"],
  ["Blush", "#ffdaec"],
] as const;

export type Picker = "color" | "background-color" | "insert" | FontProperty;
interface IFormatPickerProps {
  id: Picker;
  editor: LexicalEditor | null;
  defaultSize: number;
  closeMore: () => void;
}

function useSelectedFont(editor: LexicalEditor | null, id: Picker, defaultSize: number) {
  const [font, setFont] = useState(DEFAULT_FONT);
  const [baseSize, setBaseSize] = useState(defaultSize);
  useLayoutEffect(() => {
    if (!editor || (id !== "font-size" && id !== "font-family")) return;
    const sync = () =>
      editor.read(() => {
        const selection = $getSelection();
        setFont($fontValue(selection, id));
        if (id === "font-size")
          setBaseSize(
            $isRangeSelection(selection)
              ? $inheritedSize(selection.anchor.getNode(), defaultSize)
              : defaultSize
          );
      });
    sync();
    return editor.registerUpdateListener(sync);
  }, [editor, id, defaultSize]);
  return { font, baseSize };
}

export function FormatPicker({ id, editor, defaultSize, closeMore }: IFormatPickerProps) {
  const { font, baseSize } = useSelectedFont(editor, id, defaultSize);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [current, setCurrent] = useState("");
  const saved = useRef<RangeSelection | null>(null);
  const pending = useRef<(() => void) | null>(null);

  // Radix moves focus into the picker. Capture the range before it leaves Lexical.
  function onOpenChange(open: boolean) {
    if (!open) return;
    pending.current = null;
    editor?.getEditorState().read(() => {
      const selection = $getSelection();
      saved.current = $isRangeSelection(selection) ? selection.clone() : null;
      if (id === "color" || id === "background-color")
        setCurrent(selection ? $getSelectionStyleValueForProperty(selection, id) : "");
    });
  }

  function choose(value: string | null) {
    pending.current = () => {
      if (saved.current) $setSelection(saved.current);
      if (id === "insert") {
        if (value) $insertCustomBlock(value);
      } else {
        $applyTextStyle({ [id]: value === DEFAULT_FONT ? null : value });
      }
    };
  }

  function onCloseAutoFocus(event: Event) {
    const action = pending.current;
    if (!action) return;
    event.preventDefault();
    pending.current = null;
    editor?.update(action, { tag: HISTORY_PUSH_TAG });
    closeMore();
  }

  if (id === "font-family" || id === "font-size") {
    const size = id === "font-size";
    const label = size ? "Font size" : "Font family";
    const pixels = font === DEFAULT_FONT ? baseSize : parseFloat(font);
    const family = FONT_FAMILIES.find(([, value]) => value === font)?.[0];
    const caption = size ? pixels || "—" : font === DEFAULT_FONT ? "Default" : family || "Mixed";
    function step(delta: number) {
      editor?.update(() => $stepFontSize(delta, defaultSize), { tag: HISTORY_PUSH_TAG });
    }
    const select = (
      <Select value={font} onOpenChange={onOpenChange} onValueChange={choose}>
        <SelectTrigger aria-label={label} title={size ? "Font size (px)" : family || label}>
          <SelectValue placeholder={size ? "—" : "Mixed"}>{caption}</SelectValue>
        </SelectTrigger>
        <SelectContent
          container={container}
          align="start"
          sideOffset={4}
          collisionPadding={10}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <SelectItem value={DEFAULT_FONT}>
            {size ? `Default (${baseSize} px)` : "Default"}
          </SelectItem>
          {size
            ? FONT_SIZES.map((n) => (
                <SelectItem key={n} value={n + "px"}>
                  {n} px
                </SelectItem>
              ))
            : FONT_FAMILIES.map(([name, family]) => (
                <SelectItem key={name} value={family} textValue={name}>
                  {name}
                  <span aria-hidden="true" lang="bn" style={{ fontFamily: family }}>
                    বাংলা
                  </span>
                </SelectItem>
              ))}
        </SelectContent>
      </Select>
    );
    return (
      <div className={`format-select ${id}`} ref={setContainer}>
        {size && (
          <ToolButton
            aria-label="Decrease font size"
            disabled={pixels <= MIN_FONT_SIZE}
            onClick={() => step(-1)}
          >
            <Minus />
          </ToolButton>
        )}
        {select}
        {size && (
          <ToolButton
            aria-label="Increase font size"
            disabled={pixels >= MAX_FONT_SIZE}
            onClick={() => step(1)}
          >
            <Plus />
          </ToolButton>
        )}
      </div>
    );
  }

  if (id === "insert")
    return (
      <div className="format-select" ref={setContainer}>
        <Select value="" onOpenChange={onOpenChange} onValueChange={choose}>
          <SelectTrigger aria-label="Insert block">
            <SelectValue placeholder="Insert block" />
          </SelectTrigger>
          <SelectContent
            container={container}
            align="end"
            sideOffset={4}
            collisionPadding={10}
            onCloseAutoFocus={onCloseAutoFocus}
          >
            {BLOCK_OPTIONS.map(([value, name, Icon]) => (
              <SelectItem key={value} value={value}>
                <Icon /> {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );

  const highlight = id === "background-color";
  const label = highlight ? "Highlight color" : "Text color";
  const Icon = highlight ? Highlighter : Baseline;
  return (
    <Popover.Root onOpenChange={onOpenChange}>
      <ToolHint label={label}>
        <Popover.Trigger aria-label={label}>
          <Icon />
        </Popover.Trigger>
      </ToolHint>
      <Popover.Content
        className="color-picker"
        aria-label={label}
        sideOffset={8}
        collisionPadding={10}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <strong>{label}</strong>
        <div className="color-options">
          {SWATCHES.map(([name, color]) => (
            <Popover.Close
              key={color}
              aria-label={name}
              aria-pressed={color === current}
              title={name}
              onClick={() => choose(color)}
            >
              <span style={{ backgroundColor: color }}>{color === current && <Check />}</span>
            </Popover.Close>
          ))}
        </div>
        <Popover.Close className="clear-color" onClick={() => choose(null)}>
          <Eraser /> {highlight ? "Clear highlight" : "Clear text color"}
        </Popover.Close>
      </Popover.Content>
    </Popover.Root>
  );
}
