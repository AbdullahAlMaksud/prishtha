import { useRef, useState, type RefObject } from "react";

import * as Popover from "@radix-ui/react-popover";
import { $getSelectionStyleValueForProperty, $patchStyleText } from "@lexical/selection";
import {
  $getRoot,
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
  Palette,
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
import { ToolHint } from "@/features/workspace/tool-hint";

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

export type Picker = "color" | "background-color" | "insert";
interface IFormatPickerProps {
  id: Picker;
  editor: RefObject<LexicalEditor | null>;
  closeMore: () => void;
}

export function FormatPicker({ id, editor, closeMore }: IFormatPickerProps) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [current, setCurrent] = useState("");
  const saved = useRef<RangeSelection | null>(null);
  const pending = useRef<(() => void) | null>(null);

  // Radix moves focus into the picker. Capture the range before it leaves Lexical.
  function onOpenChange(open: boolean) {
    if (!open) return;
    pending.current = null;
    editor.current?.getEditorState().read(() => {
      const selection = $getSelection();
      saved.current = $isRangeSelection(selection) ? selection.clone() : null;
      if (id !== "insert")
        setCurrent(selection ? $getSelectionStyleValueForProperty(selection, id) : "");
    });
  }

  function choose(value: string | null) {
    pending.current = () => {
      if (saved.current) $setSelection(saved.current);
      else if (!$getSelection()) $getRoot().selectEnd();
      if (id === "insert") {
        if (value) $insertCustomBlock(value);
      } else {
        const selection = $getSelection();
        if (selection) $patchStyleText(selection, { [id]: value });
      }
    };
  }

  function onCloseAutoFocus(event: Event) {
    const action = pending.current;
    if (!action) return;
    event.preventDefault();
    pending.current = null;
    editor.current?.update(action, { tag: HISTORY_PUSH_TAG });
    closeMore();
  }

  if (id === "insert")
    return (
      <div className="block-select" ref={setContainer}>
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
