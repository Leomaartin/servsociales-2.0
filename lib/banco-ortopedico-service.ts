import fs from "fs";
import path from "path";
import { Pool } from "pg";
import { hasDatabaseUrl, ensurePostgresSchemaReady, resetPostgresSchemaCache } from "./pg-aux";

export type EstadoSolicitudOrtopedica =
  | "EN_REVISION"
  | "APROBADO"
  | "ENTREGADO"
  | "DEVUELTO"
  | "RECHAZADO";

export interface ElementoOrtopedicoItem {
  id: number;
  nombre: string;
  categoria: string;
  descripcion: string;
  stockTotal: number;
  activo: boolean;
  prestados?: number;
  disponibles?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SolicitudBancoOrtopedicoItem {
  id: number;
  elementoId: number;
  elementoNombre: string;
  usuarioId?: number | null;
  nombrePaciente: string;
  nroUsuarioPaciente: string;
  dniPaciente: string;
  telefonoPaciente: string;
  domicilioPaciente: string;
  ordenMedica: string;
  observaciones: string;
  estado: EstadoSolicitudOrtopedica;
  motivoRechazo: string;
  fechaEntrega: string;
  fechaDevolucionPactada: string;
  fechaDevolucionReal: string;
  notasAdmin: string;
  esParaFamiliar: boolean;
  parentescoFamiliar: string;
  solicitanteNombre: string;
  solicitanteDni: string;
  solicitanteNroUsuario: string;
  solicitanteEmail: string;
  emailContacto?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface BancoOrtopedicoFallbackData {
  elementos: ElementoOrtopedicoItem[];
  solicitudes: SolicitudBancoOrtopedicoItem[];
  seeded?: boolean;
}

export const PDF_BANCO_ORTOPEDICO_URL =
  "https://cezarate.com/wp-content/uploads/2020/09/Solicita-Banco-Ortopedico.pdf";

export const ELEMENTOS_ORTOPEDICOS_DEFAULT: Array<{
  nombre: string;
  categoria: string;
  descripcion: string;
  stockTotal: number;
}> = [
  {
    nombre: "Silla de ruedas estándar",
    categoria: "Movilidad",
    descripcion: "Silla de ruedas plegable con apoyapiés y frenos laterales para traslados y rehabilitación.",
    stockTotal: 5,
  },
  {
    nombre: "Muletas axilares (par)",
    categoria: "Apoyo y marcha",
    descripcion: "Par de muletas regulables en altura con apoyo axilar acolchado.",
    stockTotal: 8,
  },
  {
    nombre: "Andador plegable",
    categoria: "Apoyo y marcha",
    descripcion: "Andador liviano de aluminio, regulable y plegable para asistencia en la marcha.",
    stockTotal: 5,
  },
  {
    nombre: "Bastón canadiense / trípode",
    categoria: "Apoyo y marcha",
    descripcion: "Bastón ortopédico regulable para estabilidad y recuperación post-operatoria.",
    stockTotal: 6,
  },
  {
    nombre: "Cama ortopédica articulada",
    categoria: "Internación domiciliaria",
    descripcion: "Cama con elevación de respaldo y piernas para pacientes con reposo prolongado.",
    stockTotal: 3,
  },
  {
    nombre: "Colchón antiescaras",
    categoria: "Internación domiciliaria",
    descripcion: "Colchón de aire alternante con compresor para prevención de úlceras por presión.",
    stockTotal: 4,
  },
  {
    nombre: "Bota Walker ortopédica",
    categoria: "Inmovilización",
    descripcion: "Bota inmovilizadora para esguinces severos, fracturas de tobillo o pie.",
    stockTotal: 4,
  },
  {
    nombre: "Elevador de inodoro / silla sanitaria",
    categoria: "Asistencia diaria",
    descripcion: "Adaptador ergonómico para facilitar la higiene diaria en post-operatorios.",
    stockTotal: 3,
  },
];

const DATA_FILE = path.join(process.cwd(), "data-banco-ortopedico.json");

const globalForOrto = globalThis as unknown as {
  __cezOrtoPool?: Pool;
  __cezOrtoMem?: BancoOrtopedicoFallbackData;
};

function getPool(): Pool | null {
  if (!hasDatabaseUrl()) return null;
  if (!globalForOrto.__cezOrtoPool) {
    const raw = process.env["DATABASE_URL"]
      ?.trim()
      .replace(/^["']|["']$/g, "")
      .trim();
    if (!raw) return null;
    globalForOrto.__cezOrtoPool = new Pool({
      connectionString: raw,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }
  return globalForOrto.__cezOrtoPool;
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
      resetPostgresSchemaCache();
      await ensurePostgresSchemaReady();
      return await fn(pool);
    }
    throw err;
  }
}

export function obtenerFechaHoyArgentina(): string {
  const now = new Date();
  const arg = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const y = arg.getUTCFullYear();
  const m = String(arg.getUTCMonth() + 1).padStart(2, "0");
  const d = String(arg.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function sumarDiasIso(fechaIso: string, dias: number): string {
  const [y, m, d] = fechaIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + dias);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

function crearElementosDefaultConId(): ElementoOrtopedicoItem[] {
  const ahora = new Date().toISOString();
  return ELEMENTOS_ORTOPEDICOS_DEFAULT.map((el, idx) => ({
    id: idx + 1,
    nombre: el.nombre,
    categoria: el.categoria,
    descripcion: el.descripcion,
    stockTotal: el.stockTotal,
    activo: true,
    createdAt: ahora,
    updatedAt: ahora,
  }));
}

function leerFallbackDisco(): BancoOrtopedicoFallbackData {
  if (globalForOrto.__cezOrtoMem) {
    return globalForOrto.__cezOrtoMem;
  }
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
      if (parsed && Array.isArray(parsed.elementos)) {
        globalForOrto.__cezOrtoMem = {
          elementos:
            parsed.elementos.length > 0 || parsed.seeded
              ? parsed.elementos
              : crearElementosDefaultConId(),
          solicitudes: Array.isArray(parsed.solicitudes) ? parsed.solicitudes : [],
          seeded: true,
        };
        return globalForOrto.__cezOrtoMem;
      }
    }
  } catch {}
  globalForOrto.__cezOrtoMem = {
    elementos: crearElementosDefaultConId(),
    solicitudes: [],
    seeded: true,
  };
  guardarFallbackDisco(globalForOrto.__cezOrtoMem);
  return globalForOrto.__cezOrtoMem;
}

function guardarFallbackDisco(data: BancoOrtopedicoFallbackData) {
  globalForOrto.__cezOrtoMem = data;
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch {}
}

async function seedElementosSiVacioPG(p: Pool): Promise<void> {
  const countRes = await p.query(`SELECT COUNT(*)::int AS total FROM "ElementoOrtopedico"`);
  if ((countRes.rows[0]?.total || 0) === 0) {
    for (const el of ELEMENTOS_ORTOPEDICOS_DEFAULT) {
      await p.query(
        `INSERT INTO "ElementoOrtopedico" ("nombre", "categoria", "descripcion", "stockTotal", "activo")
         VALUES ($1, $2, $3, $4, true)`,
        [el.nombre, el.categoria, el.descripcion, el.stockTotal]
      );
    }
  }
}

function calcularDisponibilidadElementos(
  elementos: ElementoOrtopedicoItem[],
  solicitudes: SolicitudBancoOrtopedicoItem[]
): ElementoOrtopedicoItem[] {
  const prestadosMap = new Map<number, number>();
  for (const s of solicitudes) {
    if (s.estado === "APROBADO" || s.estado === "ENTREGADO") {
      prestadosMap.set(s.elementoId, (prestadosMap.get(s.elementoId) || 0) + 1);
    }
  }
  return elementos.map((e) => {
    const prestados = prestadosMap.get(e.id) || 0;
    const stockTotal = Math.max(0, Number(e.stockTotal) || 0);
    return {
      ...e,
      stockTotal,
      prestados,
      disponibles: Math.max(0, stockTotal - prestados),
    };
  });
}

export async function listarElementosOrtopedicos(soloActivos = false): Promise<ElementoOrtopedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        await seedElementosSiVacioPG(p);
        const [elRes, solRes] = await Promise.all([
          p.query(
            `SELECT "id", "nombre", "categoria", "descripcion", "stockTotal", "activo", "createdAt", "updatedAt"
             FROM "ElementoOrtopedico"
             ${soloActivos ? 'WHERE "activo" = true' : ""}
             ORDER BY "categoria" ASC, "nombre" ASC`
          ),
          p.query(
            `SELECT "elementoId", "estado"
             FROM "SolicitudBancoOrtopedico"
             WHERE "estado" IN ('APROBADO', 'ENTREGADO')`
          ),
        ]);
        const elementos = elRes.rows as ElementoOrtopedicoItem[];
        const solicitudesActivas = solRes.rows as SolicitudBancoOrtopedicoItem[];
        return calcularDisponibilidadElementos(elementos, solicitudesActivas);
      });
    } catch (err) {
      console.error("[banco-ortopedico] Error listando elementos en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  const base = soloActivos ? fb.elementos.filter((e) => e.activo) : fb.elementos;
  return calcularDisponibilidadElementos(base, fb.solicitudes).sort((a, b) =>
    a.categoria !== b.categoria
      ? a.categoria.localeCompare(b.categoria)
      : a.nombre.localeCompare(b.nombre)
  );
}

export async function crearElementoOrtopedico(params: {
  nombre: string;
  categoria?: string;
  descripcion?: string;
  stockTotal: number;
}): Promise<{ ok: boolean; elemento?: ElementoOrtopedicoItem; error?: string }> {
  const nombre = String(params.nombre || "").trim();
  const categoria = String(params.categoria || "Movilidad").trim() || "Movilidad";
  const descripcion = String(params.descripcion || "").trim();
  const stockTotal = Math.max(0, Math.min(999, Number(params.stockTotal) || 0));

  if (!nombre) {
    return { ok: false, error: "Ingresá el nombre del elemento ortopédico." };
  }

  const pool = getPool();
  if (pool) {
    try {
      const creado = await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `INSERT INTO "ElementoOrtopedico" ("nombre", "categoria", "descripcion", "stockTotal", "activo")
           VALUES ($1, $2, $3, $4, true)
           RETURNING "id", "nombre", "categoria", "descripcion", "stockTotal", "activo", "createdAt", "updatedAt"`,
          [nombre, categoria, descripcion, stockTotal]
        );
        return res.rows[0] as ElementoOrtopedicoItem;
      });
      return { ok: true, elemento: creado };
    } catch (err: any) {
      console.error("[banco-ortopedico] Error creando elemento en PG:", err);
      if (!esErrorConexionPG(err)) {
        return { ok: false, error: err?.message || "Error creando elemento." };
      }
    }
  }

  const fb = leerFallbackDisco();
  const nextId = fb.elementos.reduce((m, e) => Math.max(m, e.id), 0) + 1;
  const ahora = new Date().toISOString();
  const nuevo: ElementoOrtopedicoItem = {
    id: nextId,
    nombre,
    categoria,
    descripcion,
    stockTotal,
    activo: true,
    createdAt: ahora,
    updatedAt: ahora,
  };
  fb.elementos.push(nuevo);
  guardarFallbackDisco(fb);
  return { ok: true, elemento: nuevo };
}

