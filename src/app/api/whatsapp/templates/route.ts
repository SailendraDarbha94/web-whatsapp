import { NextResponse, type NextRequest } from "next/server";
import { authorizeOperator } from "@/lib/firebase/operator-auth";
import { listMessageTemplates, messageTemplatesConfigured } from "@/lib/whatsapp/cloud-api";

export const runtime = "nodejs";

/**
 * GET /api/whatsapp/templates[?refresh=1]
 *
 * The WhatsApp account's message templates, for the template picker.
 * `configured: false` means WHATSAPP_BUSINESS_ACCOUNT_ID isn't set, so the
 * list can't be read and operators type a template name instead. Requires an
 * operator's Firebase ID token in `Authorization: Bearer …`.
 */
export async function GET(request: NextRequest) {
  const auth = await authorizeOperator(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!messageTemplatesConfigured()) {
    return NextResponse.json({ configured: false, templates: [] });
  }

  try {
    const refresh = request.nextUrl.searchParams.get("refresh") === "1";
    const templates = await listMessageTemplates({ refresh });
    return NextResponse.json(
      { configured: true, templates },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (e) {
    const err = e as Error & { status?: number };
    const message = err.message || "Could not load templates.";
    if (message.includes("WhatsApp env not loaded")) {
      console.error("[api/whatsapp/templates] configuration:", message);
      return NextResponse.json({ error: message }, { status: 500 });
    }
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      return NextResponse.json(
        { error: "WhatsApp took too long to return the templates. Try again." },
        { status: 504 }
      );
    }
    const status =
      typeof err.status === "number" && err.status >= 400 && err.status <= 599 ? err.status : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
