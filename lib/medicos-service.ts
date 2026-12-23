import fs from "fs";
import path from "path";
import { Pool } from "pg";
import { hasDatabaseUrl, ensurePostgresSchemaReady, resetPostgresSchemaCache } from "./pg-aux";

export const TIPOS_MEDICO = [
  "Enfermeria",
  "Oftalmologia",
  "Nutricion",
  "Kinesiología",
  "Psicologia",
  "Fonoaudiología",
  "Odontología",
] as const;

export type TipoMedico = (typeof TIPOS_MEDICO)[number];

export interface MedicoItem {
  id: number;
  usuarioId?: number | null;
  tipoMedico: TipoMedico;
  nombre: string;
  horario: string;
  foto?: string;
  descripcion?: string;
  cuposPorTurno?: number;
  createdAt?: string;
  updatedAt?: string;
}

export function obtenerCupoPorTurnoMedico(medico?: {
  tipoMedico?: string;
  cuposPorTurno?: number | null;
} | null): number {
  const n = Number(medico?.cuposPorTurno);
  if (!Number.isNaN(n) && n >= 1 && n <= 3) return Math.floor(n);
  if (medico?.tipoMedico === "Kinesiología") return 3;
  return 1;
}

export function esTurnoDentroDe24h(fechaIso: string, horaStr: string): boolean {
  const f = String(fechaIso || "").trim();
  const m = String(horaStr || "").trim().match(/(\d{1,2}):(\d{2})/);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !m) return true;
  const hh = m[1].padStart(2, "0");
  const mm = m[2].padStart(2, "0");
  const ts = Date.parse(`${f}T${hh}:${mm}:00-03:00`);
  if (Number.isNaN(ts)) return true;
  return ts - Date.now() < 24 * 60 * 60 * 1000;
}

export interface TurnoDisponibleItem {
  id: number;
  tipo: TipoMedico;
  idMedico: number;
  dias: string; // Formato "YYYY-MM-DD"
  horarios: string; // Horarios separados por coma, ej. "09:00, 09:30, 10:00"
  createdAt?: string;
}

export interface AgendaFijaMedicoItem {
  id?: number;
  idMedico: number;
  diasSemana: number[]; // 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb, 0=Dom
  horaInicio: string; // "09:00"
  horaFin: string; // "15:00"
  duracionMin: number; // 30
  activo: boolean;
}

export interface FeriadoMedicoItem {
  id: number;
  idMedico: number;
  fecha: string; // "YYYY-MM-DD"
  motivo: string;
}

export interface ReservaTurnoMedicoItem {
  id: number;
  tipo: TipoMedico;
  idMedico: number;
  fecha: string; // "YYYY-MM-DD"
  hora: string; // "09:00"
  usuarioId?: number | null;
  nombrePaciente: string;
  nroUsuarioPaciente?: string;
  dniPaciente: string;
  telefonoPaciente: string;
  ordenMedica?: string;
  motivoRechazo?: string;
  estado: string;
  esParaFamiliar?: boolean;
  parentescoFamiliar?: string;
  solicitanteNombre?: string;
  solicitanteDni?: string;
  solicitanteNroUsuario?: string;
  solicitanteEmail?: string;
  nombreMedico?: string;
  createdAt?: string;
}

interface MedicosFallbackData {
  medicos: MedicoItem[];
  turnosDisponibles: TurnoDisponibleItem[];
  agendasFijas: AgendaFijaMedicoItem[];
  feriados: FeriadoMedicoItem[];
  reservas: ReservaTurnoMedicoItem[];
}

const DATA_FILE = path.join(process.cwd(), "data-medicos.json");
const DIAS_HORIZONTE_AUTO = 21; // 3 semanas

const globalForMedicos = globalThis as unknown as {
  __cezMedicosPool?: Pool;
  __cezMedicosMem?: MedicosFallbackData;
};