export async function actualizarElementoOrtopedico(params: {
  id: number;
  nombre?: string;
  categoria?: string;
  descripcion?: string;
  stockTotal?: number;
  activo?: boolean;
}): Promise<{ ok: boolean; elemento?: ElementoOrtopedicoItem; error?: string }> {
  const id = Number(params.id);
  if (!id || Number.isNaN(id)) {
    return { ok: false, error: "ID de elemento inválido." };
  }

  const pool = getPool();
  if (pool) {
    try {
      const updated = await ejecutarConAutoHealPG(pool, async (p) => {
        const curRes = await p.query(
          `SELECT "id", "nombre", "categoria", "descripcion", "stockTotal", "activo"
           FROM "ElementoOrtopedico" WHERE "id" = $1 LIMIT 1`,
          [id]
        );
        if (curRes.rows.length === 0) return null;
        const cur = curRes.rows[0] as ElementoOrtopedicoItem;
        const nombre = params.nombre !== undefined ? String(params.nombre).trim() || cur.nombre : cur.nombre;
        const categoria =
          params.categoria !== undefined ? String(params.categoria).trim() || cur.categoria : cur.categoria;
        const descripcion =
          params.descripcion !== undefined ? String(params.descripcion).trim() : cur.descripcion;
        const stockTotal =
          params.stockTotal !== undefined
            ? Math.max(0, Math.min(999, Number(params.stockTotal) || 0))
            : cur.stockTotal;
        const activo = params.activo !== undefined ? Boolean(params.activo) : cur.activo;

        const res = await p.query(
          `UPDATE "ElementoOrtopedico"
           SET "nombre" = $1, "categoria" = $2, "descripcion" = $3, "stockTotal" = $4, "activo" = $5, "updatedAt" = CURRENT_TIMESTAMP
           WHERE "id" = $6
           RETURNING "id", "nombre", "categoria", "descripcion", "stockTotal", "activo", "createdAt", "updatedAt"`,
          [nombre, categoria, descripcion, stockTotal, activo, id]
        );
        return res.rows[0] as ElementoOrtopedicoItem;
      });
      if (!updated) return { ok: false, error: "Elemento no encontrado." };
      return { ok: true, elemento: updated };
    } catch (err: any) {
      console.error("[banco-ortopedico] Error actualizando elemento en PG:", err);
      if (!esErrorConexionPG(err)) {
        return { ok: false, error: err?.message || "Error actualizando elemento." };
      }
    }
  }

  const fb = leerFallbackDisco();
  const item = fb.elementos.find((e) => e.id === id);
  if (!item) return { ok: false, error: "Elemento no encontrado." };
  if (params.nombre !== undefined && params.nombre.trim()) item.nombre = params.nombre.trim();
  if (params.categoria !== undefined && params.categoria.trim()) item.categoria = params.categoria.trim();
  if (params.descripcion !== undefined) item.descripcion = params.descripcion.trim();
  if (params.stockTotal !== undefined) item.stockTotal = Math.max(0, Math.min(999, Number(params.stockTotal) || 0));
  if (params.activo !== undefined) item.activo = Boolean(params.activo);
  item.updatedAt = new Date().toISOString();
  guardarFallbackDisco(fb);
  return { ok: true, elemento: item };
}

