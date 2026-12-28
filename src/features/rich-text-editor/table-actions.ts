import {
  $createTableNodeWithDimensions,
  $deleteTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $findTableNode,
  $getTableCellNodeFromLexicalNode,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableNode,
  $isTableSelection,
} from "@lexical/table";
import { $insertNodeToNearestRootAtCaret } from "@lexical/utils";
import {
  $caretFromPoint,
  $createParagraphNode,
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  type NodeKey,
} from "lexical";

export function $activeTable() {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) && !$isTableSelection(selection)) return null;
  return $findTableNode(selection.focus.getNode());
}

export function $tableControls() {
  const selection = $getSelection();
  if (!$isRangeSelection(selection) && !$isTableSelection(selection)) return null;
  const cell = $getTableCellNodeFromLexicalNode(selection.focus.getNode());
  const table = cell && $findTableNode(cell);
  if (!table) return null;
  const rows = table.getChildrenSize();
  const columns = table.getColumnCount();
  let selectedRows = cell.getRowSpan();
  let selectedColumns = cell.getColSpan();
  if ($isTableSelection(selection)) {
    const { fromX, fromY, toX, toY } = selection.getShape();
    selectedRows = toY - fromY + 1;
    selectedColumns = toX - fromX + 1;
  } else if (!cell.is($getTableCellNodeFromLexicalNode(selection.anchor.getNode()))) {
    return null;
  }
  // Lexical removes the entire table when every row or column is selected.
  return {
    key: table.getKey(),
    rows,
    columns,
    canRemoveRow: selectedRows < rows,
    canRemoveColumn: selectedColumns < columns,
  };
}

export function $removeFromTable(key: NodeKey, direction: "row" | "column") {
  const controls = $tableControls();
  if (controls?.key !== key) return;
  if (direction === "row" && controls.canRemoveRow) $deleteTableRowAtSelection();
  if (direction === "column" && controls.canRemoveColumn) $deleteTableColumnAtSelection();
}

export function $insertTable() {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  // A table cell is itself a Lexical shadow root. Never insert another table there.
  if ($activeTable() || $findTableNode(selection.anchor.getNode())) return;
  const table = $createTableNodeWithDimensions(2, 2, { rows: true, columns: false });
  $insertNodeToNearestRootAtCaret(table, $caretFromPoint(selection.focus, "next"), {
    removeEmptyDestination: true,
    $shouldSplit: () => false,
  });
  if (!table.getNextSibling()) table.insertAfter($createParagraphNode());
  table.selectStart();
}

export function $extendTable(key: NodeKey, direction: "row" | "column") {
  const table = $getNodeByKey(key);
  if (!$isTableNode(table)) return;
  // Anchor the operation at the edge, regardless of which cell the user was editing.
  if (direction === "row") {
    table.selectEnd();
    $insertTableRowAtSelection()?.selectStart();
  } else {
    table.getFirstChildOrThrow().selectEnd();
    $insertTableColumnAtSelection()?.selectStart();
  }
}
