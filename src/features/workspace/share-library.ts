import type { IDraft } from "./types/document";
import type { IShareLink } from "./sharing";
import { MODES } from "./constants/editor";

export interface ISavedShare extends IShareLink {
  key: string;
  draftId: string;
  title: string;
  mode: IDraft["mode"];
  created: number;
}

const PREFIX = "prishtha:share:";
export const SHARE_CHANGE = "prishtha-share-change";
const temporary = new Map<string, ISavedShare>();

export function rememberShare(draft: IDraft, link: IShareLink) {
  const item: ISavedShare = {
    ...link,
    key: PREFIX + crypto.randomUUID(),
    draftId: draft.id,
    title: draft.title.trim() || draft.text.trim().slice(0, 60) || "Untitled",
    mode: draft.mode,
    created: Date.now(),
  };
  try {
    localStorage.setItem(item.key, JSON.stringify(item));
  } catch {
    // Keep removal available in this tab even when browser storage is full.
    temporary.set(item.key, item);
  }
  window.dispatchEvent(new Event(SHARE_CHANGE));
  return !temporary.has(item.key);
}

export function readShares() {
  const items = [...temporary.values()];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      try {
        const item = JSON.parse(localStorage.getItem(key) || "null");
        if (
          item?.key === key &&
          typeof item.title === "string" &&
          typeof item.draftId === "string" &&
          Object.hasOwn(MODES, item.mode) &&
          Number.isFinite(item.created) &&
          typeof item.fragment === "string" &&
          /^(r[\w-]+|read=~[\w-]+\.[\w-]+)$/.test(item.fragment)
        )
          items.push(item);
      } catch {
        // A damaged record must not hide the other links.
      }
    }
  } catch {
    // Storage may be disabled.
  }
  return items.sort((a, b) => b.created - a.created);
}

export async function removeShare(item: ISavedShare) {
  if (item.id && item.receipt) {
    const response = await fetch("/api/share", {
      method: "DELETE",
      headers: { "X-Prishtha-Id": item.id, "X-Prishtha-Receipt": item.receipt },
      cache: "no-store",
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || data?.removed !== true)
      throw Error(data?.error || "Could not stop sharing. Please try again.");
  }
  if (!temporary.delete(item.key)) localStorage.removeItem(item.key);
  window.dispatchEvent(new Event(SHARE_CHANGE));
}
