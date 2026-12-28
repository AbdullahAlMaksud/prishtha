import { $patchStyleText } from "@lexical/selection";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  createEditor,
} from "lexical";
import { describe, expect, it } from "vitest";

import {
  $applyTextStyle,
  $fontValue,
  $stepFontSize,
  DEFAULT_FONT,
  FONT_FAMILIES,
  observeSelectedFont,
} from "@/features/rich-text-editor/font-format";

function edit(action: () => void) {
  const editor = createEditor({
    onError: (error) => {
      throw error;
    },
  });
  editor.update(action, { discrete: true });
}

describe("Rich text font formatting", () => {
  it("applies a toolbar toggle once while the font picker tracks a backward selection", () => {
    const editor = createEditor();
    const sizes: string[] = [];
    const stop = observeSelectedFont(editor, "font-size", 20, (size) => sizes.push(size));
    editor.update(
      () => {
        const text = $createTextNode("আগে বাংলা পরে").setStyle("font-size: 25px;");
        $getRoot().append($createParagraphNode().append(text));
        text.select(9, 4);
      },
      {
        discrete: true,
        // The toolbar dispatches its toggle in the update callback of editor.focus().
        onUpdate: () =>
          editor.update(() => {
            const selection = $getSelection();
            if ($isRangeSelection(selection)) selection.formatText("strikethrough");
          }),
      }
    );
    editor.read(() => {
      expect($getSelection()?.getTextContent()).toBe("বাংলা");
      const struck = $getRoot()
        .getAllTextNodes()
        .filter((node) => node.hasFormat("strikethrough"));
      expect(struck.map((node) => node.getTextContent())).toEqual(["বাংলা"]);
    });
    expect(sizes.at(-1)).toBe("25px");
    stop();
  });

  it("shows the reset typing size even when the adjacent text has a custom size", () => {
    edit(() => {
      const text = $createTextNode("Hello").setStyle("font-size: 24px;");
      $getRoot().append($createParagraphNode().append(text));
      const caret = text.select(2, 2);
      caret.setStyle(text.getStyle());
      $applyTextStyle({ "font-size": null });
      expect($fontValue(caret, "font-size")).toBe(DEFAULT_FONT);
      expect(text.getStyle()).toContain("24px");
    });
  });

  it("sizes new text relative to the writing preference and preserves the family", () => {
    edit(() => {
      const paragraph = $createParagraphNode();
      $getRoot().append(paragraph);
      const selection = paragraph.select();
      const family = FONT_FAMILIES[1][1];
      $patchStyleText(selection, { "font-family": family });
      $stepFontSize(1, 23);
      selection.insertText("লেখা");
      expect($fontValue($getSelection(), "font-family")).toBe(family);
      expect($fontValue($getSelection(), "font-size")).toBe("24px");
    });
  });

  it("changes mixed sizes relatively without restyling adjacent text", () => {
    edit(() => {
      const left = $createTextNode("First").setStyle("font-size: 30px;");
      const right = $createTextNode("Second").setStyle("color: red;");
      const end = $createTextNode("End");
      $getRoot().append($createParagraphNode().append(left, right, end));
      const selection = left.select();
      selection.setTextNodeRange(left, 0, right, 6);
      expect($fontValue(selection, "font-size")).toBe("");
      $stepFontSize(-1, 20);
      expect(left.getStyle()).toContain("29px");
      expect(right.getStyle()).toContain("19px");
      expect(right.getStyle()).toContain("red");
      expect(end.getStyle()).toBe("");
      expect($fontValue(end.select(0, 3), "font-size")).toBe(DEFAULT_FONT);
    });
  });

  it.each([
    [8, -1],
    [96, 1],
  ])("keeps the size within the %i px boundary", (size, step) => {
    edit(() => {
      const text = $createTextNode("Hello").setStyle(`font-size: ${size}px;`);
      $getRoot().append($createParagraphNode().append(text));
      text.select(0, 5);
      $stepFontSize(step, 20);
      expect($fontValue($getSelection(), "font-size")).toBe(size + "px");
    });
  });
});