export async function eliminarElementoOrtopedico(id: number): Promise<{ ok: boolean; error?: string }> {
  const pool = getPool();
  if (pool) {
    try {
      const res = await ejecutarConAutoHealPG(pool, async (p) => {
        const uso = await p.query(
          `SELECT COUNT(*)::int AS total FROM "SolicitudBancoOrtopedico" WHERE "elementoId" = $1`,
          [id]
        );
        if ((uso.rows[0]?.total || 0) > 0) {
          return {
            ok: false,
            error: "Este elemento tiene solicitudes asociadas. Podés ocultarlo desactivándolo en lugar de eliminarlo.",
          };
        }
        await p.query(`DELETE FROM "ElementoOrtopedico" WHERE "id" = $1`, [id]);
        return { ok: true };
      });
      return res;
    } catch (err: any) {
      if (!esErrorConexionPG(err)) {
        return { ok: false, error: err?.message || "No se pudo eliminar el elemento." };
      }
    }
  }

  const fb = leerFallbackDisco();
  if (fb.solicitudes.some((s) => s.elementoId === id)) {
    return {
      ok: false,
      error: "Este elemento tiene solicitudes asociadas. Podés ocultarlo desactivándolo en lugar de eliminarlo.",
    };
  }
  fb.elementos = fb.elementos.filter((e) => e.id !== id);
  guardarFallbackDisco(fb);
  return { ok: true };
}