function getPool(): Pool | null {
  if (!hasDatabaseUrl()) return null;
  if (!globalForMedicos.__cezMedicosPool) {
    const raw = process.env["DATABASE_URL"]
      ?.trim()
      .replace(/^["']|["']$/g, "")
      .trim();
    if (!raw) return null;
    globalForMedicos.__cezMedicosPool = new Pool({
      connectionString: raw,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }
  return globalForMedicos.__cezMedicosPool;
}

function leerFallbackDisco(): MedicosFallbackData {
  if (globalForMedicos.__cezMedicosMem) {
    return globalForMedicos.__cezMedicosMem;
  }
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      if (parsed && Array.isArray(parsed.medicos)) {
        globalForMedicos.__cezMedicosMem = {
          medicos: parsed.medicos || [],
          turnosDisponibles: parsed.turnosDisponibles || [],
          agendasFijas: parsed.agendasFijas || [],
          feriados: parsed.feriados || [],
          reservas: parsed.reservas || [],
        };
        return globalForMedicos.__cezMedicosMem;
      }
    }
  } catch {
    // Fallback silencioso
  }
  globalForMedicos.__cezMedicosMem = {
    medicos: [],
    turnosDisponibles: [],
    agendasFijas: [],
    feriados: [],
    reservas: [],
  };
  return globalForMedicos.__cezMedicosMem;
}

function guardarFallbackDisco(data: MedicosFallbackData) {
  globalForMedicos.__cezMedicosMem = data;
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {
    // En entornos serverless de solo lectura queda en memoria
  }
}

export function esTipoMedicoValido(valor: string): valor is TipoMedico {
  return (TIPOS_MEDICO as readonly string[]).includes(valor);
}

export function obtenerFechaHoyArgentina(): string {
  const now = new Date();
  const arg = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const y = arg.getUTCFullYear();
  const m = String(arg.getUTCMonth() + 1).padStart(2, "0");
  const d = String(arg.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizarHorariosLista(horariosRaw: string | string[]): string {
  const lista = Array.isArray(horariosRaw)
    ? horariosRaw
    : String(horariosRaw || "").split(/[,;\n]+/);

  const limpios = Array.from(
    new Set(
      lista
        .map((h) => h.trim())
        .filter((h) => /^\d{1,2}:\d{2}$/.test(h))
        .map((h) => {
          const [hh, mm] = h.split(":");
          return `${hh.padStart(2, "0")}:${mm.padStart(2, "0")}`;
        })
    )
  ).sort();

  return limpios.join(", ");
}

export function generarSlotsFranja(
  horaInicio: string,
  horaFin: string,
  duracionMin: number
): string[] {
  const [hIni, mIni] = String(horaInicio || "").split(":").map(Number);
  const [hFin, mFin] = String(horaFin || "").split(":").map(Number);
  const paso = Math.max(10, Math.min(180, Number(duracionMin) || 30));
  if ([hIni, mIni, hFin, mFin].some((n) => Number.isNaN(n))) return [];

  const ini = hIni * 60 + mIni;
  const fin = hFin * 60 + mFin;
  if (fin <= ini) return [];

  const slots: string[] = [];
  for (let cur = ini; cur < fin; cur += paso) {
    const hh = String(Math.floor(cur / 60)).padStart(2, "0");
    const mm = String(cur % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

function esErrorEsquemaPG(err: any): boolean {
  const code = String(err?.code || "");
  return code === "42703" || code === "42P01";
}

function esErrorConexionPG(err: any): boolean {
  const code = String(err?.code || "");
  const msg = String(err?.message || "").toLowerCase();
  return (
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "ENOTFOUND" ||
    code === "EHOSTUNREACH" ||
    code === "57P01" ||
    code === "08001" ||
    code === "08006" ||
    msg.includes("timeout") ||
    msg.includes("connect") ||
    msg.includes("connection terminated")
  );
}

async function ejecutarConAutoHealPG<T>(pool: Pool, fn: (p: Pool) => Promise<T>): Promise<T> {
  await ensurePostgresSchemaReady();
  try {
    return await fn(pool);
  } catch (err: any) {
    if (esErrorEsquemaPG(err)) {
      console.warn("[medicos-service] Esquema PG desactualizado, re-ejecutando migración...", err?.message);
      resetPostgresSchemaCache();
      await ensurePostgresSchemaReady();
      return await fn(pool);
    }
    throw err;
  }
}

export async function obtenerMedicoPorUsuarioId(usuarioId: number): Promise<MedicoItem | null> {
  const pool = getPool();
  if (pool) {
    try {
      const medicoPg = await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT "id", "usuarioId", "tipoMedico", "nombre", "horario", "foto", "descripcion", "cuposPorTurno", "createdAt", "updatedAt"
           FROM "Medico" WHERE "usuarioId" = $1 LIMIT 1`,
          [usuarioId]
        );
        return res.rows.length > 0 ? (res.rows[0] as MedicoItem) : null;
      });
      if (medicoPg) return medicoPg;

      // Si el perfil quedó guardado solo en el respaldo local (data-medicos.json) por un error previo de esquema,
      // lo migramos automáticamente a PostgreSQL para que pueda publicar turnos sin perder sus datos.
      const fb = leerFallbackDisco();
      const medicoLocal = fb.medicos.find((m) => m.usuarioId === usuarioId);
      if (medicoLocal) {
        try {
          const migrado = await guardarPerfilMedico({
            usuarioId,
            tipoMedico: medicoLocal.tipoMedico,
            nombre: medicoLocal.nombre,
            horario: medicoLocal.horario || "",
            foto: medicoLocal.foto || "",
            descripcion: medicoLocal.descripcion || "",
          });
          return migrado;
        } catch (migErr) {
          console.error("[medicos-service] No se pudo migrar perfil local a PG:", migErr);
        }
      }
      return null;
    } catch (err) {
      console.error("[medicos-service] Error leyendo Medico en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  return fb.medicos.find((m) => m.usuarioId === usuarioId) || null;
}

export async function obtenerMedicoPorId(idMedico: number): Promise<MedicoItem | null> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT "id", "usuarioId", "tipoMedico", "nombre", "horario", "foto", "descripcion", "cuposPorTurno", "createdAt", "updatedAt"
           FROM "Medico" WHERE "id" = $1 LIMIT 1`,
          [idMedico]
        );
        return res.rows.length > 0 ? (res.rows[0] as MedicoItem) : null;
      });
    } catch (err) {
      console.error("[medicos-service] Error leyendo Medico por id en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  return fb.medicos.find((m) => m.id === idMedico) || null;
}

export async function guardarPerfilMedico(params: {
  usuarioId: number;
  tipoMedico: TipoMedico;
  nombre: string;
  horario: string;
  foto?: string;
  descripcion?: string;
  cuposPorTurno?: number;
}): Promise<MedicoItem> {
  const nombreLimpio = params.nombre.trim();
  const horarioLimpio = params.horario.trim();
  const fotoLimpia = String(params.foto || "").trim();
  const descripcionLimpia = String(params.descripcion || "").trim();
  const cuposRaw = Number(params.cuposPorTurno);
  const cuposLimpio =
    !Number.isNaN(cuposRaw) && cuposRaw >= 1 && cuposRaw <= 3
      ? Math.floor(cuposRaw)
      : params.tipoMedico === "Kinesiología"
        ? 3
        : 1;
  const pool = getPool();

  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `INSERT INTO "Medico" ("usuarioId", "tipoMedico", "nombre", "horario", "foto", "descripcion", "cuposPorTurno", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
           ON CONFLICT ("usuarioId") DO UPDATE SET
             "tipoMedico" = EXCLUDED."tipoMedico",
             "nombre" = EXCLUDED."nombre",
             "horario" = EXCLUDED."horario",
             "foto" = EXCLUDED."foto",
             "descripcion" = EXCLUDED."descripcion",
             "cuposPorTurno" = EXCLUDED."cuposPorTurno",
             "updatedAt" = CURRENT_TIMESTAMP
           RETURNING "id", "usuarioId", "tipoMedico", "nombre", "horario", "foto", "descripcion", "cuposPorTurno", "createdAt", "updatedAt"`,
          [
            params.usuarioId,
            params.tipoMedico,
            nombreLimpio,
            horarioLimpio,
            fotoLimpia,
            descripcionLimpia,
            cuposLimpio,
          ]
        );
        const medico = res.rows[0] as MedicoItem;
        await p.query(
          `UPDATE "TurnoDisponible" SET "tipo" = $1 WHERE "idMedico" = $2`,
          [params.tipoMedico, medico.id]
        );
        return medico;
      });
    } catch (err) {
      console.error("[medicos-service] Error guardando Medico en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  const existente = fb.medicos.find((m) => m.usuarioId === params.usuarioId);
  if (existente) {
    existente.tipoMedico = params.tipoMedico;
    existente.nombre = nombreLimpio;
    existente.horario = horarioLimpio;
    existente.foto = fotoLimpia;
    existente.descripcion = descripcionLimpia;
    existente.cuposPorTurno = cuposLimpio;
    existente.updatedAt = new Date().toISOString();
    for (const t of fb.turnosDisponibles) {
      if (t.idMedico === existente.id) t.tipo = params.tipoMedico;
    }
    guardarFallbackDisco(fb);
    return existente;
  }

  const nextId = fb.medicos.reduce((max, m) => Math.max(max, m.id), 0) + 1;
  const nuevo: MedicoItem = {
    id: nextId,
    usuarioId: params.usuarioId,
    tipoMedico: params.tipoMedico,
    nombre: nombreLimpio,
    horario: horarioLimpio,
    foto: fotoLimpia,
    descripcion: descripcionLimpia,
    cuposPorTurno: cuposLimpio,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  fb.medicos.push(nuevo);
  guardarFallbackDisco(fb);
  return nuevo;
}

export async function obtenerAgendaFijaMedico(
  idMedico: number
): Promise<AgendaFijaMedicoItem | null> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePostgresSchemaReady();
      const res = await pool.query(
        `SELECT "id", "idMedico", "diasSemana", "horaInicio", "horaFin", "duracionMin", "activo"
         FROM "AgendaFijaMedico" WHERE "idMedico" = $1 LIMIT 1`,
        [idMedico]
      );
      if (res.rows.length > 0) {
        const r = res.rows[0];
        return {
          id: r.id,
          idMedico: r.idMedico,
          diasSemana: String(r.diasSemana || "")
            .split(",")
            .map((x) => Number(x.trim()))
            .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 6),
          horaInicio: r.horaInicio,
          horaFin: r.horaFin,
          duracionMin: Number(r.duracionMin) || 30,
          activo: Boolean(r.activo),
        };
      }
      return null;
    } catch (err) {
      console.error("[medicos-service] Error leyendo AgendaFijaMedico en PG:", err);
    }
  }

  const fb = leerFallbackDisco();
  return fb.agendasFijas.find((a) => a.idMedico === idMedico) || null;
}

export async function listarFeriadosMedico(idMedico: number): Promise<FeriadoMedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePostgresSchemaReady();
      const res = await pool.query(
        `SELECT "id", "idMedico", "fecha", "motivo"
         FROM "FeriadoMedico"
         WHERE "idMedico" = $1
         ORDER BY "fecha" ASC`,
        [idMedico]
      );
      return res.rows as FeriadoMedicoItem[];
    } catch (err) {
      console.error("[medicos-service] Error listando FeriadoMedico en PG:", err);
    }
  }

  const fb = leerFallbackDisco();
  return fb.feriados
    .filter((f) => f.idMedico === idMedico)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export async function marcarFeriadoMedico(params: {
  idMedico: number;
  fecha: string;
  motivo?: string;
}): Promise<FeriadoMedicoItem> {
  const fechaLimpia = params.fecha.trim();
  const motivoLimpio = (params.motivo || "Feriado").trim() || "Feriado";
  const pool = getPool();

  if (pool) {
    try {
      await ensurePostgresSchemaReady();
      const res = await pool.query(
        `INSERT INTO "FeriadoMedico" ("idMedico", "fecha", "motivo")
         VALUES ($1, $2, $3)
         ON CONFLICT ("idMedico", "fecha") DO UPDATE SET "motivo" = EXCLUDED."motivo"
         RETURNING "id", "idMedico", "fecha", "motivo"`,
        [params.idMedico, fechaLimpia, motivoLimpio]
      );
      // Quitar turnos disponibles de ese día feriado
      await pool.query(
        `DELETE FROM "TurnoDisponible" WHERE "idMedico" = $1 AND "dias" = $2`,
        [params.idMedico, fechaLimpia]
      );
      return res.rows[0] as FeriadoMedicoItem;
    } catch (err) {
      console.error("[medicos-service] Error marcando feriado en PG:", err);
    }
  }

  const fb = leerFallbackDisco();
  fb.turnosDisponibles = fb.turnosDisponibles.filter(
    (t) => !(t.idMedico === params.idMedico && t.dias === fechaLimpia)
  );
  const existing = fb.feriados.find(
    (f) => f.idMedico === params.idMedico && f.fecha === fechaLimpia
  );
  if (existing) {
    existing.motivo = motivoLimpio;
    guardarFallbackDisco(fb);
    return existing;
  }
  const nextId = fb.feriados.reduce((max, f) => Math.max(max, f.id), 0) + 1;
  const nuevo: FeriadoMedicoItem = {
    id: nextId,
    idMedico: params.idMedico,
    fecha: fechaLimpia,
    motivo: motivoLimpio,
  };
  fb.feriados.push(nuevo);
  guardarFallbackDisco(fb);
  return nuevo;
}

