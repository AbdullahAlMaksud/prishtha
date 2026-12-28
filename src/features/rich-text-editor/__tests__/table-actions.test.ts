import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  createEditor,
} from "lexical";
import { describe, expect, it } from "vitest";

import { blocks } from "@/features/blocks/catalog";
import { $insertBlock } from "@/features/rich-text-editor/insert-block";
import { $activeTable, $extendTable } from "@/features/rich-text-editor/table-actions";

const tableBlock = blocks.find((block) => block.id === "table")!;

function editTable(action: (table: TableNode) => void) {
  const editor = createEditor({
    nodes: [TableNode, TableRowNode, TableCellNode],
    onError: (error) => {
      throw error;
    },
  });
  editor.update(
    () => {
      const p = $createParagraphNode();
      $getRoot().append(p);
      p.select();
      $insertBlock(tableBlock);
      const table = $activeTable();
      if (!table) throw Error("Expected the caret in the new table");
      action(table);
    },
    { discrete: true }
  );
}

function $cells(table: TableNode) {
  return table
    .getChildren<TableRowNode>()
    .map((row) => row.getChildren<TableCellNode>().map((cell) => cell.getTextContent()));
}

describe("Rich text tables", () => {
  it("starts with four empty cells and leaves a paragraph for typing below", () => {
    editTable((table) => {
      expect($cells(table)).toEqual([
        ["", ""],
        ["", ""],
      ]);
      expect(table.getNextSibling()?.getType()).toBe("paragraph");
      const selection = $getSelection();
      if (!$isRangeSelection(selection)) throw Error("Expected a text caret");
      selection.insertText("নাম");
      expect($cells(table)[0][0]).toBe("নাম");
    });
  });

  it("does not nest a second table inside an empty or filled cell", () => {
    editTable((table) => {
      $insertBlock(tableBlock);
      const cell = table.getFirstChildOrThrow<TableRowNode>().getFirstChildOrThrow<TableCellNode>();
      const p = cell.getFirstChildOrThrow();
      expect(p.getType()).toBe("paragraph");
      p.selectStart().insertText("Example");
      $insertBlock(tableBlock);
      expect(cell.getChildrenSize()).toBe(1);
      expect($cells(table)[0][0]).toBe("Example");
      expect($getRoot().getChildrenSize()).toBe(2);
    });
  });

  it("appends at the edges without replacing existing cells", () => {
    editTable((table) => {
      table.selectEnd().insertText("Keep");
      table.selectStart();
      $extendTable(table.getKey(), "row");
      $extendTable(table.getKey(), "column");
      expect($cells(table)).toEqual([
        ["", "", ""],
        ["", "Keep", ""],
        ["", "", ""],
      ]);
      expect($activeTable()?.getKey()).toBe(table.getKey());
    });
  });

  it("keeps surrounding text outside the grid", () => {
    editTable((table) => {
      const p = $createParagraphNode();
      const text = $createTextNode("BeforeAfter");
      table.insertAfter(p.append(text));
      text.select(6, 6);
      $insertBlock(tableBlock);
      expect($activeTable()?.getPreviousSibling()?.getTextContent()).toBe("Before");
      expect($activeTable()?.getNextSibling()?.getTextContent()).toBe("After");
    });
  });
});
