import type { OrdenItem } from "./store";

export interface Coordenada {
  lat: number;
  lng: number;
}

// Coordenadas oficiales de partida: Cooperativa Eléctrica de Zárate (Bolívar 602, Zárate)
export const COOPERATIVA_ZARATE = {
  lat: -34.0972,
  lng: -59.0245,
  nombre: "Cooperativa Eléctrica de Zárate (Bolívar 602)",
  direccion: "Bolívar 602, Zárate",
};

// Cálculo de distancia geodésica en kilómetros (Fórmula de Haversine)
export function calcularDistanciaKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Radio de la Tierra en km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Algoritmo TSP (Traveling Salesperson Problem) con heurística de Vecino Más Cercano
// y optimización 2-Opt para calcular automáticamente la ruta más corta partiendo desde la Cooperativa
export function optimizarRutaMasCorta(
  ordenes: OrdenItem[],
  origen: Coordenada = COOPERATIVA_ZARATE
): OrdenItem[] {
  if (ordenes.length <= 1) return [...ordenes];

  const conCoord: OrdenItem[] = [];
  const sinCoord: OrdenItem[] = [];

  ordenes.forEach((o) => {
    if (o.latRetiro != null && o.lngRetiro != null && !isNaN(Number(o.latRetiro)) && !isNaN(Number(o.lngRetiro))) {
      conCoord.push(o);
    } else {
      sinCoord.push(o);
    }
  });

  if (conCoord.length <= 1) {
    return [...conCoord, ...sinCoord];
  }

  // 1. Construcción voraz de ruta (Nearest Neighbor) partiendo desde la Cooperativa Eléctrica de Zárate
  const ruta: OrdenItem[] = [];
  const pendientes = [...conCoord];
  let puntoActual: Coordenada = { lat: origen.lat, lng: origen.lng };

  while (pendientes.length > 0) {
    let mejorIdx = 0;
    let mejorDist = Infinity;

    for (let i = 0; i < pendientes.length; i++) {
      const p = pendientes[i];
      const dist = calcularDistanciaKm(
        puntoActual.lat,
        puntoActual.lng,
        Number(p.latRetiro),
        Number(p.lngRetiro)
      );
      if (dist < mejorDist) {
        mejorDist = dist;
        mejorIdx = i;
      }
    }

    const [elegido] = pendientes.splice(mejorIdx, 1);
    ruta.push(elegido);
    puntoActual = { lat: Number(elegido.latRetiro), lng: Number(elegido.lngRetiro) };
  }

  // 2. Paso de optimización 2-Opt para desenredar cruces de caminos
  let mejorado = true;
  let iteraciones = 0;
  while (mejorado && iteraciones < 60) {
    mejorado = false;
    iteraciones++;
    for (let i = 0; i < ruta.length - 1; i++) {
      for (let k = i + 1; k < ruta.length; k++) {
        const pPrev = i === 0 ? origen : { lat: Number(ruta[i - 1].latRetiro), lng: Number(ruta[i - 1].lngRetiro) };
        const pI = { lat: Number(ruta[i].latRetiro), lng: Number(ruta[i].lngRetiro) };
        const pK = { lat: Number(ruta[k].latRetiro), lng: Number(ruta[k].lngRetiro) };
        const pNext = k === ruta.length - 1 ? null : { lat: Number(ruta[k + 1].latRetiro), lng: Number(ruta[k + 1].lngRetiro) };

        const dActual =
          calcularDistanciaKm(pPrev.lat, pPrev.lng, pI.lat, pI.lng) +
          (pNext ? calcularDistanciaKm(pK.lat, pK.lng, pNext.lat, pNext.lng) : 0);

        const dNueva =
          calcularDistanciaKm(pPrev.lat, pPrev.lng, pK.lat, pK.lng) +
          (pNext ? calcularDistanciaKm(pI.lat, pI.lng, pNext.lat, pNext.lng) : 0);

        if (dNueva < dActual - 0.001) {
          const sub = ruta.slice(i, k + 1).reverse();
          ruta.splice(i, sub.length, ...sub);
          mejorado = true;
          break;
        }
      }
      if (mejorado) break;
    }
  }

  // Retornar las órdenes con coordenadas en orden óptimo, seguidas de aquellas pendientes de ubicar
  return [...ruta, ...sinCoord];
}

// Ordenamiento de pasajeros: respeta orden manual fijado por el admin si existe,
// de lo contrario ordena de forma automática desde el más cercano al más lejano de la Cooperativa
export function ordenarOrdenesPorDistancia(ordenes: OrdenItem[]): OrdenItem[] {
  return [...ordenes].sort((a, b) => {
    const ordenA = a.ordenParada != null ? a.ordenParada : null;
    const ordenB = b.ordenParada != null ? b.ordenParada : null;

    if (ordenA != null && ordenB != null) {
      return ordenA - ordenB;
    }
    if (ordenA != null) return -1;
    if (ordenB != null) return 1;

    const distA =
      a.latRetiro != null && a.lngRetiro != null
        ? calcularDistanciaKm(
            COOPERATIVA_ZARATE.lat,
            COOPERATIVA_ZARATE.lng,
            a.latRetiro,
            a.lngRetiro
          )
        : 999999;
    const distB =
      b.latRetiro != null && b.lngRetiro != null
        ? calcularDistanciaKm(
            COOPERATIVA_ZARATE.lat,
            COOPERATIVA_ZARATE.lng,
            b.latRetiro,
            b.lngRetiro
          )
        : 999999;

    if (distA !== distB) {
      return distA - distB;
    }
    return a.id - b.id;
  });
}

