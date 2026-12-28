import {
  $caretFromPoint,
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $isElementNode,
  $isRootNode,
  $isParagraphNode,
  type LexicalNode,
  type TextNode,
} from "lexical";
import {
  $createHeadingNode,
  $createQuoteNode,
  $isHeadingNode,
  type HeadingTagType,
} from "@lexical/rich-text";
import { $createListNode, $createListItemNode } from "@lexical/list";
import { $createCodeNode } from "@lexical/code";
import { $createTableNodeWithDimensions } from "@lexical/table";
import { $createHorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { $createLinkNode } from "@lexical/link";
import { $insertNodeToNearestRootAtCaret } from "@lexical/utils";
import { $createCustomBlockNode } from "@/features/rich-text-editor/custom-block-node";
import type { Block } from "@/features/blocks/catalog";

function selectText(text: TextNode) {
  text.select(0, text.getTextContentSize());
}

export function $insertCustomBlock(type: string) {
  const selection = $getSelection();
  const range = $isRangeSelection(selection) ? selection : $getRoot().selectEnd();
  const block = $createCustomBlockNode(type, { empty: true });
  // Split in the middle of a line, but don't leave blank lines at its edges.
  $insertNodeToNearestRootAtCaret(block, $caretFromPoint(range.focus, "next"), {
    removeEmptyDestination: true,
    $shouldSplit: () => false,
  });
  const next = block.getNextSibling();
  if ($isElementNode(next)) next.selectStart();
  else block.insertAfter($createParagraphNode()).selectStart();
}

export function $insertBlock(block: Block) {
  const selection = $getSelection();
  if (!$isRangeSelection(selection)) return;
  const { id } = block;
  const text = $createTextNode("sample" in block ? block.sample : "");
  if ("inline" in block) {
    const id = block.id;
    if (id === "link") {
      const href = window.prompt("Link URL", "https://");
      if (!href || !/^(https?:\/\/|mailto:)/i.test(href)) return;
      selection.insertNodes([$createLinkNode(href).append(text)]);
    } else {
      text.toggleFormat(id === "strike" ? "strikethrough" : id === "inline" ? "code" : id);
      selection.insertNodes([text]);
    }
    if (text.isAttached()) selectText(text);
    return;
  }
  let node: LexicalNode;
  if (id === "text") node = $createParagraphNode().append(text);
  else if (/^h[1-6]$/.test(id)) node = $createHeadingNode(id as HeadingTagType).append(text);
  else if (id === "code") node = $createCodeNode().append(text);
  else if (id === "quote") node = $createQuoteNode().append(text);
  else if (id === "callout")
    node = $createQuoteNode().append($createTextNode("Note — ").toggleFormat("bold"), text);
  else if (id === "bullet" || id === "number" || id === "check") {
    node = $createListNode(id).append(
      $createListItemNode(id === "check" ? false : undefined).append(text)
    );
  } else if (id === "divider") node = $createHorizontalRuleNode();
  else if (id === "table") {
    const table = $createTableNodeWithDimensions(3, 2, { rows: true, columns: false });
    const header = table.getFirstChild();
    if ($isElementNode(header)) {
      header.getChildren().forEach((cell, i) => {
        if (!$isElementNode(cell)) return;
        const p = cell.getFirstChild();
        if ($isParagraphNode(p) && i === 0) p.clear().append(text);
      });
    }
    node = table;
  } else return $insertCustomBlock(id);

  const anchor = selection.anchor.getNode();
  const parent = $isElementNode(anchor) ? anchor : anchor.getParentOrThrow();
  if (($isParagraphNode(parent) || $isHeadingNode(parent)) && !parent.getTextContent().trim()) {
    parent.replace(node);
  } else if (!$isRootNode(parent)) {
    const top = parent.getTopLevelElementOrThrow();
    top.insertAfter(node);
  } else selection.insertNodes([node]);

  if (id === "divider" || id === "table" || id === "code") {
    const next = node.getNextSibling() ?? node.insertAfter($createParagraphNode());
    if (!text.isAttached()) {
      next.selectStart();
      return;
    }
  }
  if (text.isAttached()) selectText(text);
}
