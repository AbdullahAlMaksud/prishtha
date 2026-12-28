import { useLayoutEffect, useRef, useState } from "react";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { HISTORY_PUSH_TAG, type NodeKey } from "lexical";
import { Plus } from "lucide-react";

import { $activeTable, $extendTable } from "@/features/rich-text-editor/table-actions";

interface IActiveTable {
  key: NodeKey;
  rows: number;
  columns: number;
}

export function TableTools() {
  const [editor] = useLexicalComposerContext();
  const [active, setActive] = useState<IActiveTable | null>(null);
  const tools = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const sync = () => {
      const next = editor.getEditorState().read(() => {
        const table = $activeTable();
        if (!table) return null;
        return {
          key: table.getKey(),
          rows: table.getChildrenSize(),
          columns: table.getColumnCount(),
        };
      });
      setActive((prev) =>
        prev?.key === next?.key && prev?.rows === next?.rows && prev?.columns === next?.columns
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
      <button type="button" aria-label="Add row" onClick={() => add("row")}>
        <Plus /> Row
      </button>
      <button type="button" aria-label="Add column" onClick={() => add("column")}>
        <Plus /> Column
      </button>
    </div>
  );
}
