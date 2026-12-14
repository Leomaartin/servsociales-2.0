import { NextRequest } from "next/server";
import { getAppOrigin } from "./auth";

/**
 * Sanitiza texto para evitar ataques XSS e inyecciones de código.
 * Remueve etiquetas HTML, scripts, eventos onerror/onload y caracteres de control.
 */
export function sanitizeText(input: unknown, maxLength = 250): string {
  if (typeof input !== "string") return "";
  
  const clean = input
    .replace(/\0/g, "") // Eliminar bytes nulos
    .replace(/<[^>]*>/g, "") // Eliminar etiquetas HTML/XML
    .replace(/javascript:/gi, "") // Eliminar pseudo-protocolos javascript:
    .replace(/data:/gi, "") // Eliminar data: URIs maliciosos
    .replace(/vbscript:/gi, "")
    .replace(/on\w+\s*=/gi, "") // Eliminar handlers de eventos (onclick=, onload=, onerror=)
    .trim();

  return clean.slice(0, maxLength);
}

/**
 * Sanitiza números de documento o identificadores numéricos/alfanuméricos
 */
export function sanitizeIdentifier(input: unknown, maxLength = 30): string {
  if (typeof input !== "string" && typeof input !== "number") return "";
  return String(input)
    .replace(/[^a-zA-Z0-9._-]/g, "")
    .slice(0, maxLength);
}

/**
 * Previene ataques de Path Traversal (A.8.28):
 * Limpia nombres de archivo para que no contengan ../, slashes ni caracteres de control.
 */
export function sanitizeFilename(filename: unknown): string {
  if (typeof filename !== "string") return "archivo_adjunto";
  
  const base = filename
    .replace(/\\/g, "/")
    .split("/")
    .pop() || "archivo";

  return base
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, ".") // Evitar secuencias múltiples de puntos (..)
    .slice(0, 100);
}

/**
 * Protección Anti-CSRF (A.8.28 / OWASP A01):
 * Valida que las peticiones mutantes (POST, PUT, DELETE) provengan del mismo origen.
 */
export function validateCsrfOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true; // Métodos seguros idempotentes
  }

  const originHeader = req.headers.get("origin");
  const refererHeader = req.headers.get("referer");
  const hostHeader = req.headers.get("host");

  if (!originHeader && !refererHeader) {
    // Si no hay encabezados de origen en producción, bloquear para evitar solicitudes ciegas
    if (process.env.NODE_ENV === "production") {
      return false;
    }
    return true;
  }

  const expectedAppOrigin = getAppOrigin(req);
  let expectedHost = "";
  try {
    expectedHost = new URL(expectedAppOrigin).host;
  } catch {
    expectedHost = hostHeader || "";
  }

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host;
      if (originHost === expectedHost) {
        return true;
      }
    } catch {
      return false;
    }
  }

  if (refererHeader) {
    try {
      const refererHost = new URL(refererHeader).host;
      if (refererHost === expectedHost) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

/**
 * Prevención de SSRF (Server-Side Request Forgery) y Open Redirects:
 * Valida que una ruta de redirección sea estrictamente interna (relativa)
 * y que no intente saltar a esquemas externos o IPs privadas.
 */
export function sanitizeInternalRedirectUrl(urlStr: string | null | undefined, defaultUrl = "/mis-turnos"): string {
  if (!urlStr || typeof urlStr !== "string") return defaultUrl;
  const trimmed = urlStr.trim();

  // Debe empezar con / y NO con // (protocol-relative) ni /\
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return defaultUrl;
  }

  // Prevenir caracteres de control o inyecciones de salto de línea
  if (/[\r\n\t]/.test(trimmed)) {
    return defaultUrl;
  }

  return trimmed;
}

/**
 * Valida un archivo enviado como Data URL verificando encabezado MIME permitido,
 * límite real en bytes y magic bytes binarios del contenido decodificado.
 */
export function validarDataUrlArchivo(
  dataUrl: string,
  options: { permitirPdf?: boolean; maxBytes?: number } = {}
): boolean {
  if (!dataUrl || typeof dataUrl !== "string") return false;
  const maxBytes = options.maxBytes ?? 4 * 1024 * 1024;
  const match = dataUrl.match(
    /^data:(image\/(?:jpeg|jpg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/i
  );
  if (!match) return false;

  const mime = match[1].toLowerCase();
  if (mime === "application/pdf" && !options.permitirPdf) {
    return false;
  }

  const b64Clean = match[2].replace(/\s+/g, "");
  if (!b64Clean) return false;

  const padding = b64Clean.endsWith("==") ? 2 : b64Clean.endsWith("=") ? 1 : 0;
  const approxBytes = Math.floor((b64Clean.length * 3) / 4) - padding;
  if (approxBytes <= 0 || approxBytes > maxBytes) {
    return false;
  }

  try {
    // Decodificar los primeros 16 caracteres Base64 (hasta 12 bytes) para validar firma binaria
    const headRaw = atob(b64Clean.slice(0, 16));
    const bytes = new Uint8Array(headRaw.length);
    for (let i = 0; i < headRaw.length; i++) {
      bytes[i] = headRaw.charCodeAt(i);
    }

    if (mime === "image/jpeg" || mime === "image/jpg") {
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }
    if (mime === "image/png") {
      return (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    }
    if (mime === "image/webp") {
      return (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    }
    if (mime === "application/pdf") {
      return (
        bytes.length >= 5 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
      );
    }
    return false;
  } catch {
    return false;
  }
}

export function validarFotoPerfil(foto: unknown): boolean {
  if (foto === undefined || foto === null || foto === "") return true;
  if (typeof foto !== "string") return false;
  if (foto.startsWith("data:")) {
    return validarDataUrlArchivo(foto, { permitirPdf: false, maxBytes: 2 * 1024 * 1024 });
  }
  if (foto.length > 500) return false;
  try {
    const parsed = new URL(foto);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

