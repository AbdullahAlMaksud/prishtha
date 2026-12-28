import { $getSelectionStyleValueForProperty, $patchStyleText } from "@lexical/selection";
import { HeadingNode } from "@lexical/rich-text";
import { $getNearestNodeOfType } from "@lexical/utils";
import {
  $getEditor,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  getStyleObjectFromCSS,
  type BaseSelection,
  type LexicalEditor,
  type LexicalNode,
} from "lexical";

import { FONTS } from "@/features/workspace/constants/editor";

export const FONT_FAMILIES = [
  ["Lora", FONTS.Serif],
  ["DM Sans", FONTS.Sans],
  ["Mono", FONTS.Mono],
  ["Noto Serif Bengali", '"Bangla Serif", serif'],
  ["Noto Sans Bengali", '"Bangla Sans", sans-serif'],
  ["SolaimanLipi", '"SolaimanLipi", serif'],
  ["Adorsho Lipi", '"Adorsho Lipi", serif'],
  ["Hind Siliguri", '"Hind Siliguri", sans-serif'],
  ["Anek Bangla", '"Anek Bangla", sans-serif'],
  ["Tiro Bangla", '"Tiro Bangla", serif'],
  ["Baloo Da 2", '"Baloo Da 2", sans-serif'],
  ["Alkatra", '"Alkatra", serif'],
  ["Atma", '"Atma", sans-serif'],
  ["Galada", '"Galada", serif'],
  ["Mina", '"Mina", sans-serif'],
  ["UN Bangla", '"UN Bangla", serif'],
] as const;

export const DEFAULT_FONT = "default";
export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 96;
export const FONT_SIZES = [
  8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48, 56, 64, 72, 96,
];

export type FontProperty = "font-family" | "font-size";

export function $fontValue(selection: BaseSelection | null, property: FontProperty) {
  // A caret can have a different typing style after resetting the surrounding text's font.
  if ($isRangeSelection(selection) && selection.isCollapsed())
    return getStyleObjectFromCSS(selection.style)?.[property] ?? DEFAULT_FONT;
  return selection
    ? $getSelectionStyleValueForProperty(selection, property, DEFAULT_FONT)
    : DEFAULT_FONT;
}

// Headings inherit an em-based size from the theme instead of the body size.
export function $inheritedSize(node: LexicalNode, defaultSize: number) {
  const heading = $getNearestNodeOfType(node, HeadingNode);
  const element = heading && $getEditor().getElementByKey(heading.getKey());
  return element ? Math.round(parseFloat(getComputedStyle(element).fontSize)) : defaultSize;
}

export function observeSelectedFont(
  editor: LexicalEditor,
  property: FontProperty,
  defaultSize: number,
  onChange: (font: string, baseSize: number) => void
) {
  const sync = () => {
    const selection = $getSelection();
    const baseSize =
      property === "font-size" && $isRangeSelection(selection)
        ? $inheritedSize(selection.anchor.getNode(), defaultSize)
        : defaultSize;
    onChange($fontValue(selection, property), baseSize);
  };
  // editor.read() flushes pending focus callbacks during an update, toggling formats twice.
  editor.getEditorState().read(sync, { editor });
  return editor.registerUpdateListener(({ editorState }) => editorState.read(sync, { editor }));
}

export function $applyTextStyle(patch: Parameters<typeof $patchStyleText>[1]) {
  const selection = $getSelection() ?? $getRoot().selectEnd();
  $patchStyleText(selection, patch);
  // Keep the typing style in sync if input arrives before the next selectionchange.
  if ($isRangeSelection(selection) && !selection.isCollapsed()) {
    const focus = selection.focus.getNode();
    if ($isTextNode(focus)) selection.setStyle(focus.getStyle());
  }
}

export function $stepFontSize(step: number, defaultSize: number) {
  // Keep relative differences when the selection spans multiple font sizes.
  $applyTextStyle({
    "font-size": (value, target) => {
      const node = $isRangeSelection(target) ? target.anchor.getNode() : target;
      const size = parseFloat(value || "") || $inheritedSize(node, defaultSize);
      return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, size + step)) + "px";
    },
  });
}
