import { cookies } from "next/headers";
import { NextRequest } from "next/server";

export interface SessionUser {
  id?: number;
  email: string;
  name: string;
  picture?: string;
  sub?: string;
  role?: string;
  esMedico?: boolean;
  esAdmin?: boolean;
  esSuperadmin?: boolean;
  nroUsuario?: string | null;
  dni?: string | null;
  iat?: number;
  exp?: number;
}

export function esSuperadminEmail(email?: string | null): boolean {
  if (!email) return false;
  const cleanEmail = email.toLowerCase().trim();
  const rawList = process.env.SUPERADMIN_EMAILS || process.env.ADMIN_INITIAL_EMAIL || "admin@gmail.com,leomartin9808@gmail.com";
  const superadmins = rawList
    .toLowerCase()
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
  return superadmins.includes(cleanEmail);
}

export const SESSION_COOKIE_NAME = "cez_session";

function getSecretKey(): Uint8Array {
  const secret = cleanEnvValue(
    process.env["AUTH_SECRET"] || process.env["NEXTAUTH_SECRET"]
  );
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "FATAL [ISO 27001 A.8.24]: AUTH_SECRET no está configurada en las variables de entorno de producción."
      );
    }
    console.warn(
      "[ALERTA DE SEGURIDAD ISO 27001]: AUTH_SECRET no está definida en .env. Usando clave de desarrollo provisional. Defina AUTH_SECRET para producción."
    );
    return new TextEncoder().encode(
      "dev_local_only_secret_key_change_in_production_2026"
    );
  }
  return new TextEncoder().encode(secret);
}

function base64UrlEncode(data: Uint8Array | string): string {
  const binary =
    typeof data === "string" ? new TextEncoder().encode(data) : data;

  let base64 = "";
  if (typeof Buffer !== "undefined") {
    base64 = Buffer.from(binary).toString("base64");
  } else {
    base64 = btoa(String.fromCharCode(...binary));
  }
  return base64.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlDecode(str: string): Uint8Array {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

export async function signSessionToken(
  payload: Omit<SessionUser, "iat" | "exp">,
  expiresInSeconds = 60 * 60 * 24 * 7
): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionUser = {
    ...payload,
    email: payload.email.toLowerCase().trim(),
    iat: now,
    exp: now + expiresInSeconds,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const dataToSign = new TextEncoder().encode(
    `${encodedHeader}.${encodedPayload}`
  );

  const key = await crypto.subtle.importKey(
    "raw",
    getSecretKey() as unknown as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    dataToSign as unknown as BufferSource
  );
  const encodedSignature = base64UrlEncode(new Uint8Array(signature));

  return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
}

export async function verifySessionToken(
  token: string
): Promise<SessionUser | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const dataToVerify = new TextEncoder().encode(
    `${encodedHeader}.${encodedPayload}`
  );
  const signatureBytes = base64UrlDecode(encodedSignature);

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      getSecretKey() as unknown as BufferSource,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes as unknown as BufferSource,
      dataToVerify as unknown as BufferSource
    );

    if (!isValid) return null;

    const payloadJson = new TextDecoder().decode(
      base64UrlDecode(encodedPayload)
    );
    const payload: SessionUser = JSON.parse(payloadJson);

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      return null;
    }

    return payload;
  } catch (err) {
    console.error("Error verificando token de sesión:", err);
    return null;
  }
}

export async function getSessionFromRequest(
  req: NextRequest
): Promise<SessionUser | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifySessionToken(token);
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifySessionToken(token);
}

export function cleanEnvValue(value?: string | null): string {
  if (!value) return "";
  return value.trim().replace(/^["']|["']$/g, "").trim();
}

export function getAppOrigin(req: NextRequest): string {
  // Leer variables en tiempo de ejecución (evita el inlining en build de NEXT_PUBLIC_* en Docker/EasyPanel)
  const runtimeAppUrl = cleanEnvValue(
    process.env["APP_URL"] ||
      process.env["AUTH_URL"] ||
      process.env["NEXT_PUBLIC_APP_URL"]
  );

  if (runtimeAppUrl && !runtimeAppUrl.includes("localhost")) {
    return runtimeAppUrl.replace(/\/+$/, "");
  }

  const rawForwardedHost =
    req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const forwardedHost = rawForwardedHost.split(",")[0].trim();

  const rawForwardedProto = req.headers.get("x-forwarded-proto") || "";
  let forwardedProto = rawForwardedProto
    .split(",")[0]
    .trim()
    .replace(/:$/, "");

  const isLocalHost =
    !forwardedHost ||
    forwardedHost.includes("localhost") ||
    forwardedHost.startsWith("127.0.0.1") ||
    forwardedHost.startsWith("0.0.0.0");

  if (!isLocalHost) {
    if (!forwardedProto || (process.env.NODE_ENV === "production" && forwardedProto === "http")) {
      forwardedProto = "https";
    }
    return `${forwardedProto}://${forwardedHost}`.replace(/\/+$/, "");
  }

  const localOrigin =
    runtimeAppUrl.replace(/\/+$/, "") ||
    `${req.nextUrl.protocol}//${req.nextUrl.host}`;
  return localOrigin.replace(/\/+$/, "");
}

export function getAuthRedirectUri(req: NextRequest): string {
  const origin = getAppOrigin(req);
  return `${origin}/api/auth/callback/google`;
}