// Función compartida para formatear el punto de partida limpio (ej: "Zárate (Retiro a domicilio)")
export function formatearPuntoPartida(partida: string = ""): string {
  if (!partida) return "Zárate (Retiro a domicilio)";
  const p = partida.trim();
  const lower = p.toLowerCase();
  if (
    lower.includes("general") ||
    lower.includes("gral") ||
    (lower.includes("zarate") &&
      (lower.includes("domicilio") || lower.includes("convenir") || lower.includes("puerta"))) ||
    lower === "zarate" ||
    lower === "zárate"
  ) {
    return "Zárate (Retiro a domicilio)";
  }
  return p;
}

// Función compartida para detectar si un viaje es con retiro a domicilio / puerta a puerta
export function esSalidaADomicilio(partida: string = ""): boolean {
  const p = (partida || "").toLowerCase().trim();
  if (!p) return false;
  if (
    p.includes("domicilio") ||
    p.includes("convenir") ||
    p.includes("general") ||
    p.includes("gral") ||
    p.includes("puerta a puerta") ||
    p.includes("puerta")
  ) {
    return true;
  }
  const puntosFijos = [
    "plaza mitre",
    "cooperativa eléctrica",
    "cooperativa electrica",
    "terminal de ómnibus",
    "terminal de omnibus",
    "terminal zarate",
    "terminal zárate",
    "estación zárate",
    "estacion zarate",
  ];
  const esFijo = puntosFijos.some((pf) => p.includes(pf));
  if (!esFijo && (/\d+/.test(p) || p.includes(","))) {
    return true;
  }
  return false;
}

export interface InfoGoogleMapsUrl {
  lat: number | null;
  lng: number | null;
  nombreSugerido?: string;
  direccionSugerida?: string;
  urlOriginal: string;
}

// Analiza y extrae coordenadas y nombres desde cualquier formato de link o texto de Google Maps
export function parsearLinkGoogleMaps(url: string): InfoGoogleMapsUrl {
  if (!url) return { lat: null, lng: null, urlOriginal: url };
  const raw = url.trim();

  let lat: number | null = null;
  let lng: number | null = null;
  let nombreSugerido: string | undefined = undefined;

  // CASO 0: El usuario pegó directamente coordenadas numéricas (ej: "-34.1035936, -59.0194883")
  const matchRawCoords = raw.match(/^(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)$/);
  if (matchRawCoords) {
    const latNum = parseFloat(matchRawCoords[1]);
    const lngNum = parseFloat(matchRawCoords[2]);
    if (!isNaN(latNum) && !isNaN(lngNum) && Math.abs(latNum) <= 90 && Math.abs(lngNum) <= 180) {
      return {
        lat: latNum,
        lng: lngNum,
        nombreSugerido: undefined,
        urlOriginal: raw,
      };
    }
  }

  // CASO 1: Extraer nombre desde la ruta /place/Nombre+Del+Lugar/
  const matchPlace = raw.match(/\/place\/([^/@?]+)/i);
  if (matchPlace && matchPlace[1]) {
    try {
      nombreSugerido = decodeURIComponent(matchPlace[1].replace(/\+/g, " ")).trim();
    } catch {
      nombreSugerido = matchPlace[1].replace(/\+/g, " ").trim();
    }
  }

  // CASO 2 (MÁXIMA PRIORIDAD): Coordenadas exactas del PIN del lugar en datos internos (!3dLAT!4dLNG)
  // En Google Maps web, @lat,lng representa el centro de la cámara del navegador (que está desplazada hacia
  // la izquierda para compensar la barra lateral), mientras que !3d y !4d contienen la ubicación EXACTA
  // del marcador / edificio del hospital o punto de destino.
  const match3d = raw.match(/!3d(-?\d+\.\d+)/);
  const match4d = raw.match(/!4d(-?\d+\.\d+)/);
  if (match3d && match4d) {
    lat = parseFloat(match3d[1]);
    lng = parseFloat(match4d[1]);
  }

  // CASO 3: Coordenadas explícitas de chincheta o búsqueda: ?q=-34.6308,-58.3921 o &ll=... o &daddr=...
  if (lat == null || lng == null) {
    const matchQueryCoord = raw.match(
      /[?&](?:q|query|ll|daddr|saddr|destination)=(?:loc:)?(-?\d+\.\d+)[,\s]+(-?\d+\.\d+)/i
    );
    if (matchQueryCoord) {
      lat = parseFloat(matchQueryCoord[1]);
      lng = parseFloat(matchQueryCoord[2]);
    }
  }

  // CASO 4: Centro de cámara de Google Maps (@lat,lng,zoom) solo como respaldo si no hay pin exacto
  if (lat == null || lng == null) {
    const matchAt = raw.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (matchAt) {
      lat = parseFloat(matchAt[1]);
      lng = parseFloat(matchAt[2]);
    }
  }

  // CASO 5: Si no hay nombre pero hay query de texto en ?q=Nombre...
  if (!nombreSugerido) {
    const matchQueryText = raw.match(/[?&](?:q|query)=([^&#]+)/i);
    if (matchQueryText && matchQueryText[1]) {
      const valor = matchQueryText[1].replace(/\+/g, " ");
      if (!/^-?\d+\.\d+/.test(valor)) {
        try {
          nombreSugerido = decodeURIComponent(valor).trim();
        } catch {
          nombreSugerido = valor.trim();
        }
      }
    }
  }

  return {
    lat,
    lng,
    nombreSugerido,
    urlOriginal: raw,
  };
}