export async function crearSolicitudBancoOrtopedico(params: {
  elementoId: number;
  usuarioId?: number | null;
  nombrePaciente: string;
  nroUsuarioPaciente: string;
  dniPaciente: string;
  telefonoPaciente: string;
  domicilioPaciente: string;
  ordenMedica: string;
  observaciones?: string;
  esParaFamiliar?: boolean;
  parentescoFamiliar?: string;
  solicitanteNombre?: string;
  solicitanteDni?: string;
  solicitanteNroUsuario?: string;
  solicitanteEmail?: string;
}): Promise<{ ok: boolean; solicitud?: SolicitudBancoOrtopedicoItem; error?: string; status?: number }> {
  const elementoId = Number(params.elementoId);
  const nombrePaciente = String(params.nombrePaciente || "").trim();
  const nroUsuarioPaciente = String(params.nroUsuarioPaciente || "").trim();
  const dniPaciente = String(params.dniPaciente || "").trim();
  const telefonoPaciente = String(params.telefonoPaciente || "").trim();
  const domicilioPaciente = String(params.domicilioPaciente || "").trim();
  const ordenMedica = String(params.ordenMedica || "").trim();
  const observaciones = String(params.observaciones || "").trim();
  const esParaFamiliar = Boolean(params.esParaFamiliar);
  const parentescoFamiliar = esParaFamiliar ? String(params.parentescoFamiliar || "").trim() : "";

  if (!elementoId || Number.isNaN(elementoId)) {
    return { ok: false, error: "Seleccioná el elemento ortopédico que necesitás.", status: 400 };
  }
  if (esParaFamiliar && !parentescoFamiliar) {
    return { ok: false, error: "Seleccioná el parentesco del familiar.", status: 400 };
  }
  if (!nombrePaciente || !dniPaciente || !nroUsuarioPaciente || !telefonoPaciente) {
    return {
      ok: false,
      error: "Completá nombre y apellido, N° de socio, DNI y teléfono para enviar la solicitud.",
      status: 400,
    };
  }
  if (!ordenMedica) {
    return {
      ok: false,
      error: "Es obligatorio adjuntar la foto o PDF de la orden médica que indica el elemento.",
      status: 400,
    };
  }

  const elementos = await listarElementosOrtopedicos(false);
  const elemento = elementos.find((e) => e.id === elementoId && e.activo);
  if (!elemento) {
    return { ok: false, error: "El elemento ortopédico seleccionado no está disponible.", status: 404 };
  }

  const pool = getPool();
  if (pool) {
    try {
      const creada = await ejecutarConAutoHealPG(pool, async (p) => {
        const ins = await p.query(
          `INSERT INTO "SolicitudBancoOrtopedico" (
             "elementoId", "elementoNombre", "usuarioId", "nombrePaciente", "nroUsuarioPaciente",
             "dniPaciente", "telefonoPaciente", "domicilioPaciente", "ordenMedica", "observaciones",
             "estado", "esParaFamiliar", "parentescoFamiliar",
             "solicitanteNombre", "solicitanteDni", "solicitanteNroUsuario", "solicitanteEmail"
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'EN_REVISION', $11, $12, $13, $14, $15, $16)
           RETURNING *`,
          [
            elemento.id,
            elemento.nombre,
            params.usuarioId ?? null,
            nombrePaciente,
            nroUsuarioPaciente,
            dniPaciente,
            telefonoPaciente,
            domicilioPaciente,
            ordenMedica,
            observaciones,
            esParaFamiliar,
            parentescoFamiliar,
            String(params.solicitanteNombre || "").trim(),
            String(params.solicitanteDni || "").trim(),
            String(params.solicitanteNroUsuario || "").trim(),
            String(params.solicitanteEmail || "").trim(),
          ]
        );
        return ins.rows[0] as SolicitudBancoOrtopedicoItem;
      });
      return { ok: true, solicitud: creada, status: 200 };
    } catch (err: any) {
      console.error("[banco-ortopedico] Error creando solicitud en PG:", err);
      if (!esErrorConexionPG(err)) {
        return { ok: false, error: err?.message || "Error guardando solicitud.", status: 500 };
      }
    }
  }

  const fb = leerFallbackDisco();
  const nextId = fb.solicitudes.reduce((m, s) => Math.max(m, s.id), 0) + 1;
  const ahora = new Date().toISOString();
  const nueva: SolicitudBancoOrtopedicoItem = {
    id: nextId,
    elementoId: elemento.id,
    elementoNombre: elemento.nombre,
    usuarioId: params.usuarioId ?? null,
    nombrePaciente,
    nroUsuarioPaciente,
    dniPaciente,
    telefonoPaciente,
    domicilioPaciente,
    ordenMedica,
    observaciones,
    estado: "EN_REVISION",
    motivoRechazo: "",
    fechaEntrega: "",
    fechaDevolucionPactada: "",
    fechaDevolucionReal: "",
    notasAdmin: "",
    esParaFamiliar,
    parentescoFamiliar,
    solicitanteNombre: String(params.solicitanteNombre || "").trim(),
    solicitanteDni: String(params.solicitanteDni || "").trim(),
    solicitanteNroUsuario: String(params.solicitanteNroUsuario || "").trim(),
    solicitanteEmail: String(params.solicitanteEmail || "").trim(),
    createdAt: ahora,
    updatedAt: ahora,
  };
  fb.solicitudes.unshift(nueva);
  guardarFallbackDisco(fb);
  return { ok: true, solicitud: nueva, status: 200 };
}

