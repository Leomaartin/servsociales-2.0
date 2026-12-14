import { NextRequest, NextResponse } from "next/server";
import { sanitizeText } from "../../../../lib/security";
import { verificarAccesoEnBD } from "../../../../lib/auth-guard";
import {
  obtenerDireccionesRapidasAsyncDB,
  crearDireccionRapidaAsyncDB,
  eliminarDireccionRapidaAsyncDB,
  restaurarDireccionesRapidasDefaultAsyncDB,
} from "../../../../lib/db-service";
import { parsearLinkGoogleMaps } from "../../../../lib/geo-utils";

export const dynamic = "force-dynamic";

async function verificarAdmin(req: NextRequest) {
  return verificarAccesoEnBD(req, "admin");
}

function esHostGoogleMapsPermitido(hostname: string, pathname = "/"): boolean {
  const host = hostname.toLowerCase();
  if (host === "maps.app.goo.gl") return true;
  if (host === "goo.gl") return pathname.startsWith("/maps");
  if (
    host === "maps.google.com" ||
    host === "www.google.com" ||
    host === "google.com" ||
    host === "consent.google.com"
  ) {
    return true;
  }
  return false;
}

// Resolver redirecciones de links cortos de Google Maps con protección anti-SSRF
async function expandirUrlGoogleMaps(urlCorta: string): Promise<string> {
  if (!urlCorta) return urlCorta;
  const u = urlCorta.trim();

  let parsedInicial: URL;
  try {
    parsedInicial = new URL(u);
  } catch {
    return u;
  }

  if (parsedInicial.protocol !== "https:") {
    return u;
  }

  const hostInicial = parsedInicial.hostname.toLowerCase();
  const esLinkCorto =
    hostInicial === "maps.app.goo.gl" ||
    (hostInicial === "goo.gl" && parsedInicial.pathname.startsWith("/maps"));

  if (!esLinkCorto) {
    return u;
  }

  const browserHeaders = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-419,es;q=0.9,en;q=0.8",
  };

  let actualUrl = parsedInicial.toString();

  // Seguir como máximo 3 saltos validando en cada uno el protocolo HTTPS y el hostname permitido
  for (let salto = 0; salto < 3; salto++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(actualUrl, {
        method: "GET",
        redirect: "manual",
        headers: browserHeaders,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const locationHeader = res.headers.get("location");
      if (locationHeader) {
        const nextUrl = new URL(locationHeader, actualUrl);
        if (nextUrl.protocol !== "https:" || !esHostGoogleMapsPermitido(nextUrl.hostname, nextUrl.pathname)) {
          break;
        }
        actualUrl = nextUrl.toString();
        if (actualUrl.includes("@") || actualUrl.includes("/place/") || actualUrl.includes("!3d")) {
          return actualUrl;
        }
        continue;
      }

      if (res.ok) {
        const html = await res.text();
        const matchMeta = html.match(/content=["']\d+;\s*url=([^"']+)["']/i);
        if (matchMeta && matchMeta[1]) {
          return matchMeta[1];
        }
        const matchHref = html.match(/href=["'](https:\/\/(?:www\.)?google\.com\/maps\/[^"']+)["']/i);
        if (matchHref && matchHref[1]) {
          return matchHref[1];
        }
      }
      break;
    } catch (err) {
      console.warn("Fallo en expansión segura de URL de Google Maps:", err);
      break;
    }
  }

  return actualUrl;
}

export async function GET(req: NextRequest) {
  const auth = await verificarAdmin(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const direccionesRapidas = await obtenerDireccionesRapidasAsyncDB();
  return NextResponse.json(
    { ok: true, direccionesRapidas },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(req: NextRequest) {
  const auth = await verificarAdmin(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // 1. ANALIZAR Y EXTRAER DATOS DESDE EL LINK DE GOOGLE MAPS
    if (action === "parse_link") {
      const rawUrl = String(body.url || "").trim();
      if (!rawUrl) {
        return NextResponse.json({ error: "Debe ingresar o pegar un link de Google Maps." }, { status: 400 });
      }

      // Si es un link acortado, expandirlo siguiendo la redirección
      const urlFinal = await expandirUrlGoogleMaps(rawUrl);
      const parsed = parsearLinkGoogleMaps(urlFinal);

      return NextResponse.json({
        ok: true,
        lat: parsed.lat,
        lng: parsed.lng,
        nombreSugerido: parsed.nombreSugerido,
        direccionSugerida: parsed.direccionSugerida,
        urlFinal,
        urlOriginal: rawUrl,
      });
    }

    // 2. GUARDAR NUEVA DIRECCIÓN RÁPIDA
    if (action === "crear") {
      const nombre = sanitizeText(String(body.nombre || "").trim(), 150);
      const mapsUrl = String(body.mapsUrl || "").trim();
      const direccion = body.direccion ? sanitizeText(String(body.direccion).trim(), 200) : undefined;
      const categoria = body.categoria ? sanitizeText(String(body.categoria).trim(), 80) : undefined;
      const lat = Number(body.lat);
      const lng = Number(body.lng);

      if (!nombre) {
        return NextResponse.json({ error: "El nombre de la dirección rápida es obligatorio." }, { status: 400 });
      }
      if (!mapsUrl) {
        return NextResponse.json({ error: "El link de Google Maps es obligatorio." }, { status: 400 });
      }
      if (isNaN(lat) || isNaN(lng)) {
        return NextResponse.json(
          { error: "Las coordenadas (latitud y longitud) son obligatorias o no pudieron extraerse del link." },
          { status: 400 }
        );
      }

      const nueva = await crearDireccionRapidaAsyncDB({
        nombre,
        direccion,
        mapsUrl,
        lat,
        lng,
        categoria,
      });

      const direccionesRapidas = await obtenerDireccionesRapidasAsyncDB();
      return NextResponse.json({
        ok: true,
        mensaje: `Dirección rápida "${nueva.nombre}" guardada con éxito.`,
        item: nueva,
        direccionesRapidas,
      });
    }

    // 3. ELIMINAR DIRECCIÓN RÁPIDA
    if (action === "eliminar") {
      const id = Number(body.id);
      if (!id) {
        return NextResponse.json({ error: "ID de dirección no especificado." }, { status: 400 });
      }

      const borrado = await eliminarDireccionRapidaAsyncDB(id);
      if (!borrado) {
        return NextResponse.json({ error: "No se encontró la dirección rápida a eliminar." }, { status: 404 });
      }

      const direccionesRapidas = await obtenerDireccionesRapidasAsyncDB();
      return NextResponse.json({
        ok: true,
        mensaje: "Dirección rápida eliminada correctamente.",
        direccionesRapidas,
      });
    }

    // 4. RESTAURAR DESTINOS SUGERIDOS PREDETERMINADOS (ACCIÓN EXPLÍCITA)
    if (action === "restaurar_sugeridas") {
      const direccionesRapidas = await restaurarDireccionesRapidasDefaultAsyncDB();
      return NextResponse.json({
        ok: true,
        mensaje: "Se restablecieron los destinos médicos frecuentes sugeridos.",
        direccionesRapidas,
      });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error al procesar la solicitud de direcciones rápidas." },
      { status: 500 }
    );
  }
}
