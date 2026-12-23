import fs from "fs";
import path from "path";
import { leerKvStorePG, escribirKvStorePG, hasDatabaseUrl } from "./pg-aux";
import { TIPOS_MEDICO, esTipoMedicoValido, type TipoMedico } from "./medicos-service";

export interface AreaMedicaInfo {
  tipo: TipoMedico;
  direccion: string;
  mapsUrl: string;
  fotos: string[];
  updatedAt?: string;
}

const KV_KEY = "areas_medicas_config_v1";
const DATA_FILE = path.join(process.cwd(), "data-areas-medicas.json");
const MAX_FOTOS_POR_AREA = 6;

const globalForAreas = globalThis as unknown as {
  __cezAreasMedicasMem?: Record<string, AreaMedicaInfo>;
};

const AREAS_MEDICAS_DEFAULT: Record<TipoMedico, Omit<AreaMedicaInfo, "tipo">> = {
  Enfermeria: {
    direccion: "Alem 465, Zárate — Consultorios Cenfer",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Alem+465+Zarate+Buenos+Aires",
    fotos: ["/sedes/enfermeria.svg", "/sedes/recepcion-cez.svg"],
  },
  Oftalmologia: {
    direccion: "Brown 667, Zárate — Consultorios Socorro SRL",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Brown+667+Zarate+Buenos+Aires",
    fotos: ["/sedes/oftalmologia.svg", "/sedes/recepcion-cez.svg"],
  },
  Nutricion: {
    direccion: "Brown 667, Zárate — Consultorios Socorro SRL",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Brown+667+Zarate+Buenos+Aires",
    fotos: ["/sedes/nutricion.svg", "/sedes/recepcion-cez.svg"],
  },
  "Kinesiología": {
    direccion: "Justa Lima 742, Zárate — Centro de Rehabilitación CEZ",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Justa+Lima+742+Zarate+Buenos+Aires",
    fotos: ["/sedes/kinesiologia.svg", "/sedes/recepcion-cez.svg"],
  },
  Psicologia: {
    direccion: "Belgrano 825, Zárate — Consultorios Servicios Sociales",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Belgrano+825+Zarate+Buenos+Aires",
    fotos: ["/sedes/psicologia.svg", "/sedes/recepcion-cez.svg"],
  },
  "Fonoaudiología": {
    direccion: "Rivadavia 530, Zárate — Consultorios Servicios Sociales",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Rivadavia+530+Zarate+Buenos+Aires",
    fotos: ["/sedes/fonoaudiologia.svg", "/sedes/recepcion-cez.svg"],
  },
  "Odontología": {
    direccion: "Bolívar 618, Zárate — Guardia Odontológica CEZ",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Bolivar+618+Zarate+Buenos+Aires",
    fotos: ["/sedes/odontologia.svg", "/sedes/recepcion-cez.svg"],
  },
};

function crearMapaVacio(): Record<string, AreaMedicaInfo> {
  const mapa: Record<string, AreaMedicaInfo> = {};
  for (const tipo of TIPOS_MEDICO) {
    const def = AREAS_MEDICAS_DEFAULT[tipo];
    mapa[tipo] = {
      tipo,
      direccion: def?.direccion || "",
      mapsUrl: def?.mapsUrl || "",
      fotos: def ? [...def.fotos] : [],
    };
  }
  return mapa;
}

function normalizarMapa(raw: any): Record<string, AreaMedicaInfo> {
  const base = crearMapaVacio();
  if (!raw || typeof raw !== "object") return base;

  for (const tipo of TIPOS_MEDICO) {
    const item = raw[tipo];
    if (item && typeof item === "object") {
      const direccionGuardada = String(item.direccion || "").trim();
      const mapsGuardado = String(item.mapsUrl || "").trim();
      const fotosGuardadas = Array.isArray(item.fotos)
        ? item.fotos
            .map((f: unknown) => String(f || "").trim())
            .filter(Boolean)
            .slice(0, MAX_FOTOS_POR_AREA)
        : [];
      const fueEditado = Boolean(item.updatedAt);

      base[tipo] = {
        tipo,
        direccion: fueEditado ? direccionGuardada : direccionGuardada || base[tipo].direccion,
        mapsUrl: fueEditado ? mapsGuardado : mapsGuardado || base[tipo].mapsUrl,
        fotos: fueEditado ? fotosGuardadas : fotosGuardadas.length > 0 ? fotosGuardadas : base[tipo].fotos,
        updatedAt: item.updatedAt ? String(item.updatedAt) : undefined,
      };
    }
  }
  return base;
}

