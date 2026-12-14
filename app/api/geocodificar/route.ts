import { NextRequest, NextResponse } from "next/server";
import { parsearLinkGoogleMaps } from "../../../lib/geo-utils";

export interface SugerenciaGeocodificada {
  id: string;
  direccionCompleta: string;
  calle: string;
  altura: string;
  barrio?: string;
  localidad: string;
  provincia: string;
  lat: number;
  lng: number;
  fuente: "nominatim" | "coordenadas" | "google";
}

// Cache en memoria acotado para acelerar consultas repetidas y evitar saturar APIs gratuitas
const cacheSugerencias = new Map<string, { timestamp: number; data: SugerenciaGeocodificada[] }>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos
const CACHE_MAX_ENTRIES = 500;

function guardarEnCacheSugerencias(key: string, data: SugerenciaGeocodificada[]) {
  if (cacheSugerencias.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = cacheSugerencias.keys().next().value;
    if (oldestKey !== undefined) {
      cacheSugerencias.delete(oldestKey);
    }
  }
  cacheSugerencias.set(key, { timestamp: Date.now(), data });
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const reverse = searchParams.get("reverse") === "1" || searchParams.get("reverse") === "true";
    const latParam = searchParams.get("lat");
    const lngParam = searchParams.get("lng");

    // =========================================================================
    // CASO 1: GEOCODIFICACIÓN INVERSA (De coordenadas Lat/Lng a Dirección)
    // =========================================================================
    if (reverse && latParam && lngParam) {
      const lat = parseFloat(latParam);
      const lng = parseFloat(lngParam);
      if (isNaN(lat) || isNaN(lng)) {
        return NextResponse.json({ error: "Coordenadas inválidas" }, { status: 400 });
      }

      const cacheKey = `rev_${lat.toFixed(5)}_${lng.toFixed(5)}`;
      const cached = cacheSugerencias.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
        return NextResponse.json({ sugerencias: cached.data });
      }

      try {
        const urlRev = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
        const resRev = await fetch(urlRev, {
          headers: {
            "User-Agent": "CEZ-Servicios-Sociales/1.0 (info@cooperativadezarate.com.ar)",
            "Accept-Language": "es",
          },
        });

        if (resRev.ok) {
          const dataRev = await resRev.json();
          const addr = dataRev.address || {};
          const calle = addr.road || addr.pedestrian || addr.suburb || "Zárate";
          const altura = addr.house_number || "";
          const barrio = addr.neighbourhood || addr.suburb || "";
          const localidad = addr.city || addr.town || addr.village || "Zárate";
          const provincia = addr.state || "Buenos Aires";

          const dirTexto = `${calle}${altura ? ` ${altura}` : ""}${barrio ? ` (${barrio})` : ""}, ${localidad}`;
          const resultado: SugerenciaGeocodificada[] = [
            {
              id: `osm_${dataRev.place_id || Date.now()}`,
              direccionCompleta: dirTexto,
              calle,
              altura,
              barrio: barrio || undefined,
              localidad,
              provincia,
              lat,
              lng,
              fuente: "nominatim",
            },
          ];

          guardarEnCacheSugerencias(cacheKey, resultado);
          return NextResponse.json({ sugerencias: resultado });
        }
      } catch (err) {
        console.warn("[geocodificar reverse] Error en Nominatim:", err);
      }

      // Fallback si falla reverse
      return NextResponse.json({
        sugerencias: [
          {
            id: `rev_fallback_${Date.now()}`,
            direccionCompleta: `Ubicación en Zárate (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            calle: "Zárate",
            altura: "",
            localidad: "Zárate",
            provincia: "Buenos Aires",
            lat,
            lng,
            fuente: "coordenadas",
          },
        ],
      });
    }

    // =========================================================================
    // CASO 2: AUTOCOMPLETADO Y BÚSQUEDA DIRECTA POR TEXTO
    // =========================================================================
    if (!q || q.length < 2) {
      return NextResponse.json({ sugerencias: [] });
    }

    // 2.A: Si el usuario pegó un link de Google Maps o coordenadas directas
    const parsedCoords = parsearLinkGoogleMaps(q);
    if (parsedCoords.lat != null && parsedCoords.lng != null) {
      return NextResponse.json({
        sugerencias: [
          {
            id: `coord_${Date.now()}`,
            direccionCompleta: parsedCoords.nombreSugerido || `Punto GPS (${parsedCoords.lat}, ${parsedCoords.lng})`,
            calle: parsedCoords.nombreSugerido || "Punto GPS",
            altura: "",
            localidad: "Zárate",
            provincia: "Buenos Aires",
            lat: parsedCoords.lat,
            lng: parsedCoords.lng,
            fuente: "coordenadas",
          },
        ],
      });
    }

    // 2.B: Revisar Caché en Memoria
    const cacheKey = `search_${q.toLowerCase().trim()}`;
    const cached = cacheSugerencias.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({ sugerencias: cached.data });
    }

    // 2.C: Limpieza de texto (quitar términos de depto/piso para geocodificar la calle y altura real)
    const qLimpia = q
      .replace(/depto\.?\s*\w+/gi, "")
      .replace(/dpto\.?\s*\w+/gi, "")
      .replace(/piso\s*\d+/gi, "")
      .replace(/casa\s*\d+/gi, "")
      .replace(/timbre\s*\w+/gi, "")
      .trim();

    // Priorizar contexto Zárate, Buenos Aires
    const tieneZarate = /z[aá]rate/i.test(qLimpia);
    const queryOSM = tieneZarate ? qLimpia : `${qLimpia}, Zárate, Buenos Aires, Argentina`;

    // 2.D: Consultar Nominatim (OpenStreetMap gratuito)
    // viewbox de Zárate y alrededores para priorizar resultados locales:
    // West: -59.12, North: -34.05, East: -58.95, South: -34.16
    const urlOSM = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
      queryOSM
    )}&viewbox=-59.12,-34.05,-58.95,-34.16&bounded=0&limit=6&addressdetails=1`;

    const resOSM = await fetch(urlOSM, {
      headers: {
        "User-Agent": "CEZ-Servicios-Sociales/1.0 (info@cooperativadezarate.com.ar)",
        "Accept-Language": "es",
      },
    });

    if (!resOSM.ok) {
      return NextResponse.json({ sugerencias: [] });
    }

    const items = await resOSM.json();
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ sugerencias: [] });
    }

    const sugerencias: SugerenciaGeocodificada[] = items.map((item: any) => {
      const addr = item.address || {};
      const calle = addr.road || addr.pedestrian || addr.suburb || item.name || q;
      const altura = addr.house_number || "";
      const barrio = addr.neighbourhood || addr.suburb || "";
      const localidad = addr.city || addr.town || addr.village || addr.municipality || "Zárate";
      const provincia = addr.state || "Buenos Aires";

      // Formatear dirección limpia institucional
      const textoPrincipal = `${calle}${altura ? ` ${altura}` : ""}`;
      const textoSecundario = `${barrio ? `${barrio}, ` : ""}${localidad}, ${provincia}`;
      const direccionCompleta = `${textoPrincipal}, ${textoSecundario}`;

      return {
        id: `osm_${item.place_id || Math.random()}`,
        direccionCompleta,
        calle,
        altura,
        barrio: barrio || undefined,
        localidad,
        provincia,
        lat: parseFloat(item.lat),
        lng: parseFloat(item.lon),
        fuente: "nominatim",
      };
    });

    // Guardar en caché
    guardarEnCacheSugerencias(cacheKey, sugerencias);

    return NextResponse.json({ sugerencias });
  } catch (err: any) {
    console.error("[api/geocodificar] Error:", err);
    return NextResponse.json({ error: "Error interno al geocodificar", sugerencias: [] }, { status: 500 });
  }
}
