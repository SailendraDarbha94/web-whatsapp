import { isUserId } from "@/lib/whatsapp/ids";
import { normalizeTemplate, type MessageTemplate } from "@/lib/whatsapp/templates";

/**
 * Who a message goes to: a phone number (digits with country code), or the
 * business-scoped user id of a customer who hasn't shared their number.
 */
export type WhatsAppRecipient =
  | { kind: "phone"; digits: string }
  | { kind: "user"; userId: string };

export type SendWhatsAppPayload =
  | {
      mode: "text";
      recipient: WhatsAppRecipient;
      body: string;
    }
  | {
      mode: "template";
      recipient: WhatsAppRecipient;
      templateName: string;
      templateLanguage: string;
      /** The template's filled-in variables (see templateComponents). */
      components?: Record<string, unknown>[];
    };

const INTERNATIONAL_HINT = "Start with + and the country code, for example +44 7700 900123.";

/**
 * A recipient an operator typed: a BSUID, or a number in international
 * format ("+44 7700 900123" or "0044 7700 900123"). Numbers without "+" or
 * "00" are refused rather than guessed: a national number such as
 * "(479) 555-0123" would otherwise be read as +47 and reach someone in
 * another country. Throws "Invalid phone number…".
 */
export function parseTypedRecipient(input: string): WhatsAppRecipient {
  // Pasted numbers often carry invisible direction marks or a full-width "＋".
  const value = input.normalize("NFKC").replace(/\p{Cf}/gu, "").trim();
  if (isUserId(value)) return { kind: "user", userId: value };
  if (!value.startsWith("+") && !value.startsWith("00")) {
    throw new Error(`Invalid phone number. ${INTERNATIONAL_HINT}`);
  }
  return { kind: "phone", digits: normalizeWhatsAppTo(value) };
}

/** Digits of an international number ("+44 7700 900123", "0044…" → "447700900123"). */
export function normalizeWhatsAppTo(input: string): string {
  const trimmed = input.trim();
  let digits = trimmed.replace(/\D/g, "");
  // "00" is the international dialling prefix in most countries.
  if (!trimmed.startsWith("+") && digits.startsWith("00")) digits = digits.slice(2);
  // No country code starts with 0, and the length must fit E.164.
  if (digits.startsWith("0") || digits.length < 8 || digits.length > 15) {
    throw new Error(`Invalid phone number. ${INTERNATIONAL_HINT}`);
  }
  return digits;
}

/** How a recipient is written for people: "+447700900123", or the BSUID. */
export function formatRecipient(recipient: WhatsAppRecipient): string {
  return recipient.kind === "phone" ? `+${recipient.digits}` : recipient.userId;
}

function readWhatsAppConfig(): {
  version: string;
  phoneNumberId: string;
  token: string;
} {
  const version = process.env.WHATSAPP_API_VERSION?.trim() || "v25.0";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (!phoneNumberId || !token) {
    const missing: string[] = [];
    if (!phoneNumberId) missing.push("WHATSAPP_PHONE_NUMBER_ID");
    if (!token) missing.push("WHATSAPP_ACCESS_TOKEN");
    throw new Error(
      `WhatsApp env not loaded: ${missing.join(", ")}. Add them to .env.local next to package.json (exact names), save, then restart \`npm run dev\`. On Vercel/hosting, add the same keys in the project environment settings.`
    );
  }

  return { version, phoneNumberId, token };
}

export async function sendWhatsAppMessage(payload: SendWhatsAppPayload) {
  const { version, phoneNumberId, token } = readWhatsAppConfig();
  const { recipient } = payload;

  const graphBody: Record<string, unknown> = {
    messaging_product: "whatsapp",
    // Always "+" and country code: without the "+", Meta may prepend this
    // business number's own country code and deliver to someone else.
    ...(recipient.kind === "phone"
      ? { to: formatRecipient(recipient) }
      : { recipient: recipient.userId }),
    type: payload.mode,
  };

  if (payload.mode === "text") {
    graphBody.text = {
      preview_url: false,
      body: payload.body.trim(),
    };
  } else {
    graphBody.template = {
      name: payload.templateName,
      language: { code: payload.templateLanguage },
      ...(payload.components?.length ? { components: payload.components } : {}),
    };
  }

  const url = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(graphBody),
  });

  const data = (await res.json().catch(() => null)) as GraphResponse | null;

  if (!res.ok) {
    console.error(
      "[whatsapp/cloud-api] Meta Graph API error:",
      JSON.stringify({ httpStatus: res.status, body: data }, null, 2)
    );
    const message = formatGraphError(data, res.status);
    const err = new Error(message) as Error & { status?: number; raw?: unknown };
    // Map Meta 401/403 to 502 so clients don't confuse WhatsApp token failures with Firebase 401
    err.status =
      res.status === 401 || res.status === 403 ? 502 : res.status;
    err.raw = data;
    throw err;
  }

  return data as GraphSuccessResponse;
}

