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

function crearMapaVacio(): Record<string, AreaMedicaInfo> {
  const mapa: Record<string, AreaMedicaInfo> = {};
  for (const tipo of TIPOS_MEDICO) {
    mapa[tipo] = {
      tipo,
      direccion: "",
      mapsUrl: "",
      fotos: [],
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
      base[tipo] = {
        tipo,
        direccion: String(item.direccion || "").trim(),
        mapsUrl: String(item.mapsUrl || "").trim(),
        fotos: Array.isArray(item.fotos)
          ? item.fotos
              .map((f: unknown) => String(f || "").trim())
              .filter(Boolean)
              .slice(0, MAX_FOTOS_POR_AREA)
          : [],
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
