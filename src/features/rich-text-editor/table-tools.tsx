import { useLayoutEffect, useRef, useState } from "react";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { HISTORY_PUSH_TAG } from "lexical";
import { Minus, Plus } from "lucide-react";

import {
  $extendTable,
  $removeFromTable,
  $tableControls,
} from "@/features/rich-text-editor/table-actions";
import { ToolButton } from "@/features/workspace/tool-hint";

export function TableTools() {
  const [editor] = useLexicalComposerContext();
  const [active, setActive] = useState<ReturnType<typeof $tableControls>>(null);
  const tools = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const sync = () => {
      const next = editor.getEditorState().read($tableControls);
      setActive((prev) =>
        prev?.key === next?.key &&
        prev?.rows === next?.rows &&
        prev?.columns === next?.columns &&
        prev?.canRemoveRow === next?.canRemoveRow &&
        prev?.canRemoveColumn === next?.canRemoveColumn
          ? prev
          : next
      );
    };
    sync();
    return editor.registerUpdateListener(sync);
  }, [editor]);

  // Keep controls outside contenteditable and the document's saved/printed content.
  const key = active?.key;
  useLayoutEffect(() => {
    const bar = tools.current;
    const root = editor.getRootElement();
    const table = key ? editor.getElementByKey(key) : null;
    if (!bar || !table || !root) return;
    table.setAttribute("data-table-active", "");
    const position = () => {
      bar.style.top = table.offsetTop + table.offsetHeight + "px";
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(table);
    observer.observe(root);
    return () => {
      observer.disconnect();
      table.removeAttribute("data-table-active");
    };
  }, [editor, key]);

  if (!active) return null;
  function add(direction: "row" | "column") {
    if (!key) return;
    editor.update(() => $extendTable(key, direction), {
      tag: HISTORY_PUSH_TAG,
      onUpdate: () => {
        const table = editor.getElementByKey(key);
        if (!table) return;
        table.scrollLeft = direction === "column" ? table.scrollWidth : 0;
      },
    });
  }

  return (
    <div
      ref={tools}
      className="table-tools"
      role="group"
      aria-label="Table controls"
      onMouseDown={(event) => event.preventDefault()}
    >
      <span aria-live="polite" aria-label={`${active.rows} rows, ${active.columns} columns`}>
        {active.rows} × {active.columns}
      </span>
      {(["row", "column"] as const).map((axis) => (
        <div className="table-axis" key={axis}>
          <ToolButton
            aria-label={"Remove " + axis}
            hint={"Remove selected " + axis}
            disabled={axis === "row" ? !active.canRemoveRow : !active.canRemoveColumn}
            onClick={() =>
              editor.update(() => $removeFromTable(active.key, axis), { tag: HISTORY_PUSH_TAG })
            }
          >
            <Minus />
          </ToolButton>
          {axis === "row" ? "Row" : "Column"}
          <ToolButton aria-label={"Add " + axis} onClick={() => add(axis)}>
            <Plus />
          </ToolButton>
        </div>
      ))}
    </div>
  );
}
