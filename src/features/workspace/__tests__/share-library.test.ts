import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { readShares, rememberShare, removeShare } from "../share-library";

const draft = {
  id: "draft",
  mode: "simple",
  title: "স্মৃতি",
  text: "private notes",
  updated: 1,
} as const;
const upload = { fragment: "r" + "A".repeat(46), id: "test", receipt: "private-receipt" };
const portable = { fragment: "read=~copy.key" };

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", {
    get length() {
      return store.size;
    },
    key: (i: number) => Array.from(store.keys())[i],
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps multiple snapshots separate from the local draft and skips damaged entries", async () => {
  const network = vi.fn();
  vi.stubGlobal("fetch", network);
  localStorage.setItem("prishtha:file:draft", JSON.stringify(draft));
  localStorage.setItem("prishtha:share:broken", "{");
  rememberShare(draft, upload);
  rememberShare(draft, portable);
  const items = readShares();
  expect(items).toHaveLength(2);
  expect(JSON.stringify(items)).not.toContain(draft.text);
  await removeShare(items.find((item) => !item.receipt)!);
  expect(network).not.toHaveBeenCalled();
  expect(localStorage.getItem("prishtha:file:draft")).toEqual(JSON.stringify(draft));
  localStorage.removeItem("prishtha:file:draft");
  expect(readShares()).toMatchObject([{ ...upload, draftId: draft.id, title: draft.title }]);
});

it("keeps removal access until the server confirms and sends no reader key", async () => {
  const network = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ error: "Try later" }, { status: 502 }))
    .mockResolvedValueOnce(Response.json({ removed: true }));
  vi.stubGlobal("fetch", network);
  rememberShare(draft, upload);
  const [item] = readShares();
  await expect(removeShare(item)).rejects.toThrow("Try later");
  expect(readShares()).toEqual([item]);
  await removeShare(item);
  expect(readShares()).toEqual([]);
  expect(network.mock.calls[0][1]).toMatchObject({
    method: "DELETE",
    headers: { "X-Prishtha-Id": upload.id, "X-Prishtha-Receipt": upload.receipt },
  });
  expect(JSON.stringify(network.mock.calls)).not.toContain(upload.fragment);
});

it("retains a temporary entry when local storage is full", async () => {
  localStorage.setItem = () => {
    throw Error("No space");
  };
  expect(rememberShare(draft, portable)).toBe(false);
  const [item] = readShares();
  expect(item.fragment).toBe(portable.fragment);
  await removeShare(item);
  expect(readShares()).toHaveLength(0);
});
