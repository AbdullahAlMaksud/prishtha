import { describe, expect, it } from "vitest";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  createEditor,
} from "lexical";

import { CustomBlockNode } from "@/features/rich-text-editor/custom-block-node";
import { $insertCustomBlock } from "@/features/rich-text-editor/insert-block";

function edit(action: () => void) {
  const editor = createEditor({
    nodes: [CustomBlockNode],
    onError: (error) => {
      throw error;
    },
  });
  editor.update(action, { discrete: true });
  return editor.getEditorState().toJSON().root.children;
}

describe("Custom block insertion", () => {
  it("inserts repeated blocks into a blank draft with a single typing line after them", () => {
    const nodes = edit(() => {
      $getRoot().append($createParagraphNode());
      $insertCustomBlock("date");
      $insertCustomBlock("date");
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) throw Error("Expected a text caret");
      selection.insertText("Next");
    });
    expect(nodes).toMatchObject([
      { type: "custom-block", blockType: "date" },
      { type: "custom-block", blockType: "date" },
      { type: "paragraph", children: [{ text: "Next" }] },
    ]);
  });

  it.each([
    [0, ["sticky", "LeftRight"]],
    [4, ["Left", "sticky", "Right"]],
    [9, ["LeftRight", "sticky", ""]],
  ] as const)("keeps the text on both sides of offset %i", (offset, expected) => {
    const nodes = edit(() => {
      const text = $createTextNode("LeftRight");
      $getRoot().append($createParagraphNode().append(text));
      text.select(offset, offset);
      $insertCustomBlock("sticky");
    });
    expect(nodes).toMatchObject(
      expected.map((part) =>
        part === "sticky"
          ? { type: "custom-block", blockType: "sticky" }
          : { type: "paragraph", children: part ? [{ text: part }] : [] }
      )
    );
  });
});
