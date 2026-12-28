import { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Link2Off,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { emptyDraft } from "@/features/workspace/library";
import { MODES } from "@/features/workspace/constants/editor";
import { readShares, removeShare, SHARE_CHANGE, type ISavedShare } from "./share-library";
import type { IDraft, Mode } from "@/features/workspace/types/document";

interface IDraftsProps {
  files: IDraft[];
  draft: IDraft;
  disabled: boolean;
  select: (file: IDraft) => void;
  discard: (file: IDraft) => void;
}
function SharedFile({ item }: { item: ISavedShare }) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const canStop = !!(item.id && item.receipt);
  const link = location.origin + "/#" + item.fragment;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setError("");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Open the snapshot and copy the address from your browser.");
    }
  }
  async function remove() {
    if (
      !confirm(
        canStop
          ? "Stop sharing this snapshot? Your draft and other links will stay. Git history, cached files and saved copies may remain."
          : "Remove this link from the list? Anyone with the link can still open it."
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await removeShare(item);
    } catch (err) {
      setError(
        err instanceof TypeError ? "Check your connection and try again." : (err as Error).message
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="shared-file">
      <strong>{item.title}</strong>
      <small>
        {MODES[item.mode]} · {item.id ? "Uploaded" : "Link-only"} ·{" "}
        {new Date(item.created).toLocaleString()}
      </small>
      <div className="share-actions">
        <a href={link} target="_blank" rel="noreferrer">
          <ExternalLink /> Open
        </a>
        <button onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy link"}
        </button>
        <button disabled={busy} onClick={remove}>
          {canStop ? <Link2Off /> : <Trash2 />}
          {busy ? "Removing…" : canStop ? "Stop sharing" : "Remove from list"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </li>
  );
}

const categories = ["all", "simple", "markdown", "rich"] as const;

export function Drafts({ files, draft, disabled, select, discard }: IDraftsProps) {
  const input = useRef<HTMLInputElement>(null);
  const [shares, setShares] = useState(readShares);
  const [shared, setShared] = useState(false);
  const [category, setCategory] = useState<"all" | Mode>("all");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const sync = () => setShares(readShares());
    window.addEventListener("storage", sync);
    window.addEventListener(SHARE_CHANGE, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(SHARE_CHANGE, sync);
    };
  }, []);
  const query = search.trim().toLowerCase();
  const matches = (item: IDraft | ISavedShare) =>
    (category === "all" || category === item.mode) &&
    (!query ||
      item.title.toLowerCase().includes(query) ||
      ("text" in item && item.text.toLowerCase().includes(query)));
  const shown = shared ? shares.filter(matches) : files.filter(matches);
  const sharedIds = new Set(shares.map((item) => item.draftId));

  async function importFile(file?: File) {
    if (!file) return;
    if (!/\.(md|markdown|txt)$/i.test(file.name))
      return alert("Choose a Markdown or plain text file.");
    try {
      const mode = /\.txt$/i.test(file.name) ? "simple" : "markdown";
      const source = await file.text();
      const heading = mode === "markdown" ? source.match(/^# ([^\r\n]+)\r?\n\r?\n/) : null;
      select({
        ...emptyDraft(mode),
        title: heading?.[1] || file.name.replace(/\.[^.]+$/, ""),
        text: source.slice(heading?.[0].length ?? 0),
      });
    } catch {
      alert("Could not read this file.");
    }
  }
  return (
    <>
      <div className="draft-tabs" role="group" aria-label="Library">
        <button
          aria-pressed={!shared}
          onClick={() => {
            if (shared) setSearch("");
            setShared(false);
          }}
        >
          <FileText /> Saved <span>{files.length}</span>
        </button>
        <button
          aria-pressed={shared}
          onClick={() => {
            if (!shared) setSearch("");
            setShared(true);
          }}
        >
          <Link2 /> Shared <span>{shares.length}</span>
        </button>
      </div>
      <div className="draft-search">
        <Search />
        <input
          type="search"
          className="wide"
          aria-label="Search"
          value={search}
          placeholder={shared ? "Search shared titles" : "Search titles and content"}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      <div className="draft-filters" role="group" aria-label="Category">
        {categories.map((mode) => (
          <button key={mode} aria-pressed={category === mode} onClick={() => setCategory(mode)}>
            {mode === "all" ? "All" : MODES[mode]}
          </button>
        ))}
      </div>
      <ul
        className="draft-list"
        key={JSON.stringify([shared, category, query])}
        aria-label={shared ? "Shared links" : "Saved drafts"}
      >
        {shown.length === 0 && (
          <li className="empty-library">
            {shared ? <Link2 /> : <FileText />}
            <strong>
              {query || category !== "all"
                ? "No matches"
                : shared
                  ? "No shared links yet"
                  : "No saved drafts yet"}
            </strong>
            {query || category !== "all" ? (
              <button
                onClick={() => {
                  setSearch("");
                  setCategory("all");
                }}
              >
                Clear filters
              </button>
            ) : (
              <p>
                {shared
                  ? "Create a link from Share document to see it here."
                  : "Start writing to save a draft in this browser."}
              </p>
            )}
          </li>
        )}
        {shown.map((file) => {
          if ("fragment" in file) return <SharedFile key={file.key} item={file} />;
          const linked = sharedIds.has(file.id);
          return (
            <li className="file" key={file.id} aria-current={file.id === draft.id}>
              <button disabled={disabled} onClick={() => select(file)}>
                <strong>{file.title.trim() || file.text.trim().slice(0, 60) || "Untitled"}</strong>
                <small>
                  {MODES[file.mode]} · {new Date(file.updated).toLocaleDateString()}
                  {linked && (
                    <span>
                      <Link2 /> Shared
                    </span>
                  )}
                </small>
              </button>
              <button
                aria-label="Delete draft"
                title="Delete draft"
                disabled={disabled}
                onClick={() => {
                  if (
                    confirm(
                      linked
                        ? "Delete this draft? Shared links will remain available under Shared."
                        : "Delete this draft permanently?"
                    )
                  )
                    discard(file);
                }}
              >
                <Trash2 />
              </button>
            </li>
          );
        })}
      </ul>
      <footer>
        {shared ? (
          <p>
            Links created in this browser appear here. Clearing site data removes your sharing
            controls. Link-only copies cannot be disabled.
          </p>
        ) : (
          <>
            <div className="row">
              <button
                className="primary"
                disabled={disabled}
                onClick={() => select(emptyDraft(category === "all" ? draft.mode : category))}
              >
                <Plus /> New draft
              </button>
              <button disabled={disabled} onClick={() => input.current?.click()}>
                <Upload /> Import
              </button>
              <input
                hidden
                ref={input}
                type="file"
                accept=".txt,.md,.markdown"
                onChange={(e) => importFile(e.target.files?.[0])}
              />
            </div>
            <p>Saved in this browser. Download copies before clearing site data.</p>
          </>
        )}
      </footer>
    </>
  );
}