export async function listarSolicitudesBancoOrtopedico(): Promise<SolicitudBancoOrtopedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT * FROM "SolicitudBancoOrtopedico" ORDER BY "createdAt" DESC, "id" DESC`
        );
        return res.rows as SolicitudBancoOrtopedicoItem[];
      });
    } catch (err) {
      console.error("[banco-ortopedico] Error listando solicitudes en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  return [...fb.solicitudes].sort((a, b) => (b.id || 0) - (a.id || 0));
}

export async function listarSolicitudesOrtopedicasDeUsuario(
  usuarioId: number
): Promise<SolicitudBancoOrtopedicoItem[]> {
  const pool = getPool();
  if (pool) {
    try {
      return await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `SELECT * FROM "SolicitudBancoOrtopedico"
           WHERE "usuarioId" = $1
           ORDER BY "createdAt" DESC, "id" DESC`,
          [usuarioId]
        );
        return res.rows as SolicitudBancoOrtopedicoItem[];
      });
    } catch (err) {
      console.error("[banco-ortopedico] Error listando solicitudes de usuario en PG:", err);
      if (!esErrorConexionPG(err)) throw err;
    }
  }

  const fb = leerFallbackDisco();
  return fb.solicitudes
    .filter((s) => s.usuarioId === usuarioId)
    .sort((a, b) => (b.id || 0) - (a.id || 0));
}

export async function actualizarSolicitudBancoOrtopedico(params: {
  id: number;
  accion: "aprobar" | "rechazar" | "entregar" | "devolver";
  motivoRechazo?: string;
  fechaEntrega?: string;
  fechaDevolucionPactada?: string;
  fechaDevolucionReal?: string;
  notasAdmin?: string;
}): Promise<{ ok: boolean; solicitud?: SolicitudBancoOrtopedicoItem; error?: string }> {
  const todas = await listarSolicitudesBancoOrtopedico();
  const actual = todas.find((s) => s.id === Number(params.id));
  if (!actual) {
    return { ok: false, error: "Solicitud de Banco Ortopédico no encontrada." };
  }

  const hoyIso = obtenerFechaHoyArgentina();
  let nuevoEstado: EstadoSolicitudOrtopedica = actual.estado;
  let motivoRechazo = actual.motivoRechazo || "";
  let fechaEntrega = actual.fechaEntrega || "";
  let fechaDevolucionPactada = actual.fechaDevolucionPactada || "";
  let fechaDevolucionReal = actual.fechaDevolucionReal || "";
  const notasAdmin =
    params.notasAdmin !== undefined ? String(params.notasAdmin).trim() : actual.notasAdmin || "";

  if (params.accion === "aprobar") {
    // Verificar stock disponible si todavía no ocupaba stock
    if (actual.estado !== "APROBADO" && actual.estado !== "ENTREGADO") {
      const elementos = await listarElementosOrtopedicos(false);
      const el = elementos.find((e) => e.id === actual.elementoId);
      if (el && (el.disponibles ?? 0) <= 0) {
        return {
          ok: false,
          error: `No hay stock disponible de "${el.nombre}" (stock total: ${el.stockTotal}, prestados/aprobados: ${el.prestados}).`,
        };
      }
    }
    nuevoEstado = "APROBADO";
    motivoRechazo = "";
    if (params.fechaDevolucionPactada) {
      fechaDevolucionPactada = params.fechaDevolucionPactada.trim();
    } else if (!fechaDevolucionPactada) {
      fechaDevolucionPactada = sumarDiasIso(hoyIso, 30);
    }
  } else if (params.accion === "rechazar") {
    nuevoEstado = "RECHAZADO";
    motivoRechazo = String(params.motivoRechazo || "").trim();
  } else if (params.accion === "entregar") {
    if (actual.estado !== "APROBADO" && actual.estado !== "ENTREGADO") {
      const elementos = await listarElementosOrtopedicos(false);
      const el = elementos.find((e) => e.id === actual.elementoId);
      if (el && (el.disponibles ?? 0) <= 0) {
        return {
          ok: false,
          error: `No hay stock disponible de "${el.nombre}" para entregar.`,
        };
      }
    }
    nuevoEstado = "ENTREGADO";
    motivoRechazo = "";
    fechaEntrega = (params.fechaEntrega || "").trim() || hoyIso;
    fechaDevolucionPactada =
      (params.fechaDevolucionPactada || "").trim() ||
      fechaDevolucionPactada ||
      sumarDiasIso(fechaEntrega, 30);
  } else if (params.accion === "devolver") {
    nuevoEstado = "DEVUELTO";
    fechaDevolucionReal = (params.fechaDevolucionReal || "").trim() || hoyIso;
  }

  const pool = getPool();
  if (pool) {
    try {
      const updated = await ejecutarConAutoHealPG(pool, async (p) => {
        const res = await p.query(
          `UPDATE "SolicitudBancoOrtopedico"
           SET "estado" = $1,
               "motivoRechazo" = $2,
               "fechaEntrega" = $3,
               "fechaDevolucionPactada" = $4,
               "fechaDevolucionReal" = $5,
               "notasAdmin" = $6,
               "updatedAt" = CURRENT_TIMESTAMP
           WHERE "id" = $7
           RETURNING *`,
          [
            nuevoEstado,
            motivoRechazo,
            fechaEntrega,
            fechaDevolucionPactada,
            fechaDevolucionReal,
            notasAdmin,
            actual.id,
          ]
        );
        return res.rows[0] as SolicitudBancoOrtopedicoItem;
      });
      return { ok: true, solicitud: updated };
    } catch (err: any) {
      console.error("[banco-ortopedico] Error actualizando solicitud en PG:", err);
      if (!esErrorConexionPG(err)) {
        return { ok: false, error: err?.message || "Error actualizando solicitud." };
      }
    }
  }

  const fb = leerFallbackDisco();
  const item = fb.solicitudes.find((s) => s.id === actual.id);
  if (!item) return { ok: false, error: "Solicitud no encontrada." };
  item.estado = nuevoEstado;
  item.motivoRechazo = motivoRechazo;
  item.fechaEntrega = fechaEntrega;
  item.fechaDevolucionPactada = fechaDevolucionPactada;
  item.fechaDevolucionReal = fechaDevolucionReal;
  item.notasAdmin = notasAdmin;
  item.updatedAt = new Date().toISOString();
  guardarFallbackDisco(fb);
  return { ok: true, solicitud: item };
}
