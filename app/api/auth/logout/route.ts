import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, getAppOrigin } from "../../../../lib/auth";
import { sanitizeInternalRedirectUrl } from "../../../../lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const appOrigin = getAppOrigin(req);
  const from = req.nextUrl.searchParams.get("from");
  const targetPath = sanitizeInternalRedirectUrl(from, "/viajes");
  const targetUrl = new URL(targetPath, appOrigin);
  const response = NextResponse.redirect(targetUrl);
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

export async function POST() {
  const response = NextResponse.json({ ok: true, message: "Sesión cerrada" });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