function leerFallbackDisco(): Record<string, AreaMedicaInfo> {
  if (globalForAreas.__cezAreasMedicasMem) {
    return globalForAreas.__cezAreasMedicasMem;
  }
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      globalForAreas.__cezAreasMedicasMem = normalizarMapa(parsed);
      return globalForAreas.__cezAreasMedicasMem;
    }
  } catch {
    // Fallback silencioso
  }
  globalForAreas.__cezAreasMedicasMem = crearMapaVacio();
  return globalForAreas.__cezAreasMedicasMem;
}

function guardarFallbackDisco(mapa: Record<string, AreaMedicaInfo>) {
  globalForAreas.__cezAreasMedicasMem = mapa;
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(mapa, null, 2), "utf8");
  } catch {
    // En entornos de solo lectura queda en memoria
  }
}

export async function listarAreasMedicas(): Promise<AreaMedicaInfo[]> {
  let mapa: Record<string, AreaMedicaInfo> | null = null;

  if (hasDatabaseUrl()) {
    try {
      const raw = await leerKvStorePG(KV_KEY);
      if (raw) {
        mapa = normalizarMapa(JSON.parse(raw));
        globalForAreas.__cezAreasMedicasMem = mapa;
      }
    } catch (err) {
      console.error("[areas-medicas-service] Error leyendo AppKvStore:", err);
    }
  }

  const finalMap = mapa || leerFallbackDisco();
  return TIPOS_MEDICO.map((t) => finalMap[t] || { tipo: t, direccion: "", mapsUrl: "", fotos: [] });
}

export async function obtenerAreaMedica(tipo: TipoMedico): Promise<AreaMedicaInfo> {
  const todas = await listarAreasMedicas();
  return todas.find((a) => a.tipo === tipo) || { tipo, direccion: "", mapsUrl: "", fotos: [] };
}

export async function guardarAreaMedica(params: {
  tipo: string;
  direccion: string;
  mapsUrl?: string;
  fotos: string[];
}): Promise<{ ok: boolean; area?: AreaMedicaInfo; areas?: AreaMedicaInfo[]; error?: string }> {
  if (!esTipoMedicoValido(params.tipo)) {
    return { ok: false, error: `Especialidad inválida: ${params.tipo}` };
  }

  const listaActual = await listarAreasMedicas();
  const mapa = crearMapaVacio();
  for (const a of listaActual) {
    mapa[a.tipo] = a;
  }

  const fotosLimpias = (Array.isArray(params.fotos) ? params.fotos : [])
    .map((f) => String(f || "").trim())
    .filter((f) => f.startsWith("data:image/") || f.startsWith("/") || f.startsWith("http"))
    .slice(0, MAX_FOTOS_POR_AREA);

  const rawMaps = String(params.mapsUrl || "").trim();
  const mapsUrlLimpio =
    rawMaps && /^https?:\/\//i.test(rawMaps) ? rawMaps : rawMaps ? `https://${rawMaps}` : "";

  const areaActualizada: AreaMedicaInfo = {
    tipo: params.tipo,
    direccion: String(params.direccion || "").trim(),
    mapsUrl: mapsUrlLimpio,
    fotos: fotosLimpias,
    updatedAt: new Date().toISOString(),
  };

  mapa[params.tipo] = areaActualizada;

  if (hasDatabaseUrl()) {
    const okPg = await escribirKvStorePG(KV_KEY, JSON.stringify(mapa));
    if (!okPg) {
      guardarFallbackDisco(mapa);
    } else {
      globalForAreas.__cezAreasMedicasMem = mapa;
    }
  } else {
    guardarFallbackDisco(mapa);
  }

  return {
    ok: true,
    area: areaActualizada,
    areas: TIPOS_MEDICO.map((t) => mapa[t]),
  };
}
