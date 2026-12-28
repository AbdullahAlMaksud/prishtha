import { useImperativeHandle, useLayoutEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { CodeNode, CodeHighlightNode } from "@lexical/code";
import { TableNode, TableRowNode, TableCellNode } from "@lexical/table";
import { TablePlugin } from "@lexical/react/LexicalTablePlugin";
import { CheckListPlugin } from "@lexical/react/LexicalCheckListPlugin";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { LinkPlugin } from "@lexical/react/LexicalLinkPlugin";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { ListNode, ListItemNode } from "@lexical/list";
import { LinkNode, AutoLinkNode } from "@lexical/link";
import {
  $getRoot,
  $getSelection,
  $isRangeSelection,
  KEY_DOWN_COMMAND,
  COMMAND_PRIORITY_CRITICAL,
  type LexicalEditor,
} from "lexical";
import { lexicalTheme } from "@/features/rich-text-editor/lexical-theme";
import { CustomBlockNode } from "@/features/rich-text-editor/custom-block-node";
import { SlashMenu } from "@/features/rich-text-editor/slash-menu";
import { TableTools } from "@/features/rich-text-editor/table-tools";

// A second key can arrive before the browser reports selectionchange after Home or End.
// Use the visible caret so Enter or Delete cannot erase a previously selected range.
function EditorBindings({ editorRef }: Pick<IRichEditorProps, "editorRef">) {
  const [editor] = useLexicalComposerContext();
  useImperativeHandle(editorRef, () => editor, [editor]);
  useLayoutEffect(
    () =>
      editor.registerCommand(
        KEY_DOWN_COMMAND,
        (event) => {
          if (!["Enter", "Backspace", "Delete"].includes(event.key) || event.isComposing)
            return false;
          const selection = $getSelection();
          if (!$isRangeSelection(selection) || selection.isCollapsed()) return false;
          const native = window.getSelection();
          if (
            native?.isCollapsed &&
            native.rangeCount &&
            editor.getRootElement()?.contains(native.anchorNode)
          ) {
            selection.applyDOMRange(native.getRangeAt(0));
          }
          return false;
        },
        COMMAND_PRIORITY_CRITICAL
      ),
    [editor]
  );
  return null;
}
interface IRichEditorProps {
  initial?: string;
  editorRef: React.Ref<LexicalEditor>;
  change: (value: { rich: string; text: string }) => void;
}
export function RichEditor({ initial, editorRef, change }: IRichEditorProps) {
  return (
    <LexicalComposer
      initialConfig={{
        namespace: "PrishthaRichEditor",
        theme: lexicalTheme,
        nodes: [
          HeadingNode,
          QuoteNode,
          ListNode,
          ListItemNode,
          LinkNode,
          AutoLinkNode,
          CustomBlockNode,
          CodeNode,
          CodeHighlightNode,
          TableNode,
          TableRowNode,
          TableCellNode,
          HorizontalRuleNode,
        ],
        editorState: initial,
        onError: (error) => {
          throw error;
        },
      }}
    >
      <RichTextPlugin
        contentEditable={<ContentEditable className="writing rich" aria-label="Document body" />}
        placeholder={<div className="hint">Start writing or type / for blocks…</div>}
        ErrorBoundary={LexicalErrorBoundary}
      />
      <HistoryPlugin />
      <EditorBindings editorRef={editorRef} />
      <ListPlugin />
      <CheckListPlugin />
      <TablePlugin hasHorizontalScroll />
      <TableTools />
      <LinkPlugin />
      <SlashMenu />
      <OnChangePlugin
        ignoreSelectionChange
        ignoreHistoryMergeTagChange={false}
        onChange={(state) =>
          change({
            rich: JSON.stringify(state),
            text: state.read(() => $getRoot().getTextContent()),
          })
        }
      />
    </LexicalComposer>
  );
}