export async function quitarFeriadoMedico(params: {
  idMedico: number;
  fecha: string;
}): Promise<boolean> {
  const fechaLimpia = params.fecha.trim();
  const pool = getPool();

  if (pool) {
    try {
      await ensurePostgresSchemaReady();
      const res = await pool.query(
        `DELETE FROM "FeriadoMedico" WHERE "idMedico" = $1 AND "fecha" = $2`,
        [params.idMedico, fechaLimpia]
      );
      return (res.rowCount || 0) > 0;
    } catch (err) {
      console.error("[medicos-service] Error quitando feriado en PG:", err);
    }
  }

  const fb = leerFallbackDisco();
  const prev = fb.feriados.length;
  fb.feriados = fb.feriados.filter(
    (f) => !(f.idMedico === params.idMedico && f.fecha === fechaLimpia)
  );
  guardarFallbackDisco(fb);
  return fb.feriados.length < prev;
}

/**
 * Sincroniza los próximos 21 días (3 semanas) de `TurnoDisponible` a partir de la `AgendaFijaMedico`
 * del profesional, omitiendo automáticamente cualquier fecha marcada en `FeriadoMedico`.
 */
export async function sincronizarAgendaFija3Semanas(
  medico: MedicoItem,
  sobrescribirExistentes = false
): Promise<void> {
  const agenda = await obtenerAgendaFijaMedico(medico.id);
  if (!agenda || !agenda.activo || agenda.diasSemana.length === 0) return;

  const slots = generarSlotsFranja(agenda.horaInicio, agenda.horaFin, agenda.duracionMin);
  if (slots.length === 0) return;
  const horariosStr = slots.join(", ");

  const feriados = await listarFeriadosMedico(medico.id);
  const feriadosSet = new Set(feriados.map((f) => f.fecha));

  const existentes = await listarTurnosDeMedico(medico.id);
  const existentesMap = new Map(existentes.map((t) => [t.dias, t]));

  const hoyIso = obtenerFechaHoyArgentina();
  const [y0, m0, d0] = hoyIso.split("-").map(Number);

  for (let offset = 0; offset < DIAS_HORIZONTE_AUTO; offset++) {
    const dt = new Date(y0, m0 - 1, d0 + offset);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
      dt.getDate()
    ).padStart(2, "0")}`;
    const dow = dt.getDay(); // 0=Dom ... 6=Sáb

    if (feriadosSet.has(iso)) {
      const yaExistia = existentesMap.get(iso);
      if (yaExistia) {
        await eliminarTurnoDisponible({ id: yaExistia.id, idMedico: medico.id });
      }
      continue;
    }

    if (agenda.diasSemana.includes(dow)) {
      if (sobrescribirExistentes || !existentesMap.has(iso)) {
        await guardarTurnoDisponible({
          idMedico: medico.id,
          tipo: medico.tipoMedico,
          dias: iso,
          horarios: horariosStr,
        });
      }
    } else if (sobrescribirExistentes && existentesMap.has(iso)) {
      const yaExistia = existentesMap.get(iso)!;
      await eliminarTurnoDisponible({ id: yaExistia.id, idMedico: medico.id });
    }
  }
}

export async function guardarAgendaFijaMedico(params: {
  medico: MedicoItem;
  diasSemana: number[];
  horaInicio: string;
  horaFin: string;
  duracionMin: number;
  activo: boolean;
}): Promise<AgendaFijaMedicoItem> {
  const diasUnicos = Array.from(
    new Set(params.diasSemana.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
  ).sort((a, b) => a - b);
  const diasStr = diasUnicos.join(",");
  const duracion = Math.max(10, Math.min(180, Number(params.duracionMin) || 30));
  const pool = getPool();

  let saved: AgendaFijaMedicoItem = {
    idMedico: params.medico.id,
    diasSemana: diasUnicos,
    horaInicio: params.horaInicio.trim(),
    horaFin: params.horaFin.trim(),
    duracionMin: duracion,
    activo: Boolean(params.activo),
  };

  let guardadoEnPg = false;
  if (pool) {
    try {
      const idPg = await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `INSERT INTO "AgendaFijaMedico" ("idMedico", "diasSemana", "horaInicio", "horaFin", "duracionMin", "activo", "updatedAt")
           VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
           ON CONFLICT ("idMedico") DO UPDATE SET
             "diasSemana" = EXCLUDED."diasSemana",
             "horaInicio" = EXCLUDED."horaInicio",
             "horaFin" = EXCLUDED."horaFin",
             "duracionMin" = EXCLUDED."duracionMin",
             "activo" = EXCLUDED."activo",
             "updatedAt" = CURRENT_TIMESTAMP
           RETURNING "id"`,
          [params.medico.id, diasStr, saved.horaInicio, saved.horaFin, duracion, saved.activo]
        );
        return res.rows[0]?.id;
      });
      saved.id = idPg;
      guardadoEnPg = true;
    } catch (err) {
      console.error("[medicos-service] Error guardando AgendaFijaMedico en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  if (!guardadoEnPg) {
    const fb = leerFallbackDisco();
    const idx = fb.agendasFijas.findIndex((a) => a.idMedico === params.medico.id);
    if (idx >= 0) {
      fb.agendasFijas[idx] = saved;
    } else {
      fb.agendasFijas.push(saved);
    }
    guardarFallbackDisco(fb);
  }

  if (saved.activo) {
    await sincronizarAgendaFija3Semanas(params.medico, true);
  }

  return saved;
}

export async function listarTurnosDeMedico(idMedico: number): Promise<TurnoDisponibleItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePostgresSchemaReady();
      const res = await pool.query(
        `SELECT "id", "tipo", "idMedico", "dias", "horarios", "createdAt"
         FROM "TurnoDisponible"
         WHERE "idMedico" = $1
         ORDER BY "dias" ASC, "id" ASC`,
        [idMedico]
      );
      return res.rows as TurnoDisponibleItem[];
    } catch (err) {
      console.error("[medicos-service] Error listando TurnoDisponible en PG:", err);
    }
  }

  const fb = leerFallbackDisco();
  return fb.turnosDisponibles
    .filter((t) => t.idMedico === idMedico)
    .sort((a, b) => a.dias.localeCompare(b.dias));
}

export async function guardarTurnoDisponible(params: {
  idMedico: number;
  tipo: TipoMedico;
  dias: string;
  horarios: string | string[];
}): Promise<TurnoDisponibleItem> {
  const diaLimpio = params.dias.trim();
  const horariosNorm = normalizarHorariosLista(params.horarios);
  const pool = getPool();

  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const existing = await p.query(
          `SELECT "id" FROM "TurnoDisponible" WHERE "idMedico" = $1 AND "dias" = $2 LIMIT 1`,
          [params.idMedico, diaLimpio]
        );
        if (existing.rows.length > 0) {
          const upd = await p.query(
            `UPDATE "TurnoDisponible"
             SET "tipo" = $1, "horarios" = $2
             WHERE "id" = $3
             RETURNING "id", "tipo", "idMedico", "dias", "horarios", "createdAt"`,
            [params.tipo, horariosNorm, existing.rows[0].id]
          );
          return upd.rows[0] as TurnoDisponibleItem;
        }

        const ins = await p.query(
          `INSERT INTO "TurnoDisponible" ("tipo", "idMedico", "dias", "horarios")
           VALUES ($1, $2, $3, $4)
           RETURNING "id", "tipo", "idMedico", "dias", "horarios", "createdAt"`,
          [params.tipo, params.idMedico, diaLimpio, horariosNorm]
        );
        return ins.rows[0] as TurnoDisponibleItem;
      });
    } catch (err) {
      console.error("[medicos-service] Error guardando TurnoDisponible en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  const existing = fb.turnosDisponibles.find(
    (t) => t.idMedico === params.idMedico && t.dias === diaLimpio
  );
  if (existing) {
    existing.tipo = params.tipo;
    existing.horarios = horariosNorm;
    guardarFallbackDisco(fb);
    return existing;
  }

  const nextId = fb.turnosDisponibles.reduce((max, t) => Math.max(max, t.id), 0) + 1;
  const nuevo: TurnoDisponibleItem = {
    id: nextId,
    tipo: params.tipo,
    idMedico: params.idMedico,
    dias: diaLimpio,
    horarios: horariosNorm,
    createdAt: new Date().toISOString(),
  };
  fb.turnosDisponibles.push(nuevo);
  guardarFallbackDisco(fb);
  return nuevo;
}

export async function eliminarTurnoDisponible(params: {
  id: number;
  idMedico: number;
}): Promise<boolean> {
  const pool = getPool();
  if (pool) {
    try {
      await ensurePostgresSchemaReady();
      const res = await pool.query(
        `DELETE FROM "TurnoDisponible" WHERE "id" = $1 AND "idMedico" = $2`,
        [params.id, params.idMedico]
      );
      return (res.rowCount || 0) > 0;
    } catch (err) {
      console.error("[medicos-service] Error eliminando TurnoDisponible en PG:", err);
    }
  }

  const fb = leerFallbackDisco();
  const prevLen = fb.turnosDisponibles.length;
  fb.turnosDisponibles = fb.turnosDisponibles.filter(
    (t) => !(t.id === params.id && t.idMedico === params.idMedico)
  );
  guardarFallbackDisco(fb);
  return fb.turnosDisponibles.length < prevLen;
}

export async function listarReservasDeMedico(idMedico: number): Promise<ReservaTurnoMedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT "id", "tipo", "idMedico", "fecha", "hora", "usuarioId", "nombrePaciente", "nroUsuarioPaciente", "dniPaciente", "telefonoPaciente", "ordenMedica", "motivoRechazo", "estado", "esParaFamiliar", "parentescoFamiliar", "solicitanteNombre", "solicitanteDni", "solicitanteNroUsuario", "solicitanteEmail", "createdAt"
           FROM "ReservaTurnoMedico"
           WHERE "idMedico" = $1 AND "estado" NOT IN ('CANCELADO', 'RECHAZADO')
           ORDER BY "fecha" ASC, "hora" ASC`,
          [idMedico]
        );
        return res.rows as ReservaTurnoMedicoItem[];
      });
    } catch (err) {
      console.error("[medicos-service] Error listando ReservaTurnoMedico en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  return fb.reservas
    .filter((r) => r.idMedico === idMedico && r.estado !== "CANCELADO" && r.estado !== "RECHAZADO")
    .sort((a, b) => (a.fecha !== b.fecha ? a.fecha.localeCompare(b.fecha) : a.hora.localeCompare(b.hora)));
}

export async function listarReservasMedicasDeUsuario(
  usuarioId: number
): Promise<ReservaTurnoMedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT r."id", r."tipo", r."idMedico", r."fecha", r."hora", r."usuarioId",
                  r."nombrePaciente", r."nroUsuarioPaciente", r."dniPaciente", r."telefonoPaciente", r."ordenMedica",
                  r."motivoRechazo", r."estado", r."esParaFamiliar", r."parentescoFamiliar",
                  r."solicitanteNombre", r."solicitanteDni", r."solicitanteNroUsuario", r."solicitanteEmail", r."createdAt",
                  COALESCE(m."nombre", 'Profesional') AS "nombreMedico"
           FROM "ReservaTurnoMedico" r
           LEFT JOIN "Medico" m ON m."id" = r."idMedico"
           WHERE r."usuarioId" = $1
           ORDER BY r."fecha" DESC, r."hora" DESC`,
          [usuarioId]
        );
        return res.rows as ReservaTurnoMedicoItem[];
      });
    } catch (err) {
      console.error("[medicos-service] Error listando reservas de usuario en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  const medMap = new Map(fb.medicos.map((m) => [m.id, m.nombre]));
  return fb.reservas
    .filter((r) => r.usuarioId === usuarioId)
    .map((r) => ({ ...r, nombreMedico: medMap.get(r.idMedico) || "Profesional" }))
    .sort((a, b) => (a.fecha !== b.fecha ? b.fecha.localeCompare(a.fecha) : b.hora.localeCompare(a.hora)));
}

export async function listarTodasLasReservasMedicas(): Promise<ReservaTurnoMedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT r."id", r."tipo", r."idMedico", r."fecha", r."hora", r."usuarioId",
                  r."nombrePaciente", r."nroUsuarioPaciente", r."dniPaciente", r."telefonoPaciente", r."ordenMedica",
                  r."motivoRechazo", r."estado", r."esParaFamiliar", r."parentescoFamiliar",
                  r."solicitanteNombre", r."solicitanteDni", r."solicitanteNroUsuario", r."solicitanteEmail", r."createdAt",
                  COALESCE(m."nombre", 'Profesional') AS "nombreMedico"
           FROM "ReservaTurnoMedico" r
           LEFT JOIN "Medico" m ON m."id" = r."idMedico"
           ORDER BY r."createdAt" DESC, r."id" DESC`
        );
        return res.rows as ReservaTurnoMedicoItem[];
      });
    } catch (err) {
      console.error("[medicos-service] Error listando todas las reservas en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  const medMap = new Map(fb.medicos.map((m) => [m.id, m.nombre]));
  return fb.reservas
    .map((r) => ({ ...r, nombreMedico: medMap.get(r.idMedico) || "Profesional" }))
    .sort((a, b) => (b.id || 0) - (a.id || 0));
}

export async function actualizarEstadoReservaMedico(params: {
  id: number;
  estado: "APROBADO" | "RECHAZADO";
  motivoRechazo?: string;
}): Promise<{ ok: boolean; reserva?: ReservaTurnoMedicoItem; error?: string }> {
  const motivoLimpio = params.estado === "RECHAZADO" ? (params.motivoRechazo || "").trim() : "";
  const pool = getPool();

  if (pool) {
    try {
      await ensurePostgresSchemaReady();
      const res = await pool.query(
        `UPDATE "ReservaTurnoMedico"
         SET "estado" = $1, "motivoRechazo" = $2
         WHERE "id" = $3
         RETURNING "id", "tipo", "idMedico", "fecha", "hora", "usuarioId", "nombrePaciente", "nroUsuarioPaciente", "dniPaciente", "telefonoPaciente", "ordenMedica", "motivoRechazo", "estado", "esParaFamiliar", "parentescoFamiliar", "solicitanteNombre", "solicitanteDni", "solicitanteNroUsuario", "solicitanteEmail", "createdAt"`,
        [params.estado, motivoLimpio, params.id]
      );
      if (res.rows.length === 0) {
        return { ok: false, error: "Solicitud de turno médico no encontrada." };
      }
      return { ok: true, reserva: res.rows[0] as ReservaTurnoMedicoItem };
    } catch (err: any) {
      console.error("[medicos-service] Error actualizando estado de reserva en PG:", err);
      return { ok: false, error: err?.message || "Error actualizando estado en PostgreSQL." };
    }
  }

  const fb = leerFallbackDisco();
  const item = fb.reservas.find((r) => r.id === params.id);
  if (!item) {
    return { ok: false, error: "Solicitud de turno médico no encontrada." };
  }
  item.estado = params.estado;
  item.motivoRechazo = motivoLimpio;
  guardarFallbackDisco(fb);
  return { ok: true, reserva: item };
}

export async function listarTodosLosMedicos(): Promise<MedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT "id", "usuarioId", "tipoMedico", "nombre", "horario", "foto", "descripcion", "cuposPorTurno", "createdAt", "updatedAt"
           FROM "Medico"
           ORDER BY "tipoMedico" ASC, "nombre" ASC`
        );
        return res.rows as MedicoItem[];
      });
    } catch (err) {
      console.error("[medicos-service] Error listando todos los médicos en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  return [...fb.medicos].sort((a, b) =>
    a.tipoMedico !== b.tipoMedico
      ? a.tipoMedico.localeCompare(b.tipoMedico)
      : a.nombre.localeCompare(b.nombre)
  );
}

export async function reasignarReservaMedico(params: {
  id: number;
  nuevoIdMedico: number;
  nuevaFecha?: string;
  nuevaHora?: string;
}): Promise<{
  ok: boolean;
  reserva?: ReservaTurnoMedicoItem;
  medicoAnteriorNombre?: string;
  medicoNuevoNombre?: string;
  error?: string;
  status?: number;
}> {
  const medicoNuevo = await obtenerMedicoPorId(params.nuevoIdMedico);
  if (!medicoNuevo) {
    return { ok: false, error: "El profesional de destino no existe.", status: 404 };
  }

  const todas = await listarTodasLasReservasMedicas();
  const actual = todas.find((r) => r.id === params.id);
  if (!actual) {
    return { ok: false, error: "Solicitud de turno médico no encontrada.", status: 404 };
  }

  if (medicoNuevo.tipoMedico !== actual.tipo) {
    return {
      ok: false,
      error: `Solo podés reasignar a un profesional de la misma rama (${actual.tipo}).`,
      status: 400,
    };
  }

  const fechaFinal = (params.nuevaFecha || actual.fecha).trim();
  const horaFinal = (params.nuevaHora || actual.hora).trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaFinal) || !/^\d{2}:\d{2}$/.test(horaFinal)) {
    return { ok: false, error: "Fecha u horario inválido para la reasignación.", status: 400 };
  }

  const reservasDestino = await listarReservasDeMedico(medicoNuevo.id);
  const cupoDestino = obtenerCupoPorTurnoMedico(medicoNuevo);
  const ocupadosDestino = reservasDestino.filter(
    (r) => r.id !== actual.id && r.fecha === fechaFinal && r.hora === horaFinal
  ).length;
  if (ocupadosDestino >= cupoDestino) {
    return {
      ok: false,
      error: `${medicoNuevo.nombre} ya alcanzó el cupo máximo el ${fechaFinal} a las ${horaFinal} hs. Elegí otro horario o profesional.`,
      status: 409,
    };
  }

  const medicoAnteriorNombre = actual.nombreMedico || "Profesional anterior";
  const pool = getPool();
  if (pool) {
    try {
      const updated = await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `UPDATE "ReservaTurnoMedico"
           SET "idMedico" = $1, "fecha" = $2, "hora" = $3
           WHERE "id" = $4
           RETURNING "id", "tipo", "idMedico", "fecha", "hora", "usuarioId", "nombrePaciente", "nroUsuarioPaciente", "dniPaciente", "telefonoPaciente", "ordenMedica", "motivoRechazo", "estado", "esParaFamiliar", "parentescoFamiliar", "solicitanteNombre", "solicitanteDni", "solicitanteNroUsuario", "solicitanteEmail", "createdAt"`,
          [medicoNuevo.id, fechaFinal, horaFinal, actual.id]
        );
        return res.rows[0] as ReservaTurnoMedicoItem | undefined;
      });
      if (!updated) {
        return { ok: false, error: "No se pudo actualizar la reserva.", status: 404 };
      }
      return {
        ok: true,
        reserva: { ...updated, nombreMedico: medicoNuevo.nombre },
        medicoAnteriorNombre,
        medicoNuevoNombre: medicoNuevo.nombre,
        status: 200,
      };
    } catch (err: any) {
      if (err?.code === "23505") {
        return {
          ok: false,
          error: `${medicoNuevo.nombre} ya tiene ocupado ese día y horario.`,
          status: 409,
        };
      }
      console.error("[medicos-service] Error reasignando reserva en PG:", err);
      if (!esErrorConexionPG(err)) {
        return { ok: false, error: err?.message || "Error reasignando en PostgreSQL.", status: 500 };
      }
    }
  }

  const fb = leerFallbackDisco();
  const item = fb.reservas.find((r) => r.id === actual.id);
  if (!item) {
    return { ok: false, error: "Solicitud de turno médico no encontrada.", status: 404 };
  }
  item.idMedico = medicoNuevo.id;
  item.fecha = fechaFinal;
  item.hora = horaFinal;
  guardarFallbackDisco(fb);
  return {
    ok: true,
    reserva: { ...item, nombreMedico: medicoNuevo.nombre },
    medicoAnteriorNombre,
    medicoNuevoNombre: medicoNuevo.nombre,
    status: 200,
  };
}

export async function crearReservaTurnoMedico(params: {
  idMedico: number;
  fecha: string;
  hora: string;
  usuarioId?: number | null;
  nombrePaciente: string;
  nroUsuarioPaciente: string;
  dniPaciente: string;
  telefonoPaciente?: string;
  ordenMedica: string;
  esParaFamiliar?: boolean;
  parentescoFamiliar?: string;
  solicitanteNombre?: string;
  solicitanteDni?: string;
  solicitanteNroUsuario?: string;
  solicitanteEmail?: string;
}): Promise<{ ok: boolean; reserva?: ReservaTurnoMedicoItem; error?: string; status?: number }> {
  const nombrePacienteLimpio = String(params.nombrePaciente || "").trim();
  const nroUsuarioLimpio = String(params.nroUsuarioPaciente || "").trim();
  const dniLimpio = String(params.dniPaciente || "").trim();
  const ordenMedicaLimpia = String(params.ordenMedica || "").trim();
  const esParaFamiliar = Boolean(params.esParaFamiliar);
  const parentescoFamiliarLimpio = esParaFamiliar ? String(params.parentescoFamiliar || "").trim() : "";
  const solicitanteNombreLimpio = String(params.solicitanteNombre || "").trim();
  const solicitanteDniLimpio = String(params.solicitanteDni || "").trim();
  const solicitanteNroUsuarioLimpio = String(params.solicitanteNroUsuario || "").trim();
  const solicitanteEmailLimpio = String(params.solicitanteEmail || "").trim();

  if (!nombrePacienteLimpio) {
    return { ok: false, error: "Ingresá el nombre y apellido del paciente.", status: 400 };
  }
  if (!nroUsuarioLimpio) {
    return { ok: false, error: "Ingresá el número de usuario.", status: 400 };
  }
  if (!dniLimpio) {
    return { ok: false, error: "Ingresá el DNI del paciente.", status: 400 };
  }
  if (!ordenMedicaLimpia) {
    return {
      ok: false,
      error: "Es obligatorio adjuntar la foto de la orden médica para reservar el turno.",
      status: 400,
    };
  }

  const medico = await obtenerMedicoPorId(params.idMedico);
  if (!medico) {
    return { ok: false, error: "Profesional no encontrado.", status: 404 };
  }

  const fecha = params.fecha.trim();
  const hora = params.hora.trim();

  // Regla: los turnos médicos deben reservarse con al menos 24 horas de anticipación
  if (esTurnoDentroDe24h(fecha, hora)) {
    return {
      ok: false,
      error: "Los turnos médicos deben solicitarse con al menos 24 horas de anticipación.",
      status: 400,
    };
  }

  const feriados = await listarFeriadosMedico(medico.id);
  if (feriados.some((f) => f.fecha === fecha)) {
    return { ok: false, error: "Ese día está marcado como feriado / sin atención.", status: 400 };
  }

  const turnos = await listarTurnosDeMedico(medico.id);
  const turnoDia = turnos.find((t) => t.dias === fecha);
  const horasDelDia = turnoDia
    ? turnoDia.horarios
        .split(/[,;\n]+/)
        .map((h) => h.trim())
        .filter(Boolean)
    : [];

  if (!horasDelDia.includes(hora)) {
    return { ok: false, error: "El horario seleccionado no está habilitado para ese día.", status: 400 };
  }

  const cupoMax = obtenerCupoPorTurnoMedico(medico);
  const reservasExistentes = await listarReservasDeMedico(medico.id);
  const reservasEnSlot = reservasExistentes.filter((r) => r.fecha === fecha && r.hora === hora);
  if (reservasEnSlot.length >= cupoMax) {
    return {
      ok: false,
      error:
        cupoMax > 1
          ? `Ese horario ya completó su cupo máximo de ${cupoMax} pacientes.`
          : "Ese horario ya se encuentra ocupado.",
      status: 409,
    };
  }
  const dniNorm = dniLimpio.replace(/\D/g, "");
  if (
    dniNorm &&
    reservasEnSlot.some((r) => String(r.dniPaciente || "").replace(/\D/g, "") === dniNorm)
  ) {
    return {
      ok: false,
      error: "Ese paciente (DNI) ya tiene una reserva registrada en ese mismo horario.",
      status: 409,
    };
  }

  const pool = getPool();
  if (pool) {
    try {
      const reservaPg = await ejecutarConAutoHealPG(pool, async (p) => {
        const ins = await p.query(
          `INSERT INTO "ReservaTurnoMedico" ("tipo", "idMedico", "fecha", "hora", "usuarioId", "nombrePaciente", "nroUsuarioPaciente", "dniPaciente", "telefonoPaciente", "ordenMedica", "motivoRechazo", "estado", "esParaFamiliar", "parentescoFamiliar", "solicitanteNombre", "solicitanteDni", "solicitanteNroUsuario", "solicitanteEmail")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, '', 'EN_REVISION', $11, $12, $13, $14, $15, $16)
           RETURNING "id", "tipo", "idMedico", "fecha", "hora", "usuarioId", "nombrePaciente", "nroUsuarioPaciente", "dniPaciente", "telefonoPaciente", "ordenMedica", "motivoRechazo", "estado", "esParaFamiliar", "parentescoFamiliar", "solicitanteNombre", "solicitanteDni", "solicitanteNroUsuario", "solicitanteEmail", "createdAt"`,
          [
            medico.tipoMedico,
            medico.id,
            fecha,
            hora,
            params.usuarioId ?? null,
            nombrePacienteLimpio,
            nroUsuarioLimpio,
            dniLimpio,
            (params.telefonoPaciente || "").trim(),
            ordenMedicaLimpia,
            esParaFamiliar,
            parentescoFamiliarLimpio,
            solicitanteNombreLimpio,
            solicitanteDniLimpio,
            solicitanteNroUsuarioLimpio,
            solicitanteEmailLimpio,
          ]
        );
        return ins.rows[0] as ReservaTurnoMedicoItem;
      });
      return { ok: true, reserva: reservaPg, status: 200 };
    } catch (err: any) {
      if (err?.code === "23505") {
        return { ok: false, error: "Ese horario ya fue reservado por otro paciente.", status: 409 };
      }
      console.error("[medicos-service] Error creando ReservaTurnoMedico en PG:", err);
      if (!esErrorConexionPG(err)) {
        return { ok: false, error: err?.message || "Error guardando la reserva en PostgreSQL.", status: 500 };
      }
    }
  }

  const fb = leerFallbackDisco();
  const reservasFbSlot = fb.reservas.filter(
    (r) =>
      r.idMedico === medico.id &&
      r.fecha === fecha &&
      r.hora === hora &&
      r.estado !== "CANCELADO" &&
      r.estado !== "RECHAZADO"
  );
  if (reservasFbSlot.length >= cupoMax) {
    return {
      ok: false,
      error:
        cupoMax > 1
          ? `Ese horario ya completó su cupo máximo de ${cupoMax} pacientes.`
          : "Ese horario ya se encuentra ocupado.",
      status: 409,
    };
  }

  const nextId = fb.reservas.reduce((max, r) => Math.max(max, r.id), 0) + 1;
  const nueva: ReservaTurnoMedicoItem = {
    id: nextId,
    tipo: medico.tipoMedico,
    idMedico: medico.id,
    fecha,
    hora,
    usuarioId: params.usuarioId ?? null,
    nombrePaciente: nombrePacienteLimpio,
    nroUsuarioPaciente: nroUsuarioLimpio,
    dniPaciente: dniLimpio,
    telefonoPaciente: (params.telefonoPaciente || "").trim(),
    ordenMedica: ordenMedicaLimpia,
    motivoRechazo: "",
    estado: "EN_REVISION",
    esParaFamiliar,
    parentescoFamiliar: parentescoFamiliarLimpio,
    solicitanteNombre: solicitanteNombreLimpio,
    solicitanteDni: solicitanteDniLimpio,
    solicitanteNroUsuario: solicitanteNroUsuarioLimpio,
    solicitanteEmail: solicitanteEmailLimpio,
    createdAt: new Date().toISOString(),
  };
  fb.reservas.push(nueva);
  guardarFallbackDisco(fb);
  return { ok: true, reserva: nueva, status: 200 };
}

export async function listarMedicosYTurnosPorTipo(tipo: TipoMedico): Promise<{
  medicos: Array<
    MedicoItem & {
      turnosDisponibles: TurnoDisponibleItem[];
      feriados: FeriadoMedicoItem[];
      horariosOcupados: Array<{ fecha: string; hora: string }>;
    }
  >;
}> {
  let medicosBase: MedicoItem[] = [];
  const pool = getPool();

  if (pool) {
    try {
      medicosBase = await ejecutarConAutoHealPG(pool, async (p) => {
        const medRes = await p.query(
          `SELECT "id", "usuarioId", "tipoMedico", "nombre", "horario", "foto", "descripcion", "cuposPorTurno", "createdAt", "updatedAt"
           FROM "Medico"
           WHERE "tipoMedico" = $1
           ORDER BY "nombre" ASC`,
          [tipo]
        );
        return medRes.rows as MedicoItem[];
      });
    } catch (err) {
      console.error("[medicos-service] Error listando medicos por tipo en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
      medicosBase = leerFallbackDisco().medicos.filter((m) => m.tipoMedico === tipo);
    }
  } else {
    medicosBase = leerFallbackDisco()
      .medicos.filter((m) => m.tipoMedico === tipo)
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  const result = [];
  for (const m of medicosBase) {
    // Mantener siempre los próximos 21 días (3 semanas) generados si tiene agenda fija activa
    await sincronizarAgendaFija3Semanas(m, false);
    const [turnos, feriados, reservas] = await Promise.all([
      listarTurnosDeMedico(m.id),
      listarFeriadosMedico(m.id),
      listarReservasDeMedico(m.id),
    ]);
    result.push({
      ...m,
      cuposPorTurno: obtenerCupoPorTurnoMedico(m),
      turnosDisponibles: turnos,
      feriados,
      horariosOcupados: reservas.map((r) => ({ fecha: r.fecha, hora: r.hora })),
    });
  }

  return { medicos: result };
}