const TEMPLATES_TIMEOUT_MS = 15_000;
const TEMPLATES_PAGE_SIZE = 100;
/** Enough for any account: unverified ones are capped at 250 templates. */
const TEMPLATES_MAX_PAGES = 20;
/** How long a fetched template list is reused, so sends don't each ask Meta. */
const TEMPLATES_CACHE_MS = 60_000;

let templateCache: { key: string; at: number; templates: MessageTemplate[] } | undefined;

/** The WhatsApp Business Account that owns the templates, if it's configured. */
function readBusinessAccountId(): string | undefined {
  const id = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
  return id && /^\d{5,32}$/.test(id) ? id : undefined;
}

/** Whether the template list can be read (WHATSAPP_BUSINESS_ACCOUNT_ID is set). */
export function messageTemplatesConfigured(): boolean {
  return readBusinessAccountId() !== undefined;
}

/**
 * The account's message templates, in every status, sorted by name. Reads
 * them from Meta at most once a minute unless `refresh` is set. Throws with
 * a `status` for the browser when Meta can't be read.
 */
export async function listMessageTemplates(options: { refresh?: boolean } = {}): Promise<MessageTemplate[]> {
  const { version, token } = readWhatsAppConfig();
  const accountId = readBusinessAccountId();
  if (!accountId) {
    throw new Error(
      "WhatsApp env not loaded: WHATSAPP_BUSINESS_ACCOUNT_ID. Set it to the WhatsApp Business Account ID (not the phone number ID) to list templates."
    );
  }

  const key = `${version}/${accountId}`;
  if (
    !options.refresh &&
    templateCache?.key === key &&
    Date.now() - templateCache.at < TEMPLATES_CACHE_MS
  ) {
    return templateCache.templates;
  }

  const templates: MessageTemplate[] = [];
  let after: string | undefined;
  for (let page = 0; page < TEMPLATES_MAX_PAGES; page++) {
    const query = new URLSearchParams({
      fields: "name,language,status,category,parameter_format,components",
      limit: String(TEMPLATES_PAGE_SIZE),
    });
    if (after) query.set("after", after);
    const res = await fetch(
      `https://graph.facebook.com/${version}/${accountId}/message_templates?${query.toString()}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(TEMPLATES_TIMEOUT_MS),
      }
    );
    const data = (await res.json().catch(() => null)) as GraphTemplatesResponse | null;
    if (!res.ok || !data) {
      console.error(
        "[whatsapp/cloud-api] could not list templates:",
        JSON.stringify({ httpStatus: res.status, error: data?.error ?? null })
      );
      const err = new Error(
        `Could not load templates from WhatsApp. ${formatGraphError(data, res.status)} ` +
          "Check that WHATSAPP_BUSINESS_ACCOUNT_ID is the WhatsApp Business Account ID and that the token has whatsapp_business_management."
      ) as Error & { status?: number };
      err.status = 502;
      throw err;
    }
    for (const item of Array.isArray(data.data) ? data.data : []) {
      const template = normalizeTemplate(item);
      if (template) templates.push(template);
    }
    // Page with the cursor, never with a URL taken from the response.
    after = data.paging?.next ? data.paging.cursors?.after : undefined;
    if (!after) break;
  }

  templates.sort(
    (a, b) => a.name.localeCompare(b.name) || a.language.localeCompare(b.language)
  );
  templateCache = { key, at: Date.now(), templates };
  return templates;
}

/**
 * One template by exact name and language. A template missing from the
 * cached list is looked up again, since it may have just been approved.
 */
export async function findMessageTemplate(
  name: string,
  language: string
): Promise<MessageTemplate | undefined> {
  const match = (templates: MessageTemplate[]) =>
    templates.find((t) => t.name === name && t.language === language);
  const cached = templateCache;
  const found = match(await listMessageTemplates());
  if (found || templateCache !== cached) return found;
  return match(await listMessageTemplates({ refresh: true }));
}

type GraphTemplatesResponse = {
  data?: unknown[];
  paging?: { cursors?: { after?: string }; next?: string };
  error?: GraphErrorEntry;
};

type GraphErrorEntry = {
  message?: string;
  type?: string;
  code?: number;
  error_subcode?: number;
  is_transient?: boolean;
};

type GraphResponse = {
  error?: GraphErrorEntry;
  messages?: unknown;
};

export type GraphSuccessResponse = {
  messaging_product?: string;
  /** `wa_id` is the WhatsApp id Meta resolved the number to; it keys the conversation. */
  contacts?: { input?: string; wa_id?: string; user_id?: string }[];
  messages?: { id?: string }[];
};

/** Thrown by fetchWhatsAppMedia. `status` is the HTTP status to return to the browser. */
export class WhatsAppMediaError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "WhatsAppMediaError";
    this.status = status;
  }
}

type GraphMediaResponse = {
  url?: string;
  mime_type?: string;
  file_size?: number | string;
  id?: string;
  error?: GraphErrorEntry;
};

const MEDIA_ID_PATTERN = /^\d{1,32}$/;
const MEDIA_LOOKUP_TIMEOUT_MS = 15_000;
/** Time allowed for the download to start; the body then streams to the browser. */
const MEDIA_DOWNLOAD_HEADERS_TIMEOUT_MS = 20_000;
/** Hosts Meta serves media from. The bearer token is never sent anywhere else. */
const META_MEDIA_HOST_SUFFIXES = [".fbsbx.com", ".fbcdn.net", ".facebook.com", ".whatsapp.net"];

const MEDIA_EXPIRED_MESSAGE =
  "This media is no longer available. WhatsApp only keeps customer media for 7 days.";

/** "Audio/OGG; codecs=opus" -> "audio/ogg". */
function baseType(mimeType: string | undefined): string | undefined {
  return mimeType?.split(";")[0]?.trim().toLowerCase() || undefined;
}

/** The browser went away mid-request; nobody will see the response. */
function cancelledError(): WhatsAppMediaError {
  return new WhatsAppMediaError("Request cancelled.", 499);
}

function isMetaMediaHost(hostname: string): boolean {
  return META_MEDIA_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix));
}

function withTimeout(timeoutMs: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([timeout, signal]) : timeout;
}

/**
 * Download inbound media by its Meta media id: resolve the id to a
 * short-lived URL (GET /{media-id}, valid for 5 minutes), then fetch that URL
 * with the same bearer token. The token never leaves the server; callers
 * stream `body` onward. Pass the incoming request's `signal` so the upstream
 * download stops if the browser goes away.
 */
export async function fetchWhatsAppMedia(
  mediaId: string,
  options: {
    signal?: AbortSignal;
    /** The mime_type the webhook reported, to tell real HTML files from error pages. */
    expectedMimeType?: string;
  } = {}
): Promise<{
  body: ReadableStream<Uint8Array>;
  contentType?: string;
}> {
  if (!MEDIA_ID_PATTERN.test(mediaId)) {
    throw new WhatsAppMediaError("Invalid media id.", 400);
  }
  const { version, phoneNumberId, token } = readWhatsAppConfig();
  const { signal } = options;
  const expectsHtml = baseType(options.expectedMimeType) === "text/html";

  // A 404 from the download URL usually means it expired between the two
  // calls; Meta's guidance is to look the id up again once.
  for (let attempt = 1; ; attempt++) {
    const downloadUrl = await resolveMediaUrl(mediaId, version, phoneNumberId, token, signal);

    const headersTimeout = new AbortController();
    const timer = setTimeout(() => headersTimeout.abort(), MEDIA_DOWNLOAD_HEADERS_TIMEOUT_MS);
    let fileRes: Response;
    try {
      fileRes = await fetch(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: signal ? AbortSignal.any([headersTimeout.signal, signal]) : headersTimeout.signal,
      });
    } catch (e) {
      if (signal?.aborted) throw cancelledError();
      console.error("[whatsapp/cloud-api] media download request failed:", e);
      throw new WhatsAppMediaError("Could not download the media from WhatsApp.", 502);
    } finally {
      clearTimeout(timer);
    }

    const contentType = fileRes.headers.get("content-type") ?? undefined;
    // An HTML body is an error page, unless the customer really sent an HTML file.
    const looksLikeErrorPage = baseType(contentType) === "text/html" && !expectsHtml;
    if (fileRes.ok && fileRes.body && !looksLikeErrorPage) {
      return { body: fileRes.body, contentType };
    }

    await fileRes.body?.cancel().catch(() => {});
    if (fileRes.status === 404 && attempt < 2) continue;
    console.error(
      "[whatsapp/cloud-api] media download failed:",
      JSON.stringify({ httpStatus: fileRes.status, contentType: contentType ?? null })
    );
    throw fileRes.status === 404
      ? new WhatsAppMediaError(MEDIA_EXPIRED_MESSAGE, 410)
      : new WhatsAppMediaError("Could not download the media from WhatsApp.", 502);
  }
}

/** GET /{media-id}: returns the short-lived download URL for the media. */
async function resolveMediaUrl(
  mediaId: string,
  version: string,
  phoneNumberId: string,
  token: string,
  signal?: AbortSignal
): Promise<URL> {
  const lookupUrl = new URL(`https://graph.facebook.com/${version}/${mediaId}`);
  // Only succeeds if the media belongs to this business phone number.
  lookupUrl.searchParams.set("phone_number_id", phoneNumberId);

  let lookupRes: Response;
  try {
    lookupRes = await fetch(lookupUrl, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: withTimeout(MEDIA_LOOKUP_TIMEOUT_MS, signal),
    });
  } catch (e) {
    if (signal?.aborted) throw cancelledError();
    console.error("[whatsapp/cloud-api] media lookup request failed:", e);
    throw new WhatsAppMediaError("Could not reach WhatsApp to look up the media.", 502);
  }

  const meta = (await lookupRes.json().catch(() => null)) as GraphMediaResponse | null;
  if (!lookupRes.ok || !meta?.url) {
    console.error(
      "[whatsapp/cloud-api] media lookup failed:",
      JSON.stringify({ httpStatus: lookupRes.status, error: meta?.error ?? null })
    );
    throw mediaLookupError(meta, lookupRes.status);
  }

  let downloadUrl: URL;
  try {
    downloadUrl = new URL(meta.url);
  } catch {
    throw new WhatsAppMediaError("WhatsApp returned an invalid media URL.", 502);
  }
  if (downloadUrl.protocol !== "https:" || !isMetaMediaHost(downloadUrl.hostname)) {
    console.error(
      "[whatsapp/cloud-api] refusing to send the access token to media host:",
      downloadUrl.hostname
    );
    throw new WhatsAppMediaError("WhatsApp returned an unexpected media URL.", 502);
  }
  return downloadUrl;
}

/** Graph rate-limit / throttling codes (some arrive as HTTP 400 or 403). */
const GRAPH_THROTTLE_CODES = new Set([4, 17, 32, 613, 80007, 130429]);

function mediaLookupError(
  data: GraphMediaResponse | null,
  httpStatus: number
): WhatsAppMediaError {
  const code = data?.error?.code;
  if (data?.error?.is_transient === true || (code !== undefined && GRAPH_THROTTLE_CODES.has(code))) {
    return new WhatsAppMediaError("WhatsApp is busy right now. Try again in a moment.", 503);
  }
  if (httpStatus === 401 || httpStatus === 403 || code === 190) {
    return new WhatsAppMediaError(
      "WhatsApp rejected the access token (WHATSAPP_ACCESS_TOKEN).",
      502
    );
  }
  // Code 100 / HTTP 400 or 404: the id is unknown, expired, or not on this number.
  if (code === 100 || httpStatus === 400 || httpStatus === 404) {
    return new WhatsAppMediaError(MEDIA_EXPIRED_MESSAGE, 410);
  }
  return new WhatsAppMediaError(
    `Could not look up the media on WhatsApp (HTTP ${httpStatus}).`,
    502
  );
}

function formatGraphError(data: GraphResponse | null, httpStatus: number): string {
  const rawMsg = data?.error?.message;
  const oauthCode = data?.error?.code;
  const subcode = data?.error?.error_subcode;

  const metaDetail = [
    rawMsg && `message: ${rawMsg}`,
    oauthCode != null && `code: ${oauthCode}`,
    subcode != null && `subcode: ${subcode}`,
  ]
    .filter(Boolean)
    .join(", ");

  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    oauthCode === 190 ||
    (rawMsg &&
      /authentication|invalid.*session|oauth|access token/i.test(rawMsg))
  ) {
    return (
      "WhatsApp API rejected the access token (WHATSAPP_ACCESS_TOKEN). " +
      "Use a System User token (Business settings → System users) that has the app and this number's WhatsApp accounts assigned, with whatsapp_business_messaging and whatsapp_business_management, " +
      "and ensure WHATSAPP_PHONE_NUMBER_ID is the 'Phone number ID' for that WhatsApp Business account." +
      (metaDetail ? ` Meta said: ${metaDetail}.` : "")
    ).trim();
  }

  if (metaDetail) return `WhatsApp API error (HTTP ${httpStatus}): ${metaDetail}.`;
  if (rawMsg) return rawMsg;
  if (httpStatus >= 400) return `WhatsApp API error (HTTP ${httpStatus}).`;
  return "WhatsApp API request failed.";
}
