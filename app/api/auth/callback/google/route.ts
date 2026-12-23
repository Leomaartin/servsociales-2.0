import { NextRequest, NextResponse } from "next/server";
import {
  signSessionToken,
  SESSION_COOKIE_NAME,
  getAuthRedirectUri,
  getAppOrigin,
  esSuperadminEmail,
  cleanEnvValue,
} from "../../../../../lib/auth";
import { loginConGoogleDB, obtenerEstadoGeneral } from "../../../../../lib/db-service";
import { sanitizeInternalRedirectUrl } from "../../../../../lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const appOrigin = getAppOrigin(req);
  const loginUrl = new URL("/login", appOrigin);

  if (error) {
    loginUrl.searchParams.set("error", error);
    return NextResponse.redirect(loginUrl);
  }

  if (!code) {
    loginUrl.searchParams.set("error", "no_code");
    return NextResponse.redirect(loginUrl);
  }

  // Verificar state contra la cookie temporal para evitar ataques CSRF
  const savedState = req.cookies.get("cez_oauth_state")?.value;
  if (!state || !savedState || state !== savedState) {
    loginUrl.searchParams.set("error", "invalid_state");
    return NextResponse.redirect(loginUrl);
  }

  const clientId = cleanEnvValue(process.env["GOOGLE_CLIENT_ID"]);
  const clientSecret = cleanEnvValue(process.env["GOOGLE_CLIENT_SECRET"]);

  if (!clientId || !clientSecret) {
    loginUrl.searchParams.set("error", "missing_credentials");
    return NextResponse.redirect(loginUrl);
  }

  const redirectUri = getAuthRedirectUri(req);
  console.log("[AUTH] Procesando callback Google OAuth con redirect_uri:", redirectUri);

  try {
    // 1. Intercambiar code por token de acceso
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code: code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenResponse.ok) {
      const errBody = await tokenResponse.text();
      console.error("Error intercambiando código OAuth de Google:", errBody);
      loginUrl.searchParams.set("error", "token_exchange_failed");
      return NextResponse.redirect(loginUrl);
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // 2. Obtener la información del perfil del usuario desde Google
    const userInfoResponse = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!userInfoResponse.ok) {
      console.error("Error obteniendo datos de usuario desde Google");
      loginUrl.searchParams.set("error", "userinfo_failed");
      return NextResponse.redirect(loginUrl);
    }

    const userInfo = await userInfoResponse.json();
    const userEmail = userInfo.email
      ? String(userInfo.email).toLowerCase().trim()
      : "";

    if (!userEmail) {
      loginUrl.searchParams.set("error", "no_email");
      return NextResponse.redirect(loginUrl);
    }

    if (userInfo.email_verified !== true) {
      loginUrl.searchParams.set("error", "email_not_verified");
      return NextResponse.redirect(loginUrl);
    }

    const userName =
      userInfo.name ? String(userInfo.name).trim() : userEmail.split("@")[0];

    // 3. Registrar o actualizar usuario en la tabla Usuario de PostgreSQL (servsociales)
    const usuarioDb = await loginConGoogleDB({
      nombre: userName,
      gmail: userEmail,
      foto: userInfo.picture ? String(userInfo.picture) : null,
      googleId: userInfo.sub ? String(userInfo.sub) : null,
    });

    const estado = await obtenerEstadoGeneral();

    const esSuperadmin =
      usuarioDb.rol === "super" ||
      Boolean(usuarioDb.esSuperadmin) ||
      esSuperadminEmail(userEmail);

    const esAdmin =
      esSuperadmin ||
      usuarioDb.rol === "admin" ||
      Boolean(usuarioDb.esAdmin);

    const esMedico =
      !esSuperadmin &&
      !esAdmin &&
      (usuarioDb.rol === "medico" || Boolean(usuarioDb.esMedico));

    // 4. Generar JWT de sesión firmado (igual que en Sistema Fraudes)
    const sessionToken = await signSessionToken({
      id: usuarioDb.id,
      email: usuarioDb.gmail,
      name: usuarioDb.nombre,
      picture: usuarioDb.foto || userInfo.picture,
      sub: userInfo.sub,
      role: esSuperadmin ? "superadmin" : esAdmin ? "administrador" : esMedico ? "medico" : "cliente",
      esMedico,
      esAdmin,
      esSuperadmin,
    });

    // 5. Redirigir a la URL de origen o a /monitoreo si es superadmin, /admin si es admin, /medico si es médico o a / (servicios)
    const savedRedirect = req.cookies.get("cez_redirect_to")?.value;
    const defaultDestination = esSuperadmin ? "/monitoreo" : esAdmin ? "/admin" : esMedico ? "/medico" : "/";
    const targetPath = sanitizeInternalRedirectUrl(savedRedirect, defaultDestination);
    const destinationUrl = new URL(targetPath, appOrigin);
    const successResponse = NextResponse.redirect(destinationUrl);

    successResponse.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 días de sesión
    });

    // Eliminar cookies temporales
    successResponse.cookies.delete("cez_oauth_state");
    successResponse.cookies.delete("cez_redirect_to");

    return successResponse;
  } catch (err: unknown) {
    console.error("Error procesando callback de Google:", err);
    loginUrl.searchParams.set("error", "internal_error");
    return NextResponse.redirect(loginUrl);
  }
}
