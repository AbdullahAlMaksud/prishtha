import {
  $createTableNodeWithDimensions,
  $findTableNode,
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
