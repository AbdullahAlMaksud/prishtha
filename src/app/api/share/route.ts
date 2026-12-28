import { branch, fileId, idPattern, maxBytes, repo } from "@/features/workspace/sharing";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const maxDuration = 30;
const uploadDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const uploads = new Map<string, number>();
let reset = 0;
const respond = (data: object, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const token = () =>
  process.env.PRISHTHA_GITHUB_TOKEN?.trim()
    .replace(/^(['"])(.*)\1$/, "$2")
    .replace(/^(?:Bearer|token)\s+/i, "")
    .replace(/(?:\\r)?\\n$/, "")
    .trim();

export function GET() {
  return respond({ configured: !!token() });
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") || new URL(request.url).host;
  const protocol =
    request.headers.get("x-forwarded-proto") || new URL(request.url).protocol.slice(0, -1);
  return origin === protocol + "://" + host;
}

const contentsUrl = (id: string) =>
  "https://api.github.com/repos/" + repo + "/contents/documents/" + id + ".bin";

// Only the successful uploader receives this receipt. The reader URL has no delete authority.
function signReceipt(id: string, sha: string, key: string) {
  return createHmac("sha256", process.env.PRISHTHA_SHARE_SECRET?.trim() || key)
    .update(["prishtha/delete/v1", repo, branch, id, sha].join("\n"))
    .digest("base64url");
}

async function writeSnapshot(key: string, id: string, method: "PUT" | "DELETE", body: object) {
  return fetch(contentsUrl(id), {
    method,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(22000),
    headers: {
      Authorization: "Bearer " + key,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "Prishtha",
    },
    body: JSON.stringify({ branch, ...body }),
  });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return respond({ error: "Invalid origin." }, 403);
  const key = token();
  if (!key) return respond({ error: "GitHub sharing is unavailable." }, 503);
  const id = request.headers.get("x-prishtha-id") || "";
  const receipt = request.headers.get("x-prishtha-receipt") || "";
  if (!idPattern.test(id) || !id.includes("/") || !/^[a-f0-9]{40}\.[\w-]{43}$/.test(receipt))
    return respond({ error: "Invalid share details." }, 400);
  const [sha, signature] = receipt.split(".");
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(signReceipt(id, sha, key))))
    return respond({ error: "Could not verify ownership of this link." }, 403);
  try {
    const response = await writeSnapshot(key, id, "DELETE", {
      sha,
      message: "Remove shared document snapshot [skip ci]",
    });
    if (response.status === 200) return respond({ removed: true });
  } catch {
    // Keep the local receipt when deletion is unconfirmed.
  }
  return respond({ error: "Could not confirm removal. Please try again." }, 502);
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return respond({ error: "Invalid origin." }, 403);
  const key = token();
  if (!key)
    return respond({ error: "GitHub sharing is not configured. Choose a link-only copy." }, 503);
  if (request.headers.get("content-type") !== "application/octet-stream")
    return respond({ error: "Invalid format." }, 415);
  if (Number(request.headers.get("content-length")) > maxBytes)
    return respond({ error: "Snapshot too large." }, 413);
  const locator = request.headers.get("x-prishtha-locator");
  if (locator !== null && !/^[A-Za-z0-9_-]{43}$/.test(locator))
    return respond({ error: "Invalid lookup token." }, 400);
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength < 48 || bytes.byteLength > maxBytes)
    return respond({ error: "Invalid snapshot size." }, 413);
  const now = Date.now();
  if (now >= reset) {
    uploads.clear();
    reset = now + 60000;
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const count = uploads.get(ip) ?? 0;
  if (count >= 4 || uploads.size >= 1024)
    return respond({ error: "Please wait a minute before sharing again." }, 429);
  uploads.set(ip, count + 1);
  const name = locator ? await fileId(locator) : randomUUID().replaceAll("-", "");
  const id = uploadDay.format(now) + "/" + name;
  try {
    const response = await writeSnapshot(key, id, "PUT", {
      message: "Store encrypted document snapshot [skip ci]",
      content: Buffer.from(bytes).toString("base64"),
    });
    if (response.status === 201) {
      const sha = (await response.json()).content?.sha;
      if (typeof sha !== "string" || !/^[a-f0-9]{40}$/.test(sha)) return respond({ id }, 201);
      return respond({ id, receipt: sha + "." + signReceipt(id, sha, key) }, 201);
    }
    // Classify errors without logging response bodies, credentials or document data.
    const reason = await response
      .json()
      .then((data) => String(data?.message ?? ""))
      .catch(() => "");
    const cause =
      response.status === 401
        ? "invalid credentials"
        : /rate limit/i.test(reason) || response.status === 429
          ? "rate limit"
          : /resource not accessible by personal access token/i.test(reason)
            ? "personal token lacks repository write access"
            : /resource not accessible by integration/i.test(reason)
              ? "app lacks repository write access"
              : /protected branch|repository rule|GH006|GH013/i.test(reason)
                ? "branch protection"
                : /branch.*not found/i.test(reason)
                  ? "missing branch"
                  : response.status === 404
                    ? "repository unavailable to token"
                    : "upload rejected";
    console.warn("GitHub share failed", response.status, cause);
    if (cause === "rate limit") return respond({ error: "GitHub is busy. Try again later." }, 429);
    if ([401, 403, 404].includes(response.status)) {
      return respond(
        { error: "GitHub denied the upload. The site owner needs to check repository access." },
        502
      );
    }
  } catch {
    /* Never echo GitHub response data or secrets. */
  }
  return respond({ error: "Could not confirm the upload. Please retry." }, 502);
}
