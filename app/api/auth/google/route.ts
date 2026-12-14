import { NextRequest, NextResponse } from "next/server";
import { getAuthRedirectUri, getAppOrigin, cleanEnvValue } from "../../../../lib/auth";
import { sanitizeInternalRedirectUrl } from "../../../../lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const appOrigin = getAppOrigin(req);
  const clientId = cleanEnvValue(process.env["GOOGLE_CLIENT_ID"]);

  if (!clientId) {
    console.error("[AUTH] Error: GOOGLE_CLIENT_ID no configurada en .env");
    return NextResponse.redirect(
      new URL("/login?error=missing_credentials", appOrigin)
    );
  }

  // Determinar la URL base de redirección precisa para Google OAuth
  const redirectUri = getAuthRedirectUri(req);
  console.log("[AUTH] Iniciando Google OAuth con redirect_uri:", redirectUri);

  // Generar un state criptográfico aleatorio para protección CSRF
  const array = new Uint8Array(24);
  crypto.getRandomValues(array);
  const state = Array.from(array, (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");

  const params = new URLSearchParams({
    client_id: clientId.trim(),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: state,
    prompt: "select_account",
    access_type: "online",
  });

  const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  const from = req.nextUrl.searchParams.get("from");
  const response = NextResponse.redirect(googleAuthUrl);

  // Guardar el state en una cookie temporal para verificar en el callback
  response.cookies.set("cez_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  // Guardar la URL de retorno si vino con ?from= (validada contra SSRF / Open Redirect)
  const safeFrom = from ? sanitizeInternalRedirectUrl(from, "") : "";
  if (safeFrom) {
    response.cookies.set("cez_redirect_to", safeFrom, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 10,
    });
  }

  return response;
}
