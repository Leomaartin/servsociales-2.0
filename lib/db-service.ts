import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { db } from "../prisma/db";
import { esSuperadminEmail } from "./auth";
import {
  hasDatabaseUrl,
  ensurePostgresSchemaReady,
  leerKvStorePG,
  escribirKvStorePG,
} from "./pg-aux";
import {
  store,
  type UsuarioItem,
  type RolUsuario,
  type TransporteItem,
  type ViajeDiarioItem,
  type OrdenItem,
  type UsuarioAdminItem,
  type ViajeRealizadoItem,
  type DireccionRapidaItem,
  type ViajeRecurrenteItem,
} from "./store";

// Almacén en memoria para registrar motivos de rechazo por ID de orden
export const motivosRechazoStore = new Map<number, string>();
// Almacén en memoria para registrar fecha de cada viaje diario
export const fechasViajesStore = new Map<number, string>();
// Almacén en memoria para registrar si un viaje es exclusivo (a demanda/especial)
export const exclusivosViajesStore = new Map<number, boolean>();
// Almacén en memoria para registrar si un viaje exclusivo se publica al público en /viajes
export const publicoWebViajesStore = new Map<number, boolean>();
// Almacén en memoria para garantizar que el correo de Gmail esté siempre asociado a la orden
export const gmailsPorOrdenStore = new Map<number, string>();
// Almacén en memoria para registrar si la orden viaja con acompañante (descuenta 2 lugares)
export const acompanantesStore = new Map<number, boolean>();
// Almacén en memoria para registrar cuando un usuario solicita el traslado para un familiar (otra persona)
export interface FamiliarOrdenData {
  esParaFamiliar: boolean;
  parentescoFamiliar?: string | null;
  solicitanteNombre?: string | null;
  solicitanteDni?: string | null;
  solicitanteNroUsuario?: string | null;
  solicitanteEmail?: string | null;
}
export const familiaresPorOrdenStore = new Map<number, FamiliarOrdenData>();
// Almacén en memoria para registrar la dirección exacta de retiro a domicilio (y coordenadas)
export const direccionesRetiroStore = new Map<
  number,
  { direccion: string; lat?: number | null; lng?: number | null }
>();
// Almacén en memoria para el orden personalizado de paradas fijado por el administrador
export const ordenParadasStore = new Map<number, number>();
// Almacén en memoria para registrar la secuencia exacta de IDs de órdenes por cada viaje
export const paradasOrdenadasPorViajeStore = new Map<number, number[]>();
// Almacén en memoria para registrar matrícula / patente de cada vehículo
export const matriculasStore = new Map<number, string>();
// Almacén en memoria para direcciones rápidas y destinos frecuentes guardados por link de Google Maps
export const direccionesRapidasStore = new Map<number, DireccionRapidaItem>();
// Almacén en memoria/disco para viajes diarios recurrentes por vehículo (fallback + sincronización)
export const viajesRecurrentesStore = new Map<number, ViajeRecurrenteItem>();
// Claves de viajes recurrentes eliminados manualmente para una fecha puntual ("transporteId_YYYY-MM-DD_HH:mm")
export const recurrentesOmitidosPorFechaStore = new Set<string>();

export const DIRECCIONES_RAPIDAS_DEFAULT: DireccionRapidaItem[] = [
  {
    id: 1,
    nombre: "Hospital de Pediatría Garrahan",
    direccion: "Combate de los Pozos 1881, Parque Patricios, CABA",
    mapsUrl: "https://www.google.com/maps/place/Hospital+de+Pediatr%C3%ADa+Garrahan/@-34.6308007,-58.3946764,17z",
    lat: -34.6308,
    lng: -58.3921,
    categoria: "Hospital Pediátrico",
    createdAt: "2026-01-01",
  },
  {
    id: 2,
    nombre: "Hospital de Clínicas José de San Martín",
    direccion: "Av. Córdoba 2351, Recoleta, CABA",
    mapsUrl: "https://www.google.com/maps/place/Hospital+de+Cl%C3%ADnicas+Jos%C3%A9+de+San+Mart%C3%ADn/@-34.5986,-58.4002,17z",
    lat: -34.5986,
    lng: -58.4002,
    categoria: "Hospital General",
    createdAt: "2026-01-01",
  },
  {
    id: 3,
    nombre: "FLENI Sede Escobar",
    direccion: "Ruta 9 Km 53, Belén de Escobar",
    mapsUrl: "https://www.google.com/maps/place/FLENI+Sede+Escobar/@-34.3772,-58.7581,17z",
    lat: -34.3772,
    lng: -58.7581,
    categoria: "Centro Neurológico / Rehabilitación",
    createdAt: "2026-01-01",
  },
  {
    id: 4,
    nombre: "Hospital Universitario Austral",
    direccion: "Av. Juan Domingo Perón 1500, Pilar",
    mapsUrl: "https://www.google.com/maps/place/Hospital+Universitario+Austral/@-34.4557,-58.8648,17z",
    lat: -34.4557,
    lng: -58.8648,
    categoria: "Hospital Privado / Alta Complejidad",
    createdAt: "2026-01-01",
  },
  {
    id: 5,
    nombre: "Hospital Italiano de Buenos Aires",
    direccion: "Tte. Gral. Juan Domingo Perón 4190, Almagro, CABA",
    mapsUrl: "https://www.google.com/maps/place/Hospital+Italiano+de+Buenos+Aires/@-34.6062,-58.4243,17z",
    lat: -34.6062,
    lng: -58.4243,
    categoria: "Hospital de Alta Complejidad",
    createdAt: "2026-01-01",
  },
  {
    id: 6,
    nombre: "Sanatorio Finochietto",
    direccion: "Av. Córdoba 2674, Balvanera, CABA",
    mapsUrl: "https://www.google.com/maps/place/Sanatorio+Finochietto/@-34.5989,-58.4042,17z",
    lat: -34.5989,
    lng: -58.4042,
    categoria: "Sanatorio Privado",
    createdAt: "2026-01-01",
  },
  {
    id: 7,
    nombre: "Hospital de Niños Sor María Ludovica",
    direccion: "Calle 14 1631, La Plata",
    mapsUrl: "https://www.google.com/maps/place/Hospital+de+Ni%C3%B1os+Sor+Mar%C3%ADa+Ludovica/@-34.9272,-57.9405,17z",
    lat: -34.9272,
    lng: -57.9405,
    categoria: "Hospital Pediátrico",
    createdAt: "2026-01-01",
  },
  {
    id: 8,
    nombre: "Hospital Zonal Virgen del Carmen",
    direccion: "Félix Pagola 150, Zárate",
    mapsUrl: "https://www.google.com/maps/place/Hospital+Zonal+Virgen+del+Carmen/@-34.1036,-59.0195,17z",
    lat: -34.1036,
    lng: -59.0195,
    categoria: "Hospital Zonal Zárate",
    createdAt: "2026-01-01",
  },
];

// Exportar utilidades geodésicas y ordenamiento compartido
export {
  COOPERATIVA_ZARATE,
  calcularDistanciaKm,
  ordenarOrdenesPorDistancia,
} from "./geo-utils";

export async function reordenarParadasViaje(
  viajeId: number,
  ordenIdsOrdenadas: number[]
): Promise<{ ok: boolean; error?: string }> {
  const vid = Number(viajeId);
  const cleanIds = ordenIdsOrdenadas.map(Number);
  paradasOrdenadasPorViajeStore.set(vid, cleanIds);
  cleanIds.forEach((id, idx) => {
    ordenParadasStore.set(id, idx + 1);
  });
  await persistirStoresCompletos();
  return { ok: true };
}
// Normalizar DNI removiendo puntos, espacios y guiones para comparaciones consistentes
export function normalizarDni(dni?: string | null): string {
  if (!dni) return "";
  return String(dni).replace(/\D/g, "").trim();
}

// Determina de forma estricta si una cuenta fue registrada con Google OAuth (nunca si tiene contraseña propia)
export function esCuentaGoogle(u?: {
  passwordHash?: string | null;
  googleId?: string | null;
  gmail?: string | null;
} | null): boolean {
  if (!u) return false;
  if (u.passwordHash) return false;
  if (u.googleId && !u.googleId.startsWith("usr_")) return true;
  return Boolean(u.gmail && u.gmail.includes("@"));
}

// Almacén en memoria para registrar usuarios con credenciales (DNI y contraseña bcrypt)
export const usuariosCredencialesStore = new Map<
  string,
  {
    id: number;
    nombre: string;
    dni?: string;
    nroUsuario: string;
    passwordHash: string;
    gmail: string;
    foto?: string | null;
    createdAt: string;
  }
>();

export interface PerfilUsuarioData {
  id?: number;
  nombre?: string;
  dni?: string;
  telefono?: string;
  nroUsuario?: string;
  foto?: string;
  gmail?: string;
  direccion?: string;
  latRetiro?: number | null;
  lngRetiro?: number | null;
}

// Almacén en disco para perfiles extendidos (DNI, teléfono, foto, etc.)
export const perfilesUsuariosStore = new Map<string, PerfilUsuarioData>();

const CACHE_FILE = path.join(process.cwd(), "lib", ".stores-cache.json");
const KV_STORES_KEY = "stores_cache_v1";

function aplicarStoresDesdeObjeto(data: any) {
  if (!data || typeof data !== "object") return;
  if (data.acompanantes) {
    Object.entries(data.acompanantes).forEach(([k, v]) => {
      acompanantesStore.set(Number(k), Boolean(v));
    });
  }
  if (data.familiaresPorOrden) {
    Object.entries(data.familiaresPorOrden).forEach(([k, v]: [string, any]) => {
      if (v && typeof v === "object") {
        familiaresPorOrdenStore.set(Number(k), {
          esParaFamiliar: Boolean(v.esParaFamiliar),
          parentescoFamiliar: v.parentescoFamiliar ? String(v.parentescoFamiliar) : null,
          solicitanteNombre: v.solicitanteNombre ? String(v.solicitanteNombre) : null,
          solicitanteDni: v.solicitanteDni ? String(v.solicitanteDni) : null,
          solicitanteNroUsuario: v.solicitanteNroUsuario ? String(v.solicitanteNroUsuario) : null,
          solicitanteEmail: v.solicitanteEmail ? String(v.solicitanteEmail) : null,
        });
      }
    });
  }
  if (data.gmails) {
    Object.entries(data.gmails).forEach(([k, v]) => {
      gmailsPorOrdenStore.set(Number(k), String(v));
    });
  }
  if (data.motivos) {
    Object.entries(data.motivos).forEach(([k, v]) => {
      motivosRechazoStore.set(Number(k), String(v));
    });
  }
  if (data.fechasViajes) {
    Object.entries(data.fechasViajes).forEach(([k, v]) => {
      fechasViajesStore.set(Number(k), String(v));
    });
  }
  if (data.exclusivosViajes) {
    Object.entries(data.exclusivosViajes).forEach(([k, v]) => {
      exclusivosViajesStore.set(Number(k), Boolean(v));
    });
  }
  if (data.publicoWebViajes) {
    Object.entries(data.publicoWebViajes).forEach(([k, v]) => {
      publicoWebViajesStore.set(Number(k), Boolean(v));
    });
  }
  if (data.usuariosCredenciales) {
    Object.entries(data.usuariosCredenciales).forEach(([k, v]: [string, any]) => {
      usuariosCredencialesStore.set(k.toLowerCase(), v);
    });
  }
  if (data.direccionesRetiro) {
    Object.entries(data.direccionesRetiro).forEach(([k, v]: [string, any]) => {
      direccionesRetiroStore.set(Number(k), v);
    });
  }
  if (data.ordenParadas) {
    Object.entries(data.ordenParadas).forEach(([k, v]) => {
      ordenParadasStore.set(Number(k), Number(v));
    });
  }
  if (data.paradasPorViaje) {
    Object.entries(data.paradasPorViaje).forEach(([k, v]: [string, any]) => {
      if (Array.isArray(v)) {
        paradasOrdenadasPorViajeStore.set(Number(k), v.map(Number));
      }
    });
  }
  if (data.matriculas) {
    Object.entries(data.matriculas).forEach(([k, v]) => {
      matriculasStore.set(Number(k), String(v));
    });
  }
  if (data.perfilesUsuarios) {
    Object.entries(data.perfilesUsuarios).forEach(([k, v]: [string, any]) => {
      perfilesUsuariosStore.set(k.toLowerCase(), v);
    });
  }
  if (data.viajesRecurrentes) {
    viajesRecurrentesStore.clear();
    Object.entries(data.viajesRecurrentes).forEach(([k, v]: [string, any]) => {
      viajesRecurrentesStore.set(Number(k), v);
    });
  }
  if (Array.isArray(data.recurrentesOmitidos)) {
    recurrentesOmitidosPorFechaStore.clear();
    data.recurrentesOmitidos.forEach((key: string) => {
      recurrentesOmitidosPorFechaStore.add(String(key));
    });
  }
  if (data.direccionesRapidas != null) {
    direccionesRapidasStore.clear();
    Object.entries(data.direccionesRapidas).forEach(([k, v]: [string, any]) => {
      direccionesRapidasStore.set(Number(k), v);
    });
  } else if (!data.direccionesRapidasInicializadas && direccionesRapidasStore.size === 0) {
    DIRECCIONES_RAPIDAS_DEFAULT.forEach((d) => direccionesRapidasStore.set(d.id, d));
  }
}

function serializarStoresObjeto() {
  return {
    acompanantes: Object.fromEntries(acompanantesStore.entries()),
    familiaresPorOrden: Object.fromEntries(familiaresPorOrdenStore.entries()),
    gmails: Object.fromEntries(gmailsPorOrdenStore.entries()),
    motivos: Object.fromEntries(motivosRechazoStore.entries()),
    fechasViajes: Object.fromEntries(fechasViajesStore.entries()),
    exclusivosViajes: Object.fromEntries(exclusivosViajesStore.entries()),
    publicoWebViajes: Object.fromEntries(publicoWebViajesStore.entries()),
    usuariosCredenciales: Object.fromEntries(usuariosCredencialesStore.entries()),
    direccionesRetiro: Object.fromEntries(direccionesRetiroStore.entries()),
    ordenParadas: Object.fromEntries(ordenParadasStore.entries()),
    paradasPorViaje: Object.fromEntries(paradasOrdenadasPorViajeStore.entries()),
    perfilesUsuarios: Object.fromEntries(perfilesUsuariosStore.entries()),
    matriculas: Object.fromEntries(matriculasStore.entries()),
    direccionesRapidas: Object.fromEntries(direccionesRapidasStore.entries()),
    viajesRecurrentes: Object.fromEntries(viajesRecurrentesStore.entries()),
    recurrentesOmitidos: Array.from(recurrentesOmitidosPorFechaStore.values()).slice(-1000),
    direccionesRapidasInicializadas: true,
  };
}

export function cargarStoresDesdeDisco() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const data = JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
      aplicarStoresDesdeObjeto(data);
    } else if (direccionesRapidasStore.size === 0) {
      DIRECCIONES_RAPIDAS_DEFAULT.forEach((d) => direccionesRapidasStore.set(d.id, d));
    }
  } catch { }
}

export async function cargarStoresDesdePostgres(): Promise<void> {
  cargarStoresDesdeDisco();
  if (!hasDatabaseUrl()) return;
  try {
    const raw = await leerKvStorePG(KV_STORES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      aplicarStoresDesdeObjeto(parsed);
    }
  } catch (err) {
    console.error("[cargarStoresDesdePostgres] Error hidratando stores:", err);
  }
}

export function guardarStoresEnDisco() {
  const payloadStr = JSON.stringify(serializarStoresObjeto(), null, 2);
  try {
    const dir = path.dirname(CACHE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CACHE_FILE, payloadStr, "utf-8");
  } catch { }
  if (hasDatabaseUrl()) {
    void escribirKvStorePG(KV_STORES_KEY, payloadStr);
  }
}

export async function persistirStoresCompletos(): Promise<void> {
  const payloadStr = JSON.stringify(serializarStoresObjeto(), null, 2);
  try {
    const dir = path.dirname(CACHE_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(CACHE_FILE, payloadStr, "utf-8");
  } catch { }
  if (hasDatabaseUrl()) {
    await escribirKvStorePG(KV_STORES_KEY, payloadStr);
  }
}

export function obtenerDireccionesRapidasDB(): DireccionRapidaItem[] {
  cargarStoresDesdeDisco();
  return Array.from(direccionesRapidasStore.values()).sort((a, b) => a.id - b.id);
}

export async function obtenerDireccionesRapidasAsyncDB(): Promise<DireccionRapidaItem[]> {
  await cargarStoresDesdePostgres();
  return Array.from(direccionesRapidasStore.values()).sort((a, b) => a.id - b.id);
}

export function restaurarDireccionesRapidasDefaultDB(): DireccionRapidaItem[] {
  direccionesRapidasStore.clear();
  DIRECCIONES_RAPIDAS_DEFAULT.forEach((d) => direccionesRapidasStore.set(d.id, d));
  guardarStoresEnDisco();
  return Array.from(direccionesRapidasStore.values()).sort((a, b) => a.id - b.id);
}

export async function restaurarDireccionesRapidasDefaultAsyncDB(): Promise<DireccionRapidaItem[]> {
  await cargarStoresDesdePostgres();
  direccionesRapidasStore.clear();
  DIRECCIONES_RAPIDAS_DEFAULT.forEach((d) => direccionesRapidasStore.set(d.id, d));
  await persistirStoresCompletos();
  return Array.from(direccionesRapidasStore.values()).sort((a, b) => a.id - b.id);
}

export function crearDireccionRapidaDB(input: {
  nombre: string;
  direccion?: string;
  mapsUrl: string;
  lat: number;
  lng: number;
  categoria?: string;
}): DireccionRapidaItem {
  cargarStoresDesdeDisco();
  const nextId =
    direccionesRapidasStore.size > 0
      ? Math.max(...Array.from(direccionesRapidasStore.keys())) + 1
      : 1;

  const nueva: DireccionRapidaItem = {
    id: nextId,
    nombre: input.nombre.trim(),
    direccion: input.direccion?.trim() || undefined,
    mapsUrl: input.mapsUrl.trim(),
    lat: Number(input.lat),
    lng: Number(input.lng),
    categoria: input.categoria?.trim() || "Punto Guardado",
    createdAt: new Date().toISOString().slice(0, 10),
  };

  direccionesRapidasStore.set(nextId, nueva);
  guardarStoresEnDisco();
  return nueva;
}

export async function crearDireccionRapidaAsyncDB(input: {
  nombre: string;
  direccion?: string;
  mapsUrl: string;
  lat: number;
  lng: number;
  categoria?: string;
}): Promise<DireccionRapidaItem> {
  await cargarStoresDesdePostgres();
  const nextId =
    direccionesRapidasStore.size > 0
      ? Math.max(...Array.from(direccionesRapidasStore.keys())) + 1
      : 1;

  const nueva: DireccionRapidaItem = {
    id: nextId,
    nombre: input.nombre.trim(),
    direccion: input.direccion?.trim() || undefined,
    mapsUrl: input.mapsUrl.trim(),
    lat: Number(input.lat),
    lng: Number(input.lng),
    categoria: input.categoria?.trim() || "Punto Guardado",
    createdAt: new Date().toISOString().slice(0, 10),
  };

  direccionesRapidasStore.set(nextId, nueva);
  await persistirStoresCompletos();
  return nueva;
}

export function eliminarDireccionRapidaDB(id: number): boolean {
  cargarStoresDesdeDisco();
  const res = direccionesRapidasStore.delete(Number(id));
  if (res) {
    guardarStoresEnDisco();
  }
  return res;
}

export async function eliminarDireccionRapidaAsyncDB(id: number): Promise<boolean> {
  await cargarStoresDesdePostgres();
  const res = direccionesRapidasStore.delete(Number(id));
  if (res) {
    await persistirStoresCompletos();
  }
  return res;
}

cargarStoresDesdeDisco();

export function obtenerFechaLocalActual(): string {
  return obtenerFechaArgentinaConOffset(0).fechaStr;
}

export function obtenerHoraLocalActual(): string {
  const { minutosActuales } = obtenerFechaArgentinaConOffset(0);
  const hh = String(Math.floor(minutosActuales / 60)).padStart(2, "0");
  const mm = String(minutosActuales % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

let autoFinalizandoMutex = false;
let autoCancelandoMutex = false;
let ultimoAutoClean = 0;
let ultimaFechaAutoClean = "";
const CLEANUP_THROTTLE_MS = 15000; // Limpieza automática cada 15 segundos como máximo (y al instante si cambia de día)
let ultimoErrorPostgres: string | null = null;
const diagnosticoPorReglaMap = new Map<number, string>();

function parseMetadataDestinoViaje(
  rawDestino: string | null | undefined,
  viajeId: number,
  fallbackFecha: string
): {
  destinoLimpio: string;
  fecha: string;
  esExclusivo: boolean;
  publicoEnWeb: boolean;
} {
  const txt = rawDestino || "";
  const matchFecha = txt.match(/\[FECHA:(\d{4}-\d{2}-\d{2})\]/);
  const fecha = matchFecha ? matchFecha[1] : (fechasViajesStore.get(viajeId) || fallbackFecha);
  const matchExclusivo = txt.includes("[EXCLUSIVO]");
  const esExclusivo = Boolean(matchExclusivo || exclusivosViajesStore.get(viajeId));
  const matchPublicoWeb = txt.includes("[PUBLICO_WEB]");
  const publicoEnWeb = !esExclusivo
    ? true
    : publicoWebViajesStore.has(viajeId)
      ? Boolean(publicoWebViajesStore.get(viajeId))
      : Boolean(matchPublicoWeb);
  const destinoLimpio = txt
    .replace(/\s*\[FECHA:\d{4}-\d{2}-\d{2}\]/g, "")
    .replace(/\s*\[EXCLUSIVO\]/g, "")
    .replace(/\s*\[PUBLICO_WEB\]/g, "")
    .trim();
  return { destinoLimpio, fecha, esExclusivo, publicoEnWeb };
}

/**
 * Finaliza automáticamente los viajes cuya fecha y hora de salida ya llegaron o transcurrieron:
 * - Los archiva como realizados en ViajeRealizado (con sus pasajeros confirmados).
 * - Descarta y rechaza automáticamente las solicitudes pendientes que esperaban dicho viaje.
 * - Elimina el viaje de la lista de viajes activos del día para que no aparezca más en solicitar viaje.
 */
export async function autoFinalizarViajesVencidosDB(): Promise<{
  finalizados: number;
  registros: ViajeRealizadoItem[];
}> {
  if (autoFinalizandoMutex) {
    return { finalizados: 0, registros: [] };
  }
  autoFinalizandoMutex = true;

  try {
    const hoyStr = obtenerFechaLocalActual();
    const horaActual = obtenerHoraLocalActual();

    let viajesDiarios: ViajeDiarioItem[] = [];
    try {
      const raw = await db.orm.public.ViajeDiario.all();
      viajesDiarios = raw.map((v) => {
        const meta = parseMetadataDestinoViaje(v.destino, Number(v.id), hoyStr);
        return {
          ...v,
          destino: meta.destinoLimpio,
          fecha: (v as any).fecha || meta.fecha,
          esExclusivo: Boolean((v as any).esExclusivo || meta.esExclusivo),
          publicoEnWeb: meta.publicoEnWeb,
        };
      });
    } catch {
      viajesDiarios = store.viajesDiarios.map((v) => {
        const meta = parseMetadataDestinoViaje(v.destino, Number(v.id), hoyStr);
        return {
          ...v,
          destino: meta.destinoLimpio,
          fecha: v.fecha || meta.fecha,
        };
      });
    }

    const viajesAVencer = viajesDiarios.filter((v) => {
      const fViaje = v.fecha || hoyStr;
      // Si la fecha del viaje ya es pasada (días anteriores a hoy)
      if (fViaje < hoyStr) return true;
      // Si la fecha es hoy, concluir automáticamente si la hora de salida (hora de inicio) ya llegó o pasó
      if (fViaje === hoyStr && v.horaSalida) {
        const s = parseHoraEnMinutos(v.horaSalida);
        const actual = parseHoraEnMinutos(horaActual);
        if (actual >= s) {
          return true;
        }
      }
      return false;
    });

    const registros: ViajeRealizadoItem[] = [];
    for (const v of viajesAVencer) {
      try {
        const res = await marcarViajeComoRealizadoDB(v.id);
        if (res.ok && res.registro) {
          registros.push(res.registro);
        }
      } catch (e) {
        console.error(`Error auto-finalizando viaje vencido #${v.id}:`, e);
      }
    }

    return { finalizados: registros.length, registros };
  } finally {
    autoFinalizandoMutex = false;
  }
}

/**
 * Cancela automáticamente solicitudes pendientes cuya fecha y horario de viaje ya pasaron,
 * o solicitudes pendientes de asignación de viajes que ya concluyeron o no existen.
 */
export async function cancelarSolicitudesVencidasDB(): Promise<{ canceladas: number }> {
  if (autoCancelandoMutex) {
    return { canceladas: 0 };
  }
  autoCancelandoMutex = true;

  try {
    const hoyStr = obtenerFechaLocalActual();
    const horaActual = obtenerHoraLocalActual();

    let ordenes: OrdenItem[] = [];
    let viajesDiarios: ViajeDiarioItem[] = [];

    try {
      ordenes = await db.orm.public.Orden.all();
      viajesDiarios = await db.orm.public.ViajeDiario.all();
    } catch {
      ordenes = store.ordenes;
      viajesDiarios = store.viajesDiarios;
    }

    const viajesValidosIds = new Set(viajesDiarios.map((v) => v.id));
    let countCanceladas = 0;

    for (const o of ordenes) {
      if (o.estado !== "PENDIENTE") continue;

      let yaPaso = false;

      // Caso 1: Tiene viaje diario asignado, pero ese viaje ya no existe (ej. fue concluido o eliminado)
      if (o.viajeDiarioId && !viajesValidosIds.has(o.viajeDiarioId)) {
        yaPaso = true;
      }

      // Caso 2: Fecha solicitada es anterior al día de hoy
      if (o.fecha && o.fecha < hoyStr) {
        yaPaso = true;
      }

      // Caso 3: Fecha es hoy, pero el horario de salida ya transcurrió (el viaje ya partió)
      if (o.fecha && o.fecha === hoyStr && o.horaSalida && o.horaSalida <= horaActual) {
        yaPaso = true;
      }

      if (yaPaso) {
        countCanceladas++;
        const motivoAuto =
          "Cancelada automáticamente: la fecha y horario del traslado solicitado ya pasaron.";
        motivosRechazoStore.set(o.id, motivoAuto);

        try {
          await db.orm.public.Orden.where({ id: o.id }).delete();
        } catch {
          // En fallback memoria
        }

        motivosRechazoStore.delete(o.id);
        gmailsPorOrdenStore.delete(o.id);
        acompanantesStore.delete(o.id);

        store.ordenes = store.ordenes.filter((item) => item.id !== o.id);
      }
    }

    return { canceladas: countCanceladas };
  } finally {
    autoCancelandoMutex = false;
  }
}

export async function obtenerEstadoGeneral(options?: {
  sinAutoFinalizar?: boolean;
  forzarGeneracionRecurrentes?: boolean;
}): Promise<{
  usuarios: UsuarioItem[];
  transportes: TransporteItem[];
  viajesDiarios: ViajeDiarioItem[];
  ordenes: OrdenItem[];
  usuariosAdmin: UsuarioAdminItem[];
  viajesRealizados: ViajeRealizadoItem[];
  direccionesRapidas: DireccionRapidaItem[];
  viajesRecurrentes: ViajeRecurrenteItem[];
  diagnosticoSistema?: {
    dbError: string | null;
    recurrentesDetalle: Record<number, string>;
  };
}> {
  // Sincronizar siempre el esquema y los stores persistidos desde PostgreSQL/disco
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();

  const hoyStr = obtenerFechaLocalActual();

  // Ejecutar auto-limpieza periódica (o inmediata si cambió el día calendario) y generación móvil a 15 días
  if (!options?.sinAutoFinalizar) {
    const ahoraMs = Date.now();
    const cambioDeDia = ultimaFechaAutoClean !== hoyStr;
    if (cambioDeDia || ahoraMs - ultimoAutoClean > CLEANUP_THROTTLE_MS) {
      ultimoAutoClean = ahoraMs;
      ultimaFechaAutoClean = hoyStr;
      // Depurar omisiones manuales de días ya pasados (< hoyStr)
      for (const clave of Array.from(recurrentesOmitidosPorFechaStore)) {
        const matchF = clave.match(/_(\d{4}-\d{2}-\d{2})_/);
        if (matchF && matchF[1] < hoyStr) {
          recurrentesOmitidosPorFechaStore.delete(clave);
        }
      }
      await autoFinalizarViajesVencidosDB().catch(() => { });
      await cancelarSolicitudesVencidasDB().catch(() => { });
      await limpiarOrdenesProcesadasDB().catch(() => { });
      await generarViajesRecurrentesDelDiaDB().catch(() => { });
    } else if (options?.forzarGeneracionRecurrentes) {
      await generarViajesRecurrentesDelDiaDB().catch(() => { });
    }
  }

  try {
    ultimoErrorPostgres = null;
    let transportes = await db.orm.public.Transporte.orderBy((t) => t.id.asc()).all();

    if (transportes.length === 0) {
      await db.orm.public.Transporte.create({ tipo: "Remis", lugaresDisp: 4 });
      await db.orm.public.Transporte.create({ tipo: "Trafic", lugaresDisp: 15 });
      transportes = await db.orm.public.Transporte.orderBy((t) => t.id.asc()).all();
    }

    const emailAdminInicial = (process.env.ADMIN_INITIAL_EMAIL || "admin@gmail.com").toLowerCase().trim();
    let usuariosRaw = await db.orm.public.Usuario.orderBy((u) => u.id.asc()).all();

    // Si la tabla Usuario está vacía o no tiene el superadmin inicial, crearlo o actualizarlo
    if (
      usuariosRaw.length === 0 ||
      !usuariosRaw.some(
        (u) =>
          (u as any).rol === "super" ||
          (u.gmail || "").toLowerCase().trim() === emailAdminInicial
      )
    ) {
      const superExistente = usuariosRaw.find(
        (u) => (u.gmail || "").toLowerCase().trim() === emailAdminInicial
      );
      if (superExistente) {
        await db.orm.public.Usuario.where({ id: superExistente.id }).update({
          rol: "super",
        });
      } else {
        await db.orm.public.Usuario.create({
          nombre: "Super Administrador",
          gmail: emailAdminInicial,
          nroUsuario: "admin",
          rol: "super",
        });
      }
      usuariosRaw = await db.orm.public.Usuario.orderBy((u) => u.id.asc()).all();
    }

    const usuarios: UsuarioItem[] = usuariosRaw.map((u: any) => {
      const uGmail = (u.gmail || "").trim();
      const rolRaw = typeof u.rol === "string" ? u.rol.trim().toLowerCase() : "";
      const rol: RolUsuario =
        rolRaw === "super" || rolRaw === "admin" || rolRaw === "medico" || rolRaw === "comun"
          ? (rolRaw as RolUsuario)
          : uGmail.toLowerCase() === emailAdminInicial
            ? "super"
            : "comun";
      const esSuper = rol === "super";
      const esAdmin = rol === "admin" || esSuper;
      const esMedico = rol === "medico";
      return {
        id: u.id,
        nombre: u.nombre,
        gmail: uGmail,
        nroUsuario: u.nroUsuario || null,
        dni: u.dni || null,
        telefono: u.telefono || null,
        direccion: u.direccion || null,
        latRetiro: u.latRetiro ?? null,
        lngRetiro: u.lngRetiro ?? null,
        foto: u.foto || null,
        passwordHash: u.passwordHash || null,
        googleId: u.googleId || null,
        rol,
        esMedico,
        esAdmin,
        esSuperadmin: esSuper,
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      };
    });

    const usuariosAdmin: UsuarioAdminItem[] = usuarios
      .filter((u) => u.esAdmin)
      .map((u) => ({ id: u.id, gmail: u.gmail || "" }));
    const viajesRaw = await db.orm.public.ViajeDiario.orderBy((v) => v.id.asc()).all();
    let huboCambioFecha = false;
    const viajesDiarios: ViajeDiarioItem[] = viajesRaw.map((v) => {
      const vid = Number(v.id);
      const meta = parseMetadataDestinoViaje(v.destino, vid, hoyStr);
      const fechaV = (v as any).fecha || meta.fecha;
      const esExcl = Boolean((v as any).esExclusivo || meta.esExclusivo);
      const esPublico = !esExcl
        ? true
        : publicoWebViajesStore.has(vid)
          ? Boolean(publicoWebViajesStore.get(vid))
          : Boolean((v as any).publicoEnWeb || meta.publicoEnWeb);
      const destinoLimpio = meta.destinoLimpio;

      if (!fechasViajesStore.has(vid) || fechasViajesStore.get(vid) !== fechaV) {
        fechasViajesStore.set(vid, fechaV);
        huboCambioFecha = true;
      }
      if (esExcl && !exclusivosViajesStore.get(vid)) {
        exclusivosViajesStore.set(vid, true);
        huboCambioFecha = true;
      }
      if (esExcl && !publicoWebViajesStore.has(vid)) {
        publicoWebViajesStore.set(vid, esPublico);
        huboCambioFecha = true;
      }

      return {
        ...v,
        destino: destinoLimpio,
        fecha: fechaV,
        esExclusivo: esExcl,
        publicoEnWeb: esPublico,
        paradasOrdenadas: paradasOrdenadasPorViajeStore.get(vid) || null,
      };
    });

    if (huboCambioFecha) {
      await persistirStoresCompletos();
    }

    const ordenesRaw = await db.orm.public.Orden.orderBy((o) => o.id.asc()).all();
    const usuarioMap = new Map(usuarios.map((u) => [u.id, u.gmail]));
    const usuarioObjMap = new Map(usuarios.map((u) => [u.id, u]));
    let huboCambioAcomp = false;

    // Sincronización bidireccional con PostgreSQL para el acompañante:
    // Si la orden tiene [ACOMP] en la base de datos o en el store, aseguramos ambos
    for (const o of ordenesRaw) {
      const oid = Number(o.id);
      const motivoRaw = String(o.motivo || "");
      const tieneEnStore = Boolean(acompanantesStore.get(oid));
      const tieneEnTag = motivoRaw.includes("[ACOMP]");

      if (tieneEnStore && !tieneEnTag) {
        try {
          await db.orm.public.Orden.where({ id: oid }).update({
            motivo: `${motivoRaw} [ACOMP]`.trim(),
          });
        } catch { }
      } else if (tieneEnTag && !tieneEnStore) {
        acompanantesStore.set(oid, true);
        huboCambioAcomp = true;
      }
    }

    if (huboCambioAcomp) {
      guardarStoresEnDisco();
    }

    const ordenes: OrdenItem[] = ordenesRaw.map((o) => {
      const oid = Number(o.id);
      const motivoRaw = String(o.motivo || "");
      const tieneAcomp = Boolean(
        (o as any).acompanante ||
        motivoRaw.includes("[ACOMP]") ||
        acompanantesStore.get(oid)
      );
      const motivoLimpio = motivoRaw.replace(/\s*\[ACOMP\]/g, "").trim();

      const dirInfo = direccionesRetiroStore.get(oid);
      const ordenSeq = ordenParadasStore.get(oid);
      const famInfo = familiaresPorOrdenStore.get(oid);
      const userTitular = o.usuarioId ? usuarioObjMap.get(o.usuarioId) : undefined;
      const esParaFamiliar = Boolean(famInfo?.esParaFamiliar || (o as any).esParaFamiliar);

      return {
        ...o,
        motivo: motivoLimpio,
        gmail:
          (o as any).gmail ||
          gmailsPorOrdenStore.get(oid) ||
          (o.usuarioId ? usuarioMap.get(o.usuarioId) : undefined),
        motivoRechazo: motivosRechazoStore.get(oid) || undefined,
        acompanante: tieneAcomp,
        cantidadLugares: tieneAcomp ? 2 : 1,
        direccionRetiro: dirInfo?.direccion || (o as any).direccionRetiro || undefined,
        latRetiro: dirInfo?.lat ?? (o as any).latRetiro ?? undefined,
        lngRetiro: dirInfo?.lng ?? (o as any).lngRetiro ?? undefined,
        ordenParada: ordenSeq ?? (o as any).ordenParada ?? undefined,
        esParaFamiliar,
        parentescoFamiliar: famInfo?.parentescoFamiliar || (o as any).parentescoFamiliar || null,
        solicitanteNombre:
          famInfo?.solicitanteNombre ||
          (o as any).solicitanteNombre ||
          (esParaFamiliar && userTitular ? userTitular.nombre : null),
        solicitanteDni:
          famInfo?.solicitanteDni ||
          (o as any).solicitanteDni ||
          (esParaFamiliar && userTitular ? userTitular.dni || null : null),
        solicitanteNroUsuario:
          famInfo?.solicitanteNroUsuario ||
          (o as any).solicitanteNroUsuario ||
          (esParaFamiliar && userTitular ? userTitular.nroUsuario || null : null),
        solicitanteEmail:
          famInfo?.solicitanteEmail ||
          (o as any).solicitanteEmail ||
          (esParaFamiliar && userTitular ? userTitular.gmail || null : null),
      };
    });

    let viajesRealizados: ViajeRealizadoItem[] = [];
    try {
      viajesRealizados = await db.orm.public.ViajeRealizado.orderBy((vr) => vr.id.desc()).all();
    } catch {
      viajesRealizados = store.viajesRealizados || [];
    }

    const viajesRecurrentes = await obtenerViajesRecurrentesDB();

    // Fusionar usuarios registrados con credenciales (bcrypt)
    const usuariosMap = new Map<number, UsuarioItem>(usuarios.map((u) => [u.id, u as UsuarioItem]));
    for (const cred of usuariosCredencialesStore.values()) {
      if (!usuariosMap.has(cred.id)) {
        usuariosMap.set(cred.id, {
          id: cred.id,
          nombre: cred.nombre,
          gmail: cred.gmail,
          nroUsuario: cred.nroUsuario,
          passwordHash: cred.passwordHash,
          foto: cred.foto || null,
          googleId: null,
          esAdmin: false,
        });
      } else {
        const u = usuariosMap.get(cred.id)!;
        u.nroUsuario = cred.nroUsuario;
        u.passwordHash = cred.passwordHash;
      }
    }
    const usuariosCompletos = Array.from(usuariosMap.values());

    return {
      usuarios: usuariosCompletos,
      transportes: (transportes || []).map((t) => ({
        ...t,
        matricula: matriculasStore.get(t.id) || (t as any).matricula || null,
      })),
      viajesDiarios,
      ordenes,
      usuariosAdmin,
      viajesRealizados,
      direccionesRapidas: obtenerDireccionesRapidasDB(),
      viajesRecurrentes,
      diagnosticoSistema: {
        dbError: ultimoErrorPostgres,
        recurrentesDetalle: Object.fromEntries(diagnosticoPorReglaMap.entries()),
      },
    };
  } catch (dbErr: any) {
    ultimoErrorPostgres = dbErr?.message || String(dbErr) || "Error de conexión a PostgreSQL";
    console.error("[DB] Error leyendo PostgreSQL en obtenerEstadoGeneral (usando fallback en memoria):", dbErr);
    const usuarioMap = new Map(store.usuarios.map((u) => [u.id, u.gmail]));
    const usuarioObjMap = new Map(store.usuarios.map((u) => [u.id, u]));
    const viajesDiarios: ViajeDiarioItem[] = store.viajesDiarios.map((v) => {
      const vid = Number(v.id);
      const matchFecha = (v.destino || "").match(/\[FECHA:(\d{4}-\d{2}-\d{2})\]/);
      const fechaV = v.fecha || (matchFecha ? matchFecha[1] : (fechasViajesStore.get(vid) || hoyStr));
      const matchExclusivo = (v.destino || "").includes("[EXCLUSIVO]");
      const esExcl = Boolean(v.esExclusivo || matchExclusivo || exclusivosViajesStore.get(vid));
      const matchPublicoWeb = (v.destino || "").includes("[PUBLICO_WEB]");
      const esPublico = !esExcl
        ? true
        : publicoWebViajesStore.has(vid)
          ? Boolean(publicoWebViajesStore.get(vid))
          : Boolean(v.publicoEnWeb || matchPublicoWeb);
      const destinoLimpio = (v.destino || "")
        .replace(/\s*\[FECHA:\d{4}-\d{2}-\d{2}\]/g, "")
        .replace(/\s*\[EXCLUSIVO\]/g, "")
        .replace(/\s*\[PUBLICO_WEB\]/g, "")
        .trim();
      return {
        ...v,
        destino: destinoLimpio,
        fecha: fechaV,
        esExclusivo: esExcl,
        publicoEnWeb: esPublico,
        paradasOrdenadas: paradasOrdenadasPorViajeStore.get(vid) || null,
      };
    });
    const ordenes: OrdenItem[] = store.ordenes.map((o) => {
      const oid = Number(o.id);
      const motivoRaw = String(o.motivo || "");
      const tieneAcomp = Boolean(
        o.acompanante ||
        motivoRaw.includes("[ACOMP]") ||
        acompanantesStore.get(oid)
      );
      const motivoLimpio = motivoRaw.replace(/\s*\[ACOMP\]/g, "").trim();
      const dirInfo = direccionesRetiroStore.get(oid);
      const ordenSeq = ordenParadasStore.get(oid);
      const famInfo = familiaresPorOrdenStore.get(oid);
      const userTitular = o.usuarioId ? usuarioObjMap.get(o.usuarioId) : undefined;
      const esParaFamiliar = Boolean(famInfo?.esParaFamiliar || o.esParaFamiliar);
      return {
        ...o,
        motivo: motivoLimpio,
        gmail:
          o.gmail ||
          gmailsPorOrdenStore.get(oid) ||
          (o.usuarioId ? usuarioMap.get(o.usuarioId) : undefined),
        motivoRechazo: o.motivoRechazo || motivosRechazoStore.get(oid) || undefined,
        acompanante: tieneAcomp,
        cantidadLugares: tieneAcomp ? 2 : 1,
        direccionRetiro: dirInfo?.direccion || o.direccionRetiro || undefined,
        latRetiro: dirInfo?.lat ?? o.latRetiro ?? undefined,
        lngRetiro: dirInfo?.lng ?? o.lngRetiro ?? undefined,
        ordenParada: ordenSeq ?? o.ordenParada ?? undefined,
        esParaFamiliar,
        parentescoFamiliar: famInfo?.parentescoFamiliar || o.parentescoFamiliar || null,
        solicitanteNombre:
          famInfo?.solicitanteNombre ||
          o.solicitanteNombre ||
          (esParaFamiliar && userTitular ? userTitular.nombre : null),
        solicitanteDni:
          famInfo?.solicitanteDni ||
          o.solicitanteDni ||
          (esParaFamiliar && userTitular ? userTitular.dni || null : null),
        solicitanteNroUsuario:
          famInfo?.solicitanteNroUsuario ||
          o.solicitanteNroUsuario ||
          (esParaFamiliar && userTitular ? userTitular.nroUsuario || null : null),
        solicitanteEmail:
          famInfo?.solicitanteEmail ||
          o.solicitanteEmail ||
          (esParaFamiliar && userTitular ? userTitular.gmail || null : null),
      };
    });

    // Fusionar usuarios registrados con credenciales en fallback en memoria
    const usuariosMap = new Map<number, UsuarioItem>(store.usuarios.map((u) => [u.id, u]));
    for (const cred of usuariosCredencialesStore.values()) {
      if (!usuariosMap.has(cred.id)) {
        usuariosMap.set(cred.id, {
          id: cred.id,
          nombre: cred.nombre,
          gmail: cred.gmail,
          nroUsuario: cred.nroUsuario,
          passwordHash: cred.passwordHash,
          foto: cred.foto || null,
          googleId: null,
          esAdmin: false,
        });
      } else {
        const u = usuariosMap.get(cred.id)!;
        u.nroUsuario = cred.nroUsuario;
        u.passwordHash = cred.passwordHash;
      }
    }
    const usuariosCompletos = Array.from(usuariosMap.values());

    return {
      usuarios: usuariosCompletos,
      transportes: store.transportes.map((t) => ({
        ...t,
        matricula: matriculasStore.get(t.id) || t.matricula || null,
      })),
      viajesDiarios,
      ordenes,
      usuariosAdmin: store.usuariosAdmin,
      viajesRealizados: store.viajesRealizados || [],
      direccionesRapidas: obtenerDireccionesRapidasDB(),
      viajesRecurrentes: Array.from(viajesRecurrentesStore.values()).sort((a, b) => a.id - b.id),
      diagnosticoSistema: {
        dbError: ultimoErrorPostgres,
        recurrentesDetalle: Object.fromEntries(diagnosticoPorReglaMap.entries()),
      },
    };
  }
}

export async function loginConGoogleDB(input: {
  nombre: string;
  gmail: string;
  foto?: string | null;
  googleId?: string | null;
}): Promise<UsuarioItem> {
  const cleanGmail = input.gmail.trim().toLowerCase();
  const cleanNombre = input.nombre.trim() || cleanGmail.split("@")[0];
  const cleanGoogleId = input.googleId ? String(input.googleId).trim() : null;
  const rolDefault: RolUsuario = esSuperadminEmail(cleanGmail) ? "super" : "comun";

  try {
    // Buscar SOLO cuentas de Google (jamás mezclar con una cuenta creada con DNI/contraseña que tenga el mismo correo)
    const todosUsuarios = await db.orm.public.Usuario.orderBy((u) => u.id.asc()).all();
    const existente =
      (cleanGoogleId
        ? todosUsuarios.find((u: any) => !u.passwordHash && u.googleId === cleanGoogleId)
        : undefined) ||
      todosUsuarios.find(
        (u: any) =>
          !u.passwordHash &&
          esCuentaGoogle(u) &&
          (u.gmail || "").toLowerCase().trim() === cleanGmail
      );

    if (existente) {
      const rolFinal: RolUsuario = ((existente as any).rol as RolUsuario) || rolDefault;
      await db.orm.public.Usuario.where({ id: existente.id }).update({
        nombre: cleanNombre,
        foto: input.foto ?? existente.foto ?? null,
        googleId: cleanGoogleId ?? existente.googleId ?? null,
        rol: rolFinal,
      });
      return {
        ...existente,
        gmail: existente.gmail || cleanGmail,
        nombre: cleanNombre,
        foto: input.foto ?? existente.foto ?? null,
        googleId: cleanGoogleId ?? existente.googleId ?? null,
        rol: rolFinal,
        esMedico: rolFinal === "medico",
        esAdmin: rolFinal === "admin" || rolFinal === "super",
        esSuperadmin: rolFinal === "super",
      };
    }

    const creado = await db.orm.public.Usuario.create({
      nombre: cleanNombre,
      gmail: cleanGmail,
      foto: input.foto ?? null,
      googleId: cleanGoogleId ?? `google_${Date.now()}`,
      rol: rolDefault,
    });

    return {
      id: creado.id,
      nombre: cleanNombre,
      gmail: cleanGmail,
      foto: input.foto ?? null,
      googleId: creado.googleId ?? cleanGoogleId ?? null,
      rol: rolDefault,
      esAdmin: rolDefault === "super",
      esSuperadmin: rolDefault === "super",
    };
  } catch (dbErr) {
    console.error("[DB] Error guardando usuario de Google en PostgreSQL (usando fallback en memoria):", dbErr);
    const local = store.usuarios.find(
      (u) =>
        !u.passwordHash &&
        ((cleanGoogleId && u.googleId === cleanGoogleId) ||
          (esCuentaGoogle(u) && (u.gmail || "").toLowerCase().trim() === cleanGmail))
    );
    if (local) {
      local.nombre = cleanNombre;
      if (!local.rol) local.rol = rolDefault;
      local.esAdmin = local.rol === "admin" || local.rol === "super";
      local.esSuperadmin = local.rol === "super";
      return local;
    }
    const nextId =
      store.usuarios.length > 0 ? Math.max(...store.usuarios.map((u) => u.id)) + 1 : 1;
    const nuevo: UsuarioItem = {
      id: nextId,
      nombre: cleanNombre,
      gmail: cleanGmail,
      foto: input.foto ?? null,
      googleId: cleanGoogleId ?? `google_${Date.now()}`,
      rol: rolDefault,
      esAdmin: rolDefault === "super",
      esSuperadmin: rolDefault === "super",
    };
    store.usuarios.push(nuevo);
    return nuevo;
  }
}

export function validarRequisitosContrasena(password: string): {
  valido: boolean;
  tieneMayuscula: boolean;
  tieneNumero: boolean;
  tieneSigno: boolean;
  longitudMinima: boolean;
  errores: string[];
} {
  const tieneMayuscula = /[A-Z]/.test(password || "");
  const tieneNumero = /[0-9]/.test(password || "");
  const tieneSigno = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`§±]/.test(password || "");
  const longitudMinima = (password || "").length >= 6;

  const errores: string[] = [];
  if (!tieneMayuscula) errores.push("Debe incluir al menos una letra mayúscula (A-Z).");
  if (!tieneNumero) errores.push("Debe incluir al menos un número (0-9).");
  if (!tieneSigno) errores.push("Debe incluir al menos un signo o símbolo obligatorio (!@#$%...).");
  if (!longitudMinima) errores.push("Debe tener como mínimo 6 caracteres.");

  return {
    valido: tieneMayuscula && tieneNumero && tieneSigno && longitudMinima,
    tieneMayuscula,
    tieneNumero,
    tieneSigno,
    longitudMinima,
    errores,
  };
}

const NROS_USUARIO_RESERVADOS = new Set([
  "admin",
  "superadmin",
  "administrador",
  "root",
  "superuser",
]);

export function esNroUsuarioReservado(nro?: string | null): boolean {
  if (!nro) return false;
  return NROS_USUARIO_RESERVADOS.has(nro.trim().toLowerCase());
}

export async function registrarUsuarioCredencial(input: {
  nombre: string;
  dni: string;
  nroUsuario: string;
  password: string;
  repetirPassword: string;
}): Promise<{ ok: boolean; user?: UsuarioItem; error?: string }> {
  cargarStoresDesdeDisco();

  const nombreLimpio = (input.nombre || "").trim();
  const dniLimpio = normalizarDni(input.dni);
  const nroLimpio = (input.nroUsuario || "").trim();
  const pass = input.password || "";
  const repPass = input.repetirPassword || "";

  if (!nombreLimpio || nombreLimpio.length < 2) {
    return { ok: false, error: "El nombre completo es obligatorio (mínimo 2 letras)." };
  }

  if (!dniLimpio || dniLimpio.length < 6 || dniLimpio.length > 10) {
    return {
      ok: false,
      error: "El DNI es obligatorio y debe contener entre 6 y 10 dígitos (sin puntos).",
    };
  }

  if (!nroLimpio || nroLimpio.length < 1) {
    return {
      ok: false,
      error: "El número de usuario / socio es obligatorio (si sos adherente, ingresá el del titular).",
    };
  }

  if (esNroUsuarioReservado(nroLimpio)) {
    return {
      ok: false,
      error: "Ese número de usuario está reservado para administración del sistema.",
    };
  }

  // Verificar unicidad por DNI (el nroUsuario SÍ puede repetirse entre titular y adherentes)
  if (
    usuariosCredencialesStore.has(dniLimpio) ||
    Array.from(usuariosCredencialesStore.values()).some(
      (c) => normalizarDni(c.dni) === dniLimpio
    )
  ) {
    return {
      ok: false,
      error: "Ese DNI ya está registrado en el sistema. Iniciá sesión con tu cuenta.",
    };
  }

  const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const existeDni = estado.usuarios.some(
    (u) => normalizarDni(u.dni) === dniLimpio
  );
  if (existeDni) {
    return {
      ok: false,
      error: "Ese DNI ya está registrado en el sistema. Iniciá sesión con tu cuenta.",
    };
  }

  if (pass !== repPass) {
    return {
      ok: false,
      error: "Las contraseñas no coinciden. Verificalas e intentá de nuevo.",
    };
  }

  const validacion = validarRequisitosContrasena(pass);
  if (!validacion.valido) {
    return { ok: false, error: validacion.errores.join(" ") };
  }

  // Encriptar la contraseña con bcrypt de forma segura
  const passwordHash = await bcrypt.hash(pass, 10);

  const ids = [
    ...estado.usuarios.map((u) => u.id),
    ...Array.from(usuariosCredencialesStore.values()).map((u) => u.id),
    store.usuarios.length > 0 ? Math.max(...store.usuarios.map((u) => u.id)) : 0,
  ];
  let finalId = ids.length > 0 ? Math.max(...ids) + 1 : 1;
  const cleanGmail = "";

  try {
    const creado = await db.orm.public.Usuario.create({
      nombre: nombreLimpio,
      gmail: null,
      dni: dniLimpio,
      nroUsuario: nroLimpio,
      passwordHash,
      foto: null,
      googleId: null,
      rol: "comun",
    });
    if (creado?.id) {
      finalId = creado.id;
    }
  } catch (dbErr: any) {
    console.error("[registrarUsuarioCredencial] Error creando usuario en PostgreSQL:", dbErr);
    const msg = String(dbErr?.message || "");
    if (msg.includes("Usuario_dni_key")) {
      return {
        ok: false,
        error: "Ese DNI ya está registrado en el sistema. Iniciá sesión con tu cuenta.",
      };
    }
    if (msg.includes("Usuario_nroUsuario_key")) {
      return {
        ok: false,
        error: "La base de datos todavía tiene restricción única en nroUsuario. Ejecutá `npx prisma db push` para permitir adherentes.",
      };
    }
  }

  // Rol por defecto: SIN ADMINISTRACIÓN (esAdmin: false)
  const nuevoUsuario: UsuarioItem = {
    id: finalId,
    nombre: nombreLimpio,
    gmail: cleanGmail,
    dni: dniLimpio,
    nroUsuario: nroLimpio,
    passwordHash,
    foto: null,
    googleId: null,
    rol: "comun",
    esAdmin: false,
    esSuperadmin: false,
  };

  usuariosCredencialesStore.set(dniLimpio, {
    id: finalId,
    nombre: nombreLimpio,
    dni: dniLimpio,
    nroUsuario: nroLimpio,
    passwordHash,
    gmail: cleanGmail,
    foto: null,
    createdAt: new Date().toISOString(),
  });

  store.usuarios.push(nuevoUsuario);
  guardarStoresEnDisco();

  return { ok: true, user: nuevoUsuario };
}

export async function autenticarUsuarioCredencial(input: {
  dni?: string;
  nroUsuario?: string;
  password: string;
}): Promise<{ ok: boolean; user?: UsuarioItem; error?: string }> {
  cargarStoresDesdeDisco();

  const rawId = (input.dni || input.nroUsuario || "").trim();
  const idLower = rawId.toLowerCase();
  const dniKey = normalizarDni(rawId);
  const pass = input.password || "";

  if (!rawId || !pass) {
    return { ok: false, error: "Ingresá tu DNI y contraseña." };
  }

  const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });

  // 1. Buscar en PostgreSQL / estado general prioritariamente cuentas con contraseña (Credenciales) por DNI
  let uFound =
    estado.usuarios.find(
      (u) => Boolean(u.passwordHash) && dniKey.length >= 6 && normalizarDni(u.dni) === dniKey
    ) ||
    estado.usuarios.find(
      (u) => Boolean(u.passwordHash) && idLower.includes("@") && (u.gmail || "").toLowerCase().trim() === idLower
    ) ||
    estado.usuarios.find(
      (u) =>
        Boolean(u.passwordHash) &&
        idLower === "admin" &&
        (u.nroUsuario || "").toLowerCase().trim() === "admin" &&
        (u.rol === "super" || u.rol === "admin")
    ) ||
    estado.usuarios.find(
      (u) =>
        (dniKey.length >= 6 && normalizarDni(u.dni) === dniKey) ||
        (idLower.includes("@") && (u.gmail || "").toLowerCase().trim() === idLower)
    );

  // Fallback legacy solo si había un único usuario sin DNI registrado antes de migrar a DNI
  if (!uFound && !idLower.includes("@")) {
    const legacySinDni = estado.usuarios.filter(
      (u) => !normalizarDni(u.dni) && (u.nroUsuario || "").toLowerCase().trim() === idLower
    );
    if (legacySinDni.length === 1) {
      uFound = legacySinDni[0];
    }
  }

  let cred =
    (dniKey ? usuariosCredencialesStore.get(dniKey) : undefined) ||
    Array.from(usuariosCredencialesStore.values()).find(
      (c) =>
        (dniKey.length >= 6 && normalizarDni(c.dni) === dniKey) ||
        (uFound?.id && c.id === uFound.id)
    ) ||
    usuariosCredencialesStore.get(idLower);

  if (uFound && uFound.passwordHash) {
    cred = {
      id: uFound.id,
      nombre: uFound.nombre,
      dni: uFound.dni || dniKey || undefined,
      nroUsuario: uFound.nroUsuario || "",
      passwordHash: uFound.passwordHash,
      gmail: uFound.gmail || "",
      foto: uFound.foto || null,
      createdAt: new Date().toISOString(),
    };
  } else if (uFound && !uFound.passwordHash) {
    return {
      ok: false,
      error: "Esta cuenta fue iniciada con Google. Por favor, utilizá el botón 'Continuar con Google'.",
    };
  }

  if (!cred) {
    return { ok: false, error: "DNI o contraseña incorrectos." };
  }

  const valido = await bcrypt.compare(pass, cred.passwordHash);
  if (!valido) {
    return { ok: false, error: "DNI o contraseña incorrectos." };
  }

  const credGmail = (cred.gmail || "").toLowerCase().trim();
  const credDni = normalizarDni(cred.dni || dniKey);
  const credNro = (cred.nroUsuario || "").toLowerCase().trim();
  const usuarioDb =
    uFound ||
    (cred.id ? estado.usuarios.find((u) => u.id === cred!.id) : undefined) ||
    (credDni.length >= 6
      ? estado.usuarios.find((u) => Boolean(u.passwordHash) && normalizarDni(u.dni) === credDni)
      : undefined);

  // El rol de una cuenta de Credenciales depende ESTRICTAMENTE de su propia fila en BD
  const rolFinal: RolUsuario = usuarioDb?.rol || "comun";
  const esSuperadmin = rolFinal === "super" || Boolean(usuarioDb?.esSuperadmin);
  const esAdmin = esSuperadmin || rolFinal === "admin" || Boolean(usuarioDb?.esAdmin);
  const esMedico = !esSuperadmin && !esAdmin && (rolFinal === "medico" || Boolean(usuarioDb?.esMedico));

  return {
    ok: true,
    user: {
      id: usuarioDb?.id ?? cred.id,
      nombre: usuarioDb?.nombre || cred.nombre,
      gmail: usuarioDb?.gmail || cred.gmail || "",
      dni: usuarioDb?.dni || cred.dni || null,
      nroUsuario: usuarioDb?.nroUsuario || cred.nroUsuario || null,
      passwordHash: cred.passwordHash,
      foto: usuarioDb?.foto || cred.foto || null,
      googleId: usuarioDb?.googleId || null,
      rol: rolFinal,
      esMedico,
      esAdmin,
      esSuperadmin,
    },
  };
}

export async function actualizarPerfilUsuarioDB(params: {
  id?: number | null;
  gmail?: string | null;
  nroUsuario?: string | null;
  nombre?: string;
  dni?: string;
  telefono?: string;
  direccion?: string;
  latRetiro?: number | null;
  lngRetiro?: number | null;
  foto?: string | null;
  nuevoGmail?: string;
  nuevoNroUsuario?: string;
}): Promise<{ ok: boolean; error?: string; perfil?: PerfilUsuarioData }> {
  cargarStoresDesdeDisco();
  const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });

  const userId = params.id ? Number(params.id) : null;
  const userGmail = (params.gmail || "").trim().toLowerCase();

  // Buscar ESTRICTAMENTE por ID primero (nunca mezclar una cuenta de Credenciales con una cuenta de Google que comparta correo)
  let u =
    (userId !== null ? estado.usuarios.find((item) => item.id === userId) : undefined) ||
    (userId === null && userGmail.length > 0
      ? estado.usuarios.find((item) => (item.gmail || "").toLowerCase().trim() === userGmail)
      : undefined);

  const existingProfile = obtenerPerfilUsuarioDB({
    id: u ? u.id : userId,
  });

  const finalId = u ? u.id : (userId || Date.now());
  const finalNombre = params.nombre !== undefined ? params.nombre.trim() : (u?.nombre || existingProfile?.nombre || "");
  const finalDni = params.dni !== undefined ? (normalizarDni(params.dni) || params.dni.trim()) : (u?.dni || existingProfile?.dni || "");

  // Validar que el DNI no pertenezca a otro usuario distinto
  const finalDniNorm = normalizarDni(finalDni);
  if (finalDniNorm.length >= 6) {
    const dniDuplicado = estado.usuarios.find(
      (item) => item.id !== finalId && normalizarDni(item.dni) === finalDniNorm
    );
    if (dniDuplicado) {
      return { ok: false, error: "Ese DNI ya está asociado a otra cuenta registrada." };
    }
  }

  const finalTelefono = params.telefono !== undefined ? params.telefono.trim() : (u?.telefono || existingProfile?.telefono || "");
  const finalDireccion = params.direccion !== undefined ? params.direccion.trim() : (u?.direccion || existingProfile?.direccion || "");
  const finalLat = params.latRetiro !== undefined ? params.latRetiro : (u?.latRetiro ?? existingProfile?.latRetiro ?? null);
  const finalLng = params.lngRetiro !== undefined ? params.lngRetiro : (u?.lngRetiro ?? existingProfile?.lngRetiro ?? null);
  const candidatoNro = params.nuevoNroUsuario?.trim() || params.nroUsuario?.trim() || "";
  if (
    params.nuevoNroUsuario !== undefined &&
    esNroUsuarioReservado(candidatoNro) &&
    u?.rol !== "super" &&
    u?.rol !== "admin"
  ) {
    return { ok: false, error: "Ese número de usuario está reservado para administración del sistema." };
  }
  const finalNro = candidatoNro || u?.nroUsuario || existingProfile?.nroUsuario || "";
  const finalFoto = params.foto !== undefined ? params.foto : (u?.foto || existingProfile?.foto || null);

  let finalGmail = u?.gmail || existingProfile?.gmail || params.gmail?.trim().toLowerCase() || "";
  if (params.nuevoGmail !== undefined) {
    const cleanNuevoGmail = params.nuevoGmail.trim().toLowerCase();
    if (u && esCuentaGoogle(u)) {
      if (cleanNuevoGmail && cleanNuevoGmail !== (u.gmail || "").trim().toLowerCase()) {
        return { ok: false, error: "No se puede modificar el correo electrónico de una cuenta vinculada con Google." };
      }
    } else if (cleanNuevoGmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanNuevoGmail)) {
        return { ok: false, error: "El formato del correo electrónico ingresado no es válido." };
      }
      if (esSuperadminEmail(cleanNuevoGmail) && u?.rol !== "super") {
        return { ok: false, error: "Ese correo electrónico está reservado para administración del sistema." };
      }
      finalGmail = cleanNuevoGmail;
    } else {
      finalGmail = "";
    }
  }

  const perfilData: PerfilUsuarioData = {
    id: finalId,
    nombre: finalNombre,
    dni: finalDni,
    telefono: finalTelefono,
    direccion: finalDireccion,
    latRetiro: finalLat,
    lngRetiro: finalLng,
    nroUsuario: finalNro,
    foto: finalFoto || undefined,
    gmail: finalGmail,
  };

  // Indexar perfil ESTRICTAMENTE por ID de cuenta (NUNCA por gmail ni nroUsuario para no mezclar cuentas Google vs Credenciales ni adherentes)
  perfilesUsuariosStore.set(String(finalId), perfilData);

  if (u) {
    u.nombre = finalNombre;
    u.dni = finalDni;
    u.telefono = finalTelefono;
    u.direccion = finalDireccion;
    u.latRetiro = finalLat;
    u.lngRetiro = finalLng;
    u.nroUsuario = finalNro;
    u.foto = finalFoto;
    u.gmail = finalGmail;
  } else {
    store.usuarios.push({
      id: finalId,
      nombre: finalNombre,
      gmail: finalGmail,
      nroUsuario: finalNro,
      dni: finalDni,
      telefono: finalTelefono,
      direccion: finalDireccion,
      foto: finalFoto,
      esAdmin: false,
    });
  }

  try {
    if (u?.id) {
      await db.orm.public.Usuario.where({ id: u.id }).update({
        nombre: finalNombre,
        foto: finalFoto,
        gmail: finalGmail || null,
        dni: finalDni || null,
        telefono: finalTelefono || null,
        direccion: finalDireccion || null,
        nroUsuario: finalNro || null,
        latRetiro: finalLat,
        lngRetiro: finalLng,
      });
    }
  } catch (dbErr: any) {
    console.error("[actualizarPerfilUsuarioDB] Error actualizando perfil en PostgreSQL:", dbErr);
    if (String(dbErr?.message || "").includes("Usuario_gmail_key")) {
      return {
        ok: false,
        error: "La base de datos todavía tiene restricción única en gmail. Ejecutá `npx prisma db update --yes` para permitir correos compartidos entre cuentas Google y Credenciales.",
      };
    }
  }

  for (const cred of usuariosCredencialesStore.values()) {
    if (cred.id === finalId) {
      cred.nombre = finalNombre;
      cred.foto = finalFoto;
      cred.nroUsuario = finalNro || cred.nroUsuario;
      if (finalDniNorm) cred.dni = finalDniNorm;
      cred.gmail = finalGmail;
    }
  }

  await persistirStoresCompletos();
  return { ok: true, perfil: perfilData };
}

export function obtenerPerfilUsuarioDB(params: {
  id?: number | null;
  gmail?: string | null;
  dni?: string | null;
  nroUsuario?: string | null;
}): PerfilUsuarioData | null {
  cargarStoresDesdeDisco();
  // 1. Buscar estrictamente por ID de usuario (garantiza aislamiento total entre cuentas)
  if (params.id) {
    if (perfilesUsuariosStore.has(String(params.id))) {
      return perfilesUsuariosStore.get(String(params.id))!;
    }
    const uById = store.usuarios.find((item) => item.id === params.id);
    if (uById) {
      return {
        id: uById.id,
        nombre: uById.nombre,
        dni: uById.dni || "",
        telefono: uById.telefono || "",
        direccion: uById.direccion || "",
        nroUsuario: uById.nroUsuario || "",
        foto: uById.foto || "",
        gmail: uById.gmail || "",
      };
    }
    return null;
  }

  // 2. Fallback solo cuando NO se pasó ID
  const dniNorm = normalizarDni(params.dni);
  const u = store.usuarios.find(
    (item) =>
      (dniNorm && normalizarDni(item.dni) === dniNorm) ||
      (params.gmail && item.gmail && item.gmail.toLowerCase() === params.gmail.toLowerCase())
  );
  if (u) {
    return {
      id: u.id,
      nombre: u.nombre,
      dni: u.dni || "",
      telefono: u.telefono || "",
      direccion: u.direccion || "",
      nroUsuario: u.nroUsuario || "",
      foto: u.foto || "",
      gmail: u.gmail || "",
    };
  }
  return null;
}

export async function cambiarRolUsuarioDB(params: {
  usuarioId: number;
  nuevoRol: RolUsuario;
}): Promise<{ ok: boolean; rol?: RolUsuario; error?: string }> {
  try {
    cargarStoresDesdeDisco();
    const { usuarioId, nuevoRol } = params;
    if (!["comun", "medico", "admin", "super"].includes(nuevoRol)) {
      return { ok: false, error: "Rol inválido. Los roles permitidos son: comun, medico, admin, super." };
    }

    let actualizadoEnDb = false;
    try {
      const updated = await db.orm.public.Usuario.where({ id: usuarioId }).update({
        rol: nuevoRol,
      });
      if (updated) {
        actualizadoEnDb = true;
      }
    } catch (dbErr) {
      console.error("[cambiarRolUsuarioDB] Error actualizando rol en PostgreSQL:", dbErr);
    }

    const u = store.usuarios.find((user) => user.id === usuarioId);
    if (u) {
      u.rol = nuevoRol;
      u.esMedico = nuevoRol === "medico";
      u.esAdmin = nuevoRol === "admin" || nuevoRol === "super";
      u.esSuperadmin = nuevoRol === "super";
    }

    if (!actualizadoEnDb && !u) {
      return { ok: false, error: "No se encontró el usuario en la base de datos para actualizar el rol." };
    }

    await persistirStoresCompletos();
    return { ok: true, rol: nuevoRol };
  } catch (err: any) {
    return { ok: false, error: err.message || "Error al actualizar rol de usuario." };
  }
}

export async function eliminarUsuarioDB(params: {
  usuarioId: number;
  solicitanteId?: number | null;
}): Promise<{ ok: boolean; nombre?: string; error?: string }> {
  try {
    await ensurePostgresSchemaReady();
    await cargarStoresDesdePostgres();

    const targetId = Number(params.usuarioId);
    if (!targetId || Number.isNaN(targetId)) {
      return { ok: false, error: "ID de usuario inválido." };
    }

    if (params.solicitanteId && Number(params.solicitanteId) === targetId) {
      return { ok: false, error: "No podés eliminar tu propia cuenta activa." };
    }

    const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const usuarioObj = estado.usuarios.find((u) => u.id === targetId);
    const credMatches = Array.from(usuariosCredencialesStore.entries()).filter(
      ([_, cred]) =>
        cred.id === targetId ||
        (usuarioObj && !esCuentaGoogle(usuarioObj) && usuarioObj.dni && normalizarDni(cred.dni) === normalizarDni(usuarioObj.dni))
    );

    if (!usuarioObj && credMatches.length === 0) {
      return { ok: false, error: "No se encontró el usuario en el sistema." };
    }

    const esSuperObjetivo = Boolean(
      usuarioObj && (usuarioObj.rol === "super" || usuarioObj.esSuperadmin)
    );
    if (esSuperObjetivo) {
      const totalSupers = estado.usuarios.filter(
        (u) => u.rol === "super" || Boolean(u.esSuperadmin)
      ).length;
      if (totalSupers <= 1) {
        return {
          ok: false,
          error: "No se puede eliminar al último Superadministrador del sistema.",
        };
      }
    }

    try {
      await db.orm.public.Orden.where({ usuarioId: targetId }).update({
        usuarioId: null,
      });
    } catch (ordErr) {
      console.warn("[eliminarUsuarioDB] Error desvinculando órdenes en PostgreSQL:", ordErr);
    }

    try {
      await db.orm.public.Usuario.where({ id: targetId }).delete();
    } catch (dbErr: any) {
      console.error("[eliminarUsuarioDB] Error eliminando usuario en PostgreSQL:", dbErr);
      if (hasDatabaseUrl() && usuarioObj) {
        return {
          ok: false,
          error: `No se pudo eliminar el usuario en PostgreSQL: ${dbErr?.message || "error de base de datos"}`,
        };
      }
    }

    store.ordenes.forEach((o) => {
      if (o.usuarioId === targetId) {
        o.usuarioId = null;
      }
    });
    store.usuarios = store.usuarios.filter((u) => u.id !== targetId);
    perfilesUsuariosStore.delete(String(targetId));
    for (const [k] of credMatches) {
      usuariosCredencialesStore.delete(k);
    }

    await persistirStoresCompletos();
    return {
      ok: true,
      nombre: usuarioObj?.nombre || credMatches[0]?.[1]?.nombre || `Usuario #${targetId}`,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || "Error al eliminar el usuario." };
  }
}

export function parseHoraEnMinutos(hStr: string): number {
  if (!hStr) return 0;
  const partes = hStr.split(":").map((v) => parseInt(v, 10));
  const h = isNaN(partes[0]) ? 0 : partes[0];
  const m = isNaN(partes[1]) ? 0 : partes[1];
  return h * 60 + m;
}

export function verificarConflictoHorarioVehiculo(
  viajesExistentes: Array<{
    id?: number;
    transporteId: number;
    fecha?: string;
    horaSalida: string;
    horaVuelta: string;
    partida?: string;
    destino?: string;
  }>,
  nuevo: {
    transporteId: number;
    fecha?: string;
    horaSalida: string;
    horaVuelta: string;
    ignorarViajeId?: number;
  }
): { conflicto: boolean; viajeConflicto?: any; mensaje?: string } {
  const hoyStr = obtenerFechaLocalActual();
  const fechaNueva = (nuevo.fecha || hoyStr).trim();
  const s2 = parseHoraEnMinutos(nuevo.horaSalida);
  let e2 = parseHoraEnMinutos(nuevo.horaVuelta);
  if (e2 <= s2) e2 += 1440;

  for (const v of viajesExistentes) {
    if (nuevo.ignorarViajeId && v.id === nuevo.ignorarViajeId) continue;
    if (Number(v.transporteId) !== Number(nuevo.transporteId)) continue;
    const fechaV = (v.fecha || hoyStr).trim();
    if (fechaV !== fechaNueva) continue;

    const s1 = parseHoraEnMinutos(v.horaSalida);
    let e1 = parseHoraEnMinutos(v.horaVuelta);
    if (e1 <= s1) e1 += 1440;

    // Superposición si ambos intervalos se cruzan: [s1, e1) y [s2, e2)
    if (s1 < e2 && s2 < e1) {
      return {
        conflicto: true,
        viajeConflicto: v,
        mensaje: `El vehículo ya tiene asignado un viaje para la fecha ${fechaNueva} entre las ${v.horaSalida} hs y las ${v.horaVuelta} hs (recorrido: ${v.partida || "origen"} → ${v.destino || "destino"}). No se pueden superponer horarios para el mismo vehículo.`,
      };
    }
  }

  return { conflicto: false };
}

export async function crearViajeDiarioDB(input: {
  transporteId: number;
  partida: string;
  destino: string;
  partidaLat?: number | null;
  partidaLng?: number | null;
  destinoLat?: number | null;
  destinoLng?: number | null;
  horaSalida: string;
  horaVuelta: string;
  fecha?: string;
  esExclusivo?: boolean;
  publicoEnWeb?: boolean;
  _prefetchedEstado?: {
    viajesDiarios: ViajeDiarioItem[];
    transportes: TransporteItem[];
    skipDiskSave?: boolean;
  };
}): Promise<{ ok: boolean; viaje?: ViajeDiarioItem; error?: string }> {
  const hoyStr = obtenerFechaLocalActual();
  const horaActualStr = obtenerHoraLocalActual();
  const fechaValida = input.fecha?.trim() || hoyStr;

  if (fechaValida < hoyStr) {
    return {
      ok: false,
      error: "No se puede programar un viaje para una fecha pasada.",
    };
  }
  if (fechaValida === hoyStr && input.horaSalida.trim() <= horaActualStr) {
    return {
      ok: false,
      error: `La hora de salida (${input.horaSalida.trim()} hs) ya pasó hoy (hora actual: ${horaActualStr} hs). Seleccione un horario futuro.`,
    };
  }
  if (input.horaVuelta.trim() <= input.horaSalida.trim()) {
    return {
      ok: false,
      error: "La hora estimada de regreso debe ser posterior a la hora de salida.",
    };
  }

  const targetTransporteId = Number(input.transporteId);

  const estadoActual = input._prefetchedEstado || (await obtenerEstadoGeneral({ sinAutoFinalizar: true }));
  const check = verificarConflictoHorarioVehiculo(estadoActual.viajesDiarios, {
    transporteId: targetTransporteId,
    fecha: fechaValida,
    horaSalida: input.horaSalida.trim(),
    horaVuelta: input.horaVuelta.trim(),
  });

  if (check.conflicto) {
    const tr = estadoActual.transportes.find((t) => t.id === targetTransporteId);
    const tipoStr = tr ? tr.tipo : "Vehículo";
    return {
      ok: false,
      error: `Conflicto de flota: El ${tipoStr} ya se encuentra ocupado el día ${fechaValida} de ${check.viajeConflicto?.horaSalida} a ${check.viajeConflicto?.horaVuelta} hs (${check.viajeConflicto?.partida} a ${check.viajeConflicto?.destino}). No se pueden crear dos viajes con horarios superpuestos para el mismo vehículo.`,
    };
  }

  const tagExclusivo = input.esExclusivo ? " [EXCLUSIVO]" : "";
  const tagPublicoWeb = (input.esExclusivo && input.publicoEnWeb) ? " [PUBLICO_WEB]" : "";
  const destinoConTag = `${input.destino.trim()}${tagExclusivo}${tagPublicoWeb} [FECHA:${fechaValida}]`;

  const esPublicoCalculado = !input.esExclusivo ? true : Boolean(input.publicoEnWeb);

  await ensurePostgresSchemaReady();

  try {
    const nuevo = await db.orm.public.ViajeDiario.create({
      transporteId: targetTransporteId,
      partida: input.partida.trim(),
      destino: destinoConTag,
      partidaLat: input.partidaLat ?? null,
      partidaLng: input.partidaLng ?? null,
      destinoLat: input.destinoLat ?? null,
      destinoLng: input.destinoLng ?? null,
      horaSalida: input.horaSalida.trim(),
      horaVuelta: input.horaVuelta.trim(),
    });
    fechasViajesStore.set(nuevo.id, fechaValida);
    if (input.esExclusivo) {
      exclusivosViajesStore.set(nuevo.id, true);
    }
    if (input.esExclusivo && input.publicoEnWeb) {
      publicoWebViajesStore.set(nuevo.id, true);
    }
    if (!input._prefetchedEstado?.skipDiskSave) {
      ultimoAutoClean = 0;
      await persistirStoresCompletos();
    }
    return {
      ok: true,
      viaje: {
        ...nuevo,
        destino: input.destino.trim(),
        fecha: fechaValida,
        esExclusivo: Boolean(input.esExclusivo),
        publicoEnWeb: esPublicoCalculado,
      },
    };
  } catch (dbErr: any) {
    console.error("[crearViajeDiarioDB] Error creando viaje en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return {
        ok: false,
        error: `Error al guardar el viaje en PostgreSQL: ${dbErr?.message || "verifique la conexión a la base de datos."}`,
      };
    }
    const nextId =
      store.viajesDiarios.length > 0 ? Math.max(...store.viajesDiarios.map((v) => v.id)) + 1 : 1;
    const nuevo: ViajeDiarioItem = {
      id: nextId,
      transporteId: targetTransporteId,
      partida: input.partida.trim(),
      destino: input.destino.trim(),
      partidaLat: input.partidaLat ?? null,
      partidaLng: input.partidaLng ?? null,
      destinoLat: input.destinoLat ?? null,
      destinoLng: input.destinoLng ?? null,
      horaSalida: input.horaSalida.trim(),
      horaVuelta: input.horaVuelta.trim(),
      fecha: fechaValida,
      esExclusivo: Boolean(input.esExclusivo),
      publicoEnWeb: esPublicoCalculado,
    };
    fechasViajesStore.set(nextId, fechaValida);
    if (input.esExclusivo) {
      exclusivosViajesStore.set(nextId, true);
    }
    if (input.esExclusivo && input.publicoEnWeb) {
      publicoWebViajesStore.set(nextId, true);
    }
    store.viajesDiarios.push(nuevo);
    if (!input._prefetchedEstado?.skipDiskSave) {
      ultimoAutoClean = 0;
      await persistirStoresCompletos();
    }
    return { ok: true, viaje: nuevo };
  }
}

export async function eliminarViajeDiarioDB(
  viajeId: number
): Promise<{ ok: boolean; error?: string }> {
  const targetId = Number(viajeId);

  if (generandoRecurrentesPromise) {
    await generandoRecurrentesPromise.catch(() => { });
  }

  // Si el viaje borrado correspondía a una regla recurrente del día, registrar omisión
  try {
    const estadoPrev = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const viajeEliminado = estadoPrev.viajesDiarios.find((v) => v.id === targetId);
    if (viajeEliminado && viajeEliminado.fecha && viajeEliminado.horaSalida) {
      recurrentesOmitidosPorFechaStore.add(
        `${viajeEliminado.transporteId}_${viajeEliminado.fecha}_${viajeEliminado.horaSalida.trim()}`
      );
    }
  } catch { }

  try {
    await db.orm.public.Orden.where({ viajeDiarioId: targetId }).update({
      viajeDiarioId: null,
    });
    await db.orm.public.ViajeDiario.where({ id: targetId }).delete();
    fechasViajesStore.delete(targetId);
    exclusivosViajesStore.delete(targetId);
    publicoWebViajesStore.delete(targetId);
    await persistirStoresCompletos();
    store.ordenes.forEach((o) => {
      if (o.viajeDiarioId === targetId) {
        o.viajeDiarioId = null;
      }
    });
    store.viajesDiarios = store.viajesDiarios.filter((v) => v.id !== targetId);
    return { ok: true };
  } catch (dbErr: any) {
    console.error("[eliminarViajeDiarioDB] Error eliminando viaje en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return {
        ok: false,
        error: `No se pudo eliminar el viaje en PostgreSQL: ${dbErr?.message || "error de base de datos"}`,
      };
    }
    fechasViajesStore.delete(targetId);
    exclusivosViajesStore.delete(targetId);
    publicoWebViajesStore.delete(targetId);
    await persistirStoresCompletos();
    store.ordenes.forEach((o) => {
      if (o.viajeDiarioId === targetId) {
        o.viajeDiarioId = null;
      }
    });
    store.viajesDiarios = store.viajesDiarios.filter((v) => v.id !== targetId);
    return { ok: true };
  }
}

// =========================================================================
// VIAJES DIARIOS RECURRENTES POR VEHÍCULO (Lunes a Domingo)
// =========================================================================

export const LIMITE_HORAS_INSCRIPCION = 72;

export function pasoLimiteInscripcion72h(fechaStr?: string | null, horaSalida?: string | null): boolean {
  const f = (fechaStr || "").trim();
  const matchFecha = f.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!matchFecha) return false;
  const matchHora = (horaSalida || "00:00").trim().match(/(\d{1,2}):(\d{2})/);
  const hh = matchHora ? matchHora[1].padStart(2, "0") : "00";
  const mm = matchHora ? matchHora[2].padStart(2, "0") : "00";
  const tsSalida = Date.parse(`${matchFecha[1]}-${matchFecha[2]}-${matchFecha[3]}T${hh}:${mm}:00-03:00`);
  if (Number.isNaN(tsSalida)) return false;
  return tsSalida - Date.now() < LIMITE_HORAS_INSCRIPCION * 60 * 60 * 1000;
}

function obtenerFechaArgentinaConOffset(diasOffset: number): { fechaStr: string; diaSemana: number; minutosActuales: number } {
  const base = new Date(Date.now() + diasOffset * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(base);

  const get = (t: string) => parts.find((p) => p.type === t)?.value || "";
  const yyyy = get("year");
  const mm = get("month");
  const dd = get("day");
  const hh = parseInt(get("hour"), 10) || 0;
  const min = parseInt(get("minute"), 10) || 0;
  const wk = get("weekday");
  const mapaDias: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    fechaStr: `${yyyy}-${mm}-${dd}`,
    diaSemana: mapaDias[wk] ?? base.getDay(),
    minutosActuales: hh * 60 + min,
  };
}

function obtenerAhoraArgentina(): { fechaStr: string; diaSemana: number; minutosActuales: number } {
  return obtenerFechaArgentinaConOffset(0);
}

function parseDiasSemana(raw: unknown): number[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
    ).sort((a, b) => a - b);
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(parsed.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
        ).sort((a, b) => a - b);
      }
    } catch { }
  }
  return [];
}

export async function obtenerViajesRecurrentesDB(): Promise<ViajeRecurrenteItem[]> {
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();
  try {
    const raw = await db.orm.public.ViajeRecurrente.orderBy((r) => r.id.asc()).all();
    const lista: ViajeRecurrenteItem[] = raw.map((r: any) => ({
      id: r.id,
      transporteId: r.transporteId,
      partida: r.partida,
      destino: r.destino,
      horaSalida: r.horaSalida,
      horaVuelta: r.horaVuelta,
      diasSemana: parseDiasSemana(r.diasSemana),
      activo: Boolean(r.activo),
      partidaLat: r.partidaLat ?? null,
      partidaLng: r.partidaLng ?? null,
      destinoLat: r.destinoLat ?? null,
      destinoLng: r.destinoLng ?? null,
      createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : undefined,
    }));
    viajesRecurrentesStore.clear();
    lista.forEach((item) => viajesRecurrentesStore.set(item.id, item));
    return lista;
  } catch (err) {
    console.error("[obtenerViajesRecurrentesDB] Error consultando PostgreSQL:", err);
    return Array.from(viajesRecurrentesStore.values()).sort((a, b) => a.id - b.id);
  }
}

let generandoRecurrentesPromise: Promise<{
  creados: number;
  conflictos: number;
  omitidosYaExistentes: number;
  reglasActivasCount: number;
  resumenDiagnostico?: string;
  errorDetalle?: string;
}> | null = null;

async function ejecutarGeneracionViajesRecurrentes(): Promise<{
  creados: number;
  conflictos: number;
  omitidosYaExistentes: number;
  reglasActivasCount: number;
  resumenDiagnostico?: string;
  errorDetalle?: string;
}> {
  try {
    const reglas = await obtenerViajesRecurrentesDB();
    const activas = reglas.filter((r) => r.activo && r.diasSemana.length > 0);
    if (activas.length === 0) {
      return {
        creados: 0,
        conflictos: 0,
        omitidosYaExistentes: 0,
        reglasActivasCount: 0,
        resumenDiagnostico: `Total reglas leídas: ${reglas.length}, activas con días: 0`,
      };
    }

    const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });

    let creados = 0;
    let conflictos = 0;
    let omitidosYaExistentes = 0;
    let ultimoError: string | undefined;
    diagnosticoPorReglaMap.clear();

    const statsPorRegla = new Map<
      number,
      {
        enRango: number;
        sinVehiculo: number;
        omitidoManual: number;
        yaFinalizado: number;
        hoyPasado: number;
        yaExiste: number;
        creados: number;
        conflictos: number;
        ultimoError?: string;
      }
    >();
    for (const regla of activas) {
      statsPorRegla.set(regla.id, {
        enRango: 0,
        sinVehiculo: 0,
        omitidoManual: 0,
        yaFinalizado: 0,
        hoyPasado: 0,
        yaExiste: 0,
        creados: 0,
        conflictos: 0,
      });
    }

    // Generar viajes recurrentes para hoy y los próximos 15 días adelante
    for (let offset = 0; offset <= 15; offset++) {
      const { fechaStr, diaSemana, minutosActuales } = obtenerFechaArgentinaConOffset(offset);

      for (const regla of activas) {
        if (!regla.diasSemana.includes(diaSemana)) continue;
        const st = statsPorRegla.get(regla.id)!;
        st.enRango++;

        const horaSalidaClean = regla.horaSalida.trim();
        const claveDia = `${regla.transporteId}_${fechaStr}_${horaSalidaClean}`;
        if (recurrentesOmitidosPorFechaStore.has(claveDia)) {
          st.omitidoManual++;
          if (!diagnosticoPorReglaMap.has(regla.id)) {
            diagnosticoPorReglaMap.set(regla.id, `Omitido manualmente en fecha ${fechaStr}`);
          }
          continue;
        }

        // Verificar si el vehículo sigue existiendo
        const vehiculoObj = estado.transportes.find((t) => t.id === regla.transporteId);
        if (!vehiculoObj) {
          st.sinVehiculo++;
          diagnosticoPorReglaMap.set(
            regla.id,
            `Vehículo #${regla.transporteId} no encontrado en BD (disponibles: ${estado.transportes
              .map((t) => `#${t.id}:${t.tipo}`)
              .join(", ")})`
          );
          console.warn(
            `[generarViajesRecurrentesDelDiaDB] Transporte #${regla.transporteId} no encontrado para regla #${regla.id}`
          );
          continue;
        }

        // Solo evitar regenerar HOY si ya fue finalizado hoy después de crearse esta regla
        // (nunca bloquear fechas futuras por historiales viejos o pruebas previas)
        if (offset === 0) {
          const reglaCreadaMs = regla.createdAt ? Date.parse(regla.createdAt) : 0;
          const yaFinalizadoHoy = (estado.viajesRealizados || []).some((vr) => {
            if (
              vr.fechaRealizacion !== fechaStr ||
              vr.horaSalida !== horaSalidaClean ||
              vr.transporteTipo.toLowerCase() !== vehiculoObj.tipo.toLowerCase()
            ) {
              return false;
            }
            if (reglaCreadaMs && vr.createdAt) {
              const vrMs = new Date(vr.createdAt).getTime();
              if (!Number.isNaN(vrMs) && vrMs < reglaCreadaMs) {
                return false;
              }
            }
            return true;
          });
          if (yaFinalizadoHoy) {
            st.yaFinalizado++;
            continue;
          }
        }

        // Para hoy (offset === 0), si el horario de salida ya pasó, no crear un viaje vencido
        if (offset === 0) {
          const minSalida = parseHoraEnMinutos(horaSalidaClean);
          if (minutosActuales >= minSalida) {
            st.hoyPasado++;
            continue;
          }
        }

        // Si ya existe un viaje diario para este vehículo en la misma fecha y hora, omitir
        const yaExiste = estado.viajesDiarios.some(
          (v) =>
            v.transporteId === regla.transporteId &&
            (v.fecha || fechaStr) === fechaStr &&
            v.horaSalida.trim() === horaSalidaClean
        );
        if (yaExiste) {
          st.yaExiste++;
          omitidosYaExistentes++;
          diagnosticoPorReglaMap.delete(regla.id);
          continue;
        }

        const res = await crearViajeDiarioDB({
          transporteId: regla.transporteId,
          partida: regla.partida,
          destino: regla.destino,
          partidaLat: regla.partidaLat ?? null,
          partidaLng: regla.partidaLng ?? null,
          destinoLat: regla.destinoLat ?? null,
          destinoLng: regla.destinoLng ?? null,
          horaSalida: horaSalidaClean,
          horaVuelta: regla.horaVuelta.trim(),
          fecha: fechaStr,
          esExclusivo: false,
          publicoEnWeb: true,
          _prefetchedEstado: {
            viajesDiarios: estado.viajesDiarios,
            transportes: estado.transportes,
            skipDiskSave: true,
          },
        });

        if (res.ok && res.viaje) {
          estado.viajesDiarios.push(res.viaje);
          st.creados++;
          diagnosticoPorReglaMap.delete(regla.id);
          creados++;
        } else if (!res.ok) {
          st.conflictos++;
          conflictos++;
          if (res.error) {
            st.ultimoError = res.error;
            ultimoError = res.error;
            if (!diagnosticoPorReglaMap.has(regla.id)) {
              diagnosticoPorReglaMap.set(regla.id, res.error);
            }
            console.warn(`[generarViajesRecurrentesDelDiaDB] Regla #${regla.id} (${fechaStr}): ${res.error}`);
          }
        }
      }
    }

    const resumenPartes: string[] = [];
    for (const regla of activas) {
      const st = statsPorRegla.get(regla.id)!;
      const summary = `Regla #${regla.id} (vehículo #${regla.transporteId}, ${regla.horaSalida}): rango=${st.enRango}, creados=${st.creados}, yaExist=${st.yaExiste}, conflictos=${st.conflictos}, finaliz=${st.yaFinalizado}, hoyPasado=${st.hoyPasado}, omitManual=${st.omitidoManual}, sinVehic=${st.sinVehiculo}${st.ultimoError ? `, err="${st.ultimoError}"` : ""}`;
      resumenPartes.push(summary);
      if (st.creados === 0 && st.yaExiste === 0 && !diagnosticoPorReglaMap.has(regla.id)) {
        diagnosticoPorReglaMap.set(regla.id, summary);
      }
    }

    if (creados > 0) {
      await persistirStoresCompletos();
    }

    return {
      creados,
      conflictos,
      omitidosYaExistentes,
      reglasActivasCount: activas.length,
      resumenDiagnostico: resumenPartes.join(" | "),
      errorDetalle: ultimoError,
    };
  } catch (err: any) {
    console.error("[generarViajesRecurrentesDelDiaDB] Error:", err);
    return {
      creados: 0,
      conflictos: 0,
      omitidosYaExistentes: 0,
      reglasActivasCount: 0,
      errorDetalle: err?.message || "Error inesperado generando viajes diarios.",
    };
  }
}

export async function generarViajesRecurrentesDelDiaDB(options?: {
  esperarYReintentar?: boolean;
}): Promise<{
  creados: number;
  conflictos: number;
  omitidosYaExistentes: number;
  reglasActivasCount: number;
  resumenDiagnostico?: string;
  errorDetalle?: string;
}> {
  if (generandoRecurrentesPromise) {
    const prev = await generandoRecurrentesPromise;
    if (!options?.esperarYReintentar) {
      return prev;
    }
  }
  const p = ejecutarGeneracionViajesRecurrentes().finally(() => {
    if (generandoRecurrentesPromise === p) {
      generandoRecurrentesPromise = null;
    }
  });
  generandoRecurrentesPromise = p;
  return p;
}

export async function guardarViajeRecurrenteDB(input: {
  id?: number | null;
  transporteId: number;
  partida: string;
  destino: string;
  horaSalida: string;
  horaVuelta: string;
  diasSemana: number[];
  activo?: boolean;
  partidaLat?: number | null;
  partidaLng?: number | null;
  destinoLat?: number | null;
  destinoLng?: number | null;
}): Promise<{
  ok: boolean;
  recurrente?: ViajeRecurrenteItem;
  creados?: number;
  conflictos?: number;
  omitidosYaExistentes?: number;
  errorDetalle?: string;
  creadosHoy?: number;
  error?: string;
}> {
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();
  const dias = parseDiasSemana(input.diasSemana);
  if (dias.length === 0) {
    return { ok: false, error: "Seleccioná al menos un día de la semana (Lunes a Domingo)." };
  }
  if (!input.partida?.trim() || !input.destino?.trim()) {
    return { ok: false, error: "El punto de salida y el destino son obligatorios." };
  }
  if (!input.horaSalida?.trim() || !input.horaVuelta?.trim()) {
    return { ok: false, error: "Indicá la hora de salida y de regreso." };
  }
  if (input.horaVuelta.trim() <= input.horaSalida.trim()) {
    return { ok: false, error: "La hora de regreso debe ser posterior a la hora de salida." };
  }

  const targetTransporteId = Number(input.transporteId);
  const activoFinal = input.activo !== undefined ? Boolean(input.activo) : true;
  const diasJson = JSON.stringify(dias);

  // Si se edita o crea de nuevo, limpiar eventual omisión manual de los próximos días para esa hora
  for (let offset = 0; offset <= 15; offset++) {
    const { fechaStr } = obtenerFechaArgentinaConOffset(offset);
    recurrentesOmitidosPorFechaStore.delete(
      `${targetTransporteId}_${fechaStr}_${input.horaSalida.trim()}`
    );
  }

  let itemGuardado: ViajeRecurrenteItem | null = null;

  try {
    if (input.id) {
      const targetId = Number(input.id);
      await db.orm.public.ViajeRecurrente.where({ id: targetId }).update({
        transporteId: targetTransporteId,
        partida: input.partida.trim(),
        destino: input.destino.trim(),
        horaSalida: input.horaSalida.trim(),
        horaVuelta: input.horaVuelta.trim(),
        diasSemana: diasJson,
        activo: activoFinal,
        partidaLat: input.partidaLat ?? null,
        partidaLng: input.partidaLng ?? null,
        destinoLat: input.destinoLat ?? null,
        destinoLng: input.destinoLng ?? null,
      });
      itemGuardado = {
        id: targetId,
        transporteId: targetTransporteId,
        partida: input.partida.trim(),
        destino: input.destino.trim(),
        horaSalida: input.horaSalida.trim(),
        horaVuelta: input.horaVuelta.trim(),
        diasSemana: dias,
        activo: activoFinal,
        partidaLat: input.partidaLat ?? null,
        partidaLng: input.partidaLng ?? null,
        destinoLat: input.destinoLat ?? null,
        destinoLng: input.destinoLng ?? null,
      };
    } else {
      const creado = await db.orm.public.ViajeRecurrente.create({
        transporteId: targetTransporteId,
        partida: input.partida.trim(),
        destino: input.destino.trim(),
        horaSalida: input.horaSalida.trim(),
        horaVuelta: input.horaVuelta.trim(),
        diasSemana: diasJson,
        activo: activoFinal,
        partidaLat: input.partidaLat ?? null,
        partidaLng: input.partidaLng ?? null,
        destinoLat: input.destinoLat ?? null,
        destinoLng: input.destinoLng ?? null,
      });
      itemGuardado = {
        id: creado.id,
        transporteId: targetTransporteId,
        partida: input.partida.trim(),
        destino: input.destino.trim(),
        horaSalida: input.horaSalida.trim(),
        horaVuelta: input.horaVuelta.trim(),
        diasSemana: dias,
        activo: activoFinal,
        partidaLat: input.partidaLat ?? null,
        partidaLng: input.partidaLng ?? null,
        destinoLat: input.destinoLat ?? null,
        destinoLng: input.destinoLng ?? null,
      };
    }
  } catch (dbErr: any) {
    console.error("[guardarViajeRecurrenteDB] Error guardando en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return {
        ok: false,
        error: `No se pudo guardar la programación diaria en PostgreSQL: ${dbErr?.message || "error de base de datos"}`,
      };
    }
    const nextId = input.id
      ? Number(input.id)
      : viajesRecurrentesStore.size > 0
        ? Math.max(...Array.from(viajesRecurrentesStore.keys())) + 1
        : 1;
    itemGuardado = {
      id: nextId,
      transporteId: targetTransporteId,
      partida: input.partida.trim(),
      destino: input.destino.trim(),
      horaSalida: input.horaSalida.trim(),
      horaVuelta: input.horaVuelta.trim(),
      diasSemana: dias,
      activo: activoFinal,
      partidaLat: input.partidaLat ?? null,
      partidaLng: input.partidaLng ?? null,
      destinoLat: input.destinoLat ?? null,
      destinoLng: input.destinoLng ?? null,
    };
  }

  viajesRecurrentesStore.set(itemGuardado.id, itemGuardado);
  ultimoAutoClean = 0;
  await persistirStoresCompletos();

  // Generar inmediatamente esperando cualquier ejecución previa en curso
  const gen = await generarViajesRecurrentesDelDiaDB({ esperarYReintentar: true });

  // Si era una regla nueva y fallaron TODAS las fechas sin existir previamente (ej. conflicto total o error BD),
  // informar el error real y no dejar una regla fantasma sin viajes generados.
  if (!input.id && gen.creados === 0 && gen.omitidosYaExistentes === 0 && (gen.conflictos > 0 || gen.errorDetalle)) {
    try {
      await db.orm.public.ViajeRecurrente.where({ id: itemGuardado.id }).delete();
    } catch { }
    viajesRecurrentesStore.delete(itemGuardado.id);
    await persistirStoresCompletos();
    return {
      ok: false,
      error:
        gen.errorDetalle ||
        "No se pudo generar ninguna fecha porque el vehículo ya tiene viajes superpuestos en esos horarios.",
    };
  }

  return {
    ok: true,
    recurrente: itemGuardado,
    creados: gen.creados,
    conflictos: gen.conflictos,
    omitidosYaExistentes: gen.omitidosYaExistentes,
    errorDetalle: gen.errorDetalle,
    creadosHoy: gen.creados,
  };
}

export async function toggleViajeRecurrenteDB(
  id: number,
  activo: boolean
): Promise<{ ok: boolean; error?: string }> {
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();
  const targetId = Number(id);
  try {
    await db.orm.public.ViajeRecurrente.where({ id: targetId }).update({
      activo: Boolean(activo),
    });
  } catch (dbErr: any) {
    console.error("[toggleViajeRecurrenteDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return { ok: false, error: `No se pudo actualizar en PostgreSQL: ${dbErr?.message || ""}` };
    }
  }
  const existing = viajesRecurrentesStore.get(targetId);
  if (existing) {
    existing.activo = Boolean(activo);
    viajesRecurrentesStore.set(targetId, existing);
  }
  await persistirStoresCompletos();
  ultimoAutoClean = 0;
  if (activo) {
    await generarViajesRecurrentesDelDiaDB({ esperarYReintentar: true });
  }
  return { ok: true };
}

export async function eliminarViajeRecurrenteDB(
  id: number
): Promise<{ ok: boolean; viajesEliminados?: number; error?: string }> {
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();
  if (generandoRecurrentesPromise) {
    await generandoRecurrentesPromise.catch(() => { });
  }
  const targetId = Number(id);

  // Obtener datos de la regla antes de eliminarla para borrar también sus viajes futuros publicados
  let regla: ViajeRecurrenteItem | undefined = viajesRecurrentesStore.get(targetId);
  if (!regla) {
    try {
      const rDb: any = await db.orm.public.ViajeRecurrente.where({ id: targetId }).first();
      if (rDb) {
        regla = {
          id: rDb.id,
          transporteId: rDb.transporteId,
          partida: rDb.partida,
          destino: rDb.destino,
          horaSalida: rDb.horaSalida,
          horaVuelta: rDb.horaVuelta,
          diasSemana: parseDiasSemana(rDb.diasSemana),
          activo: Boolean(rDb.activo),
          partidaLat: rDb.partidaLat ?? null,
          partidaLng: rDb.partidaLng ?? null,
          destinoLat: rDb.destinoLat ?? null,
          destinoLng: rDb.destinoLng ?? null,
        };
      }
    } catch { }
  }

  try {
    await db.orm.public.ViajeRecurrente.where({ id: targetId }).delete();
  } catch (dbErr: any) {
    console.error("[eliminarViajeRecurrenteDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return { ok: false, error: `No se pudo eliminar en PostgreSQL: ${dbErr?.message || ""}` };
    }
  }
  viajesRecurrentesStore.delete(targetId);
  await persistirStoresCompletos();

  // Eliminar los viajes diarios futuros publicados correspondientes a esa programación
  let viajesEliminados = 0;
  if (regla) {
    const hoyStr = obtenerFechaLocalActual();
    const horaObjetivo = (regla.horaSalida || "").trim();
    const otraReglaMismoHorario = Array.from(viajesRecurrentesStore.values()).some(
      (other) =>
        other.id !== targetId &&
        other.activo &&
        other.transporteId === regla!.transporteId &&
        (other.horaSalida || "").trim() === horaObjetivo
    );

    if (!otraReglaMismoHorario) {
      const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
      const viajesAEliminar = estadoActual.viajesDiarios.filter(
        (v) =>
          !v.esExclusivo &&
          v.transporteId === regla!.transporteId &&
          (v.horaSalida || "").trim() === horaObjetivo &&
          (!v.fecha || v.fecha >= hoyStr)
      );

      for (const v of viajesAEliminar) {
        const resDel = await eliminarViajeDiarioDB(v.id);
        if (resDel.ok) {
          viajesEliminados++;
        }
      }
    }
  }

  return { ok: true, viajesEliminados };
}

export async function limpiarViajesPendientesViejosDB(
  transporteId?: number | null
): Promise<{ ok: boolean; eliminados: number; omitidosConPasajeros: number; error?: string }> {
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();
  if (generandoRecurrentesPromise) {
    await generandoRecurrentesPromise.catch(() => { });
  }

  try {
    const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const reglas = await obtenerViajesRecurrentesDB();
    const reglasActivas = reglas.filter((r) => r.activo);

    const hoyStr = obtenerFechaLocalActual();
    const horaActualMin = parseHoraEnMinutos(obtenerHoraLocalActual());
    const filtroTransporteId = transporteId ? Number(transporteId) : null;

    const aceptadosPorViaje = new Set<number>();
    for (const o of estadoActual.ordenes) {
      if (o.viajeDiarioId && o.estado === "ACEPTADA") {
        aceptadosPorViaje.add(o.viajeDiarioId);
      }
    }

    let eliminados = 0;
    let omitidosConPasajeros = 0;

    for (const v of estadoActual.viajesDiarios) {
      if (filtroTransporteId !== null && v.transporteId !== filtroTransporteId) {
        continue;
      }

      const fViaje = v.fecha || hoyStr;
      const esFechaPasada =
        fViaje < hoyStr ||
        (fViaje === hoyStr &&
          Boolean(v.horaSalida) &&
          parseHoraEnMinutos(v.horaSalida) <= horaActualMin);

      const horaViaje = (v.horaSalida || "").trim();
      const tieneReglaActiva = reglasActivas.some(
        (r) => r.transporteId === v.transporteId && (r.horaSalida || "").trim() === horaViaje
      );
      const tieneAceptados = aceptadosPorViaje.has(v.id);

      const esViejoOHuerfano = esFechaPasada || (!v.esExclusivo && !tieneReglaActiva);
      if (!esViejoOHuerfano) {
        continue;
      }

      if (!esFechaPasada && tieneAceptados) {
        omitidosConPasajeros++;
        continue;
      }

      const resDel = await eliminarViajeDiarioDB(v.id);
      if (resDel.ok) {
        eliminados++;
      }
    }

    return { ok: true, eliminados, omitidosConPasajeros };
  } catch (err: any) {
    return {
      ok: false,
      eliminados: 0,
      omitidosConPasajeros: 0,
      error: err?.message || "No se pudieron limpiar los viajes pendientes viejos.",
    };
  }
}

export async function toggleExclusivoViajeDB(
  viajeId: number
): Promise<{ ok: boolean; esExclusivo?: boolean; error?: string }> {
  const targetId = Number(viajeId);
  const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const viaje = estadoActual.viajesDiarios.find((v) => v.id === targetId);
  if (!viaje) {
    return { ok: false, error: "Viaje no encontrado" };
  }
  const nuevoValor = !viaje.esExclusivo;
  if (nuevoValor) {
    exclusivosViajesStore.set(targetId, true);
  } else {
    exclusivosViajesStore.delete(targetId);
  }

  try {
    const raw = await db.orm.public.ViajeDiario.where({ id: targetId }).first();
    if (raw) {
      let nuevoDestino = (raw.destino || "").replace(/\s*\[EXCLUSIVO\]/g, "").trim();
      if (nuevoValor) {
        nuevoDestino = `${nuevoDestino} [EXCLUSIVO]`.trim();
      }
      await db.orm.public.ViajeDiario.where({ id: targetId }).update({ destino: nuevoDestino });
    }
  } catch (dbErr: any) {
    console.error("[toggleExclusivoViajeDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return { ok: false, error: `Error actualizando el viaje en PostgreSQL: ${dbErr?.message || ""}` };
    }
  }

  const mem = store.viajesDiarios.find((v) => v.id === targetId);
  if (mem) mem.esExclusivo = nuevoValor;

  await persistirStoresCompletos();
  return { ok: true, esExclusivo: nuevoValor };
}

export async function togglePublicoWebViajeDB(
  viajeId: number
): Promise<{ ok: boolean; publicoEnWeb?: boolean; error?: string }> {
  const targetId = Number(viajeId);
  const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const viaje = estadoActual.viajesDiarios.find((v) => v.id === targetId);
  if (!viaje) {
    return { ok: false, error: "Viaje no encontrado" };
  }
  const nuevoEstado = !viaje.publicoEnWeb;
  publicoWebViajesStore.set(targetId, nuevoEstado);

  try {
    const raw = await db.orm.public.ViajeDiario.where({ id: targetId }).first();
    if (raw) {
      let nuevoDestino = raw.destino || "";
      if (nuevoEstado) {
        if (!nuevoDestino.includes("[PUBLICO_WEB]")) {
          nuevoDestino = `${nuevoDestino} [PUBLICO_WEB]`.trim();
        }
      } else {
        nuevoDestino = nuevoDestino.replace(/\s*\[PUBLICO_WEB\]/g, "").trim();
      }
      await db.orm.public.ViajeDiario.where({ id: targetId }).update({ destino: nuevoDestino });
    }
  } catch (dbErr: any) {
    console.error("[togglePublicoWebViajeDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return { ok: false, error: `Error actualizando visibilidad en PostgreSQL: ${dbErr?.message || ""}` };
    }
  }

  const mem = store.viajesDiarios.find((v) => v.id === targetId);
  if (mem) {
    mem.publicoEnWeb = nuevoEstado;
  }

  await persistirStoresCompletos();
  return { ok: true, publicoEnWeb: nuevoEstado };
}

export async function marcarViajeComoRealizadoDB(
  viajeId: number
): Promise<{
  ok: boolean;
  error?: string;
  registro?: ViajeRealizadoItem;
  cantPasajeros?: number;
  cantDescartadas?: number;
}> {
  const targetId = Number(viajeId);
  const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const viaje = estadoActual.viajesDiarios.find((v) => v.id === targetId);
  if (!viaje) {
    return { ok: false, error: "Viaje no encontrado." };
  }

  const transporte = estadoActual.transportes.find((t) => t.id === viaje.transporteId);
  const transporteTipo = transporte ? transporte.tipo : "Vehículo";

  // 1. Pasajeros que efectivamente viajaron (SOLO los aceptados / confirmados)
  const pasajerosAceptados = estadoActual.ordenes.filter(
    (o) => o.viajeDiarioId === targetId && o.estado === "ACEPTADA"
  );

  // 2. Solicitudes que quedaron pendientes para este viaje y deben ser descartadas
  const solicitudesPendientes = estadoActual.ordenes.filter(
    (o) => o.viajeDiarioId === targetId && o.estado === "PENDIENTE"
  );

  // Registro del viaje con toda la info de los pasajeros confirmados MENOS las fotos/imágenes
  const pasajerosSinFotos = pasajerosAceptados.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    dni: p.dni,
    telefono: p.telefono,
    motivo: p.motivo,
    partida: p.partida,
    destino: p.destino,
    horaSalida: p.horaSalida,
    fecha: p.fecha,
    acompanante: Boolean(p.acompanante),
    cantidadLugares: p.acompanante ? 2 : 1,
    estado: "PASADO",
    gmail: (p as any).gmail || gmailsPorOrdenStore.get(p.id) || "",
    usuarioId: p.usuarioId,
  }));

  const hoy = obtenerFechaLocalActual();
  const fechaRealizacion = viaje.fecha || fechasViajesStore.get(targetId) || hoy;
  const totalOcupados = pasajerosAceptados.reduce(
    (acc, p) => acc + (p.acompanante ? 2 : 1),
    0
  );
  const pasajerosJson = JSON.stringify(pasajerosSinFotos);

  try {
    // 1. Guardar registro histórico en la tabla ViajeRealizado
    const registro = await db.orm.public.ViajeRealizado.create({
      viajeDiarioId: targetId,
      transporteTipo,
      partida: viaje.partida,
      destino: viaje.destino,
      horaSalida: viaje.horaSalida,
      horaVuelta: viaje.horaVuelta,
      fechaRealizacion,
      totalPasajeros: totalOcupados,
      pasajerosJson,
    });

    // 2. Las solicitudes del viaje que ya partió/concluyó se vacían y eliminan automáticamente de la base de datos
    const ordenesDelViaje = [
      ...pasajerosAceptados,
      ...solicitudesPendientes,
      ...estadoActual.ordenes.filter((o) => o.viajeDiarioId === targetId),
    ];
    for (const p of ordenesDelViaje) {
      try {
        await db.orm.public.Orden.where({ id: p.id }).delete();
      } catch { }
      motivosRechazoStore.delete(p.id);
      gmailsPorOrdenStore.delete(p.id);
      acompanantesStore.delete(p.id);
      familiaresPorOrdenStore.delete(p.id);
    }

    // 3. Eliminar el viaje diario activo en la BD para que desaparezca definitivamente de los viajes publicados hoy
    await db.orm.public.ViajeDiario.where({ id: targetId }).delete();
    fechasViajesStore.delete(targetId);
    exclusivosViajesStore.delete(targetId);
    publicoWebViajesStore.delete(targetId);
    await persistirStoresCompletos();

    // Actualizar en memoria local / fallback: vaciar las órdenes asociadas
    store.ordenes = store.ordenes.filter((o) => o.viajeDiarioId !== targetId);
    store.viajesDiarios = store.viajesDiarios.filter((v) => v.id !== targetId);
    if (!store.viajesRealizados) store.viajesRealizados = [];
    store.viajesRealizados.unshift({
      id: registro.id,
      viajeDiarioId: targetId,
      transporteTipo,
      partida: viaje.partida,
      destino: viaje.destino,
      horaSalida: viaje.horaSalida,
      horaVuelta: viaje.horaVuelta,
      fechaRealizacion,
      totalPasajeros: pasajerosSinFotos.length,
      pasajerosJson,
    });

    return {
      ok: true,
      registro,
      cantPasajeros: pasajerosSinFotos.length,
      cantDescartadas: solicitudesPendientes.length,
    };
  } catch (err: any) {
    console.error("Error al marcar viaje como realizado:", err);
    // Fallback store en memoria
    const nuevoRegistro: ViajeRealizadoItem = {
      id: Date.now(),
      viajeDiarioId: targetId,
      transporteTipo,
      partida: viaje.partida,
      destino: viaje.destino,
      horaSalida: viaje.horaSalida,
      horaVuelta: viaje.horaVuelta,
      fechaRealizacion,
      totalPasajeros: pasajerosSinFotos.length,
      pasajerosJson,
    };
    if (!store.viajesRealizados) store.viajesRealizados = [];
    store.viajesRealizados.unshift(nuevoRegistro);
    fechasViajesStore.delete(targetId);
    exclusivosViajesStore.delete(targetId);
    publicoWebViajesStore.delete(targetId);
    guardarStoresEnDisco();
    // Vaciar órdenes del viaje en memoria
    store.ordenes.forEach((o) => {
      if (o.viajeDiarioId === targetId) {
        motivosRechazoStore.delete(o.id);
        gmailsPorOrdenStore.delete(o.id);
        acompanantesStore.delete(o.id);
      }
    });
    store.ordenes = store.ordenes.filter((o) => o.viajeDiarioId !== targetId);
    store.viajesDiarios = store.viajesDiarios.filter((v) => v.id !== targetId);
    return {
      ok: true,
      registro: nuevoRegistro,
      cantPasajeros: pasajerosSinFotos.length,
      cantDescartadas: solicitudesPendientes.length,
    };
  }
}

export async function crearTransporteDB(input: {
  tipo: string;
  lugaresDisp: number;
  matricula?: string;
}): Promise<TransporteItem> {
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();
  try {
    const creado = await db.orm.public.Transporte.create({
      tipo: input.tipo.trim(),
      lugaresDisp: Number(input.lugaresDisp) || 4,
    });
    if (input.matricula?.trim()) {
      matriculasStore.set(creado.id, input.matricula.trim());
    }
    await persistirStoresCompletos();
    const item: TransporteItem = {
      id: creado.id,
      tipo: creado.tipo,
      lugaresDisp: creado.lugaresDisp,
      matricula: input.matricula?.trim() || null,
    };
    store.transportes.push(item);
    return item;
  } catch (dbErr: any) {
    console.error("[crearTransporteDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      throw new Error(`No se pudo crear el vehículo en PostgreSQL: ${dbErr?.message || "error de base de datos"}`);
    }
    const nextId =
      store.transportes.length > 0 ? Math.max(...store.transportes.map((t) => t.id)) + 1 : 1;
    const nuevo: TransporteItem = {
      id: nextId,
      tipo: input.tipo.trim(),
      lugaresDisp: Number(input.lugaresDisp) || 4,
      matricula: input.matricula?.trim() || null,
    };
    if (input.matricula) {
      matriculasStore.set(nextId, input.matricula.trim());
      await persistirStoresCompletos();
    }
    store.transportes.push(nuevo);
    return nuevo;
  }
}

export async function actualizarTransporteDB(input: {
  id: number;
  tipo: string;
  lugaresDisp: number;
  matricula?: string;
}): Promise<{ ok: boolean; error?: string }> {
  await ensurePostgresSchemaReady();
  await cargarStoresDesdePostgres();
  const targetId = Number(input.id);
  try {
    await db.orm.public.Transporte.where({ id: targetId }).update({
      tipo: input.tipo.trim(),
      lugaresDisp: Number(input.lugaresDisp) || 4,
    });
    if (input.matricula !== undefined) {
      if (input.matricula.trim()) {
        matriculasStore.set(targetId, input.matricula.trim());
      } else {
        matriculasStore.delete(targetId);
      }
    }
    await persistirStoresCompletos();
    const local = store.transportes.find((t) => t.id === targetId);
    if (local) {
      local.tipo = input.tipo.trim();
      local.lugaresDisp = Number(input.lugaresDisp) || 4;
      local.matricula = input.matricula !== undefined ? (input.matricula.trim() || null) : local.matricula;
    }
    return { ok: true };
  } catch (dbErr: any) {
    console.error("[actualizarTransporteDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return {
        ok: false,
        error: `No se pudo actualizar el vehículo en PostgreSQL: ${dbErr?.message || "error de base de datos"}`,
      };
    }
    if (input.matricula !== undefined) {
      if (input.matricula.trim()) {
        matriculasStore.set(targetId, input.matricula.trim());
      } else {
        matriculasStore.delete(targetId);
      }
      await persistirStoresCompletos();
    }
    const local = store.transportes.find((t) => t.id === targetId);
    if (local) {
      local.tipo = input.tipo.trim();
      local.lugaresDisp = Number(input.lugaresDisp) || 4;
      local.matricula = input.matricula !== undefined ? (input.matricula.trim() || null) : local.matricula;
    }
    return { ok: true };
  }
}

export async function eliminarTransporteDB(
  transporteId: number
): Promise<{ ok: boolean; error?: string }> {
  const targetId = Number(transporteId);
  const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const tieneViajesAsociados = estadoActual.viajesDiarios.some(
    (v) => v.transporteId === targetId
  );
  if (tieneViajesAsociados) {
    return {
      ok: false,
      error:
        "No se puede eliminar el transporte porque tiene viajes activos asociados. Reasigne o elimine esos viajes primero.",
    };
  }

  try {
    await db.orm.public.Transporte.where({ id: targetId }).delete();
    matriculasStore.delete(targetId);
    await persistirStoresCompletos();
    store.transportes = store.transportes.filter((t) => t.id !== targetId);
    return { ok: true };
  } catch (dbErr: any) {
    console.error("[eliminarTransporteDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return {
        ok: false,
        error: `No se pudo eliminar el vehículo en PostgreSQL: ${dbErr?.message || "error de base de datos"}`,
      };
    }
    matriculasStore.delete(targetId);
    await persistirStoresCompletos();
    store.transportes = store.transportes.filter((t) => t.id !== targetId);
    return { ok: true };
  }
}

export async function crearOrdenDB(input: {
  nombre: string;
  dni: string;
  imagenes: string;
  partida: string;
  destino: string;
  motivo: string;
  horaSalida: string;
  fecha?: string;
  telefono: string;
  usuarioId?: number | null;
  viajeDiarioId: number | null;
  gmail?: string;
  acompanante?: boolean;
  nroUsuario?: string | null;
  direccionRetiro?: string | null;
  latRetiro?: number | null;
  lngRetiro?: number | null;
  esParaFamiliar?: boolean;
  parentescoFamiliar?: string | null;
  solicitanteNombre?: string | null;
  solicitanteDni?: string | null;
  solicitanteNroUsuario?: string | null;
  solicitanteEmail?: string | null;
}): Promise<{ ok: boolean; orden?: OrdenItem; error?: string }> {
  const hoyStr = obtenerFechaLocalActual();
  const horaActualStr = obtenerHoraLocalActual();
  const fechaHoy = input.fecha?.trim() || hoyStr;

  if (fechaHoy < hoyStr) {
    return {
      ok: false,
      error: "No se puede solicitar un traslado para una fecha pasada. Por favor elija hoy o una fecha posterior.",
    };
  }
  if (fechaHoy === hoyStr && input.horaSalida.trim() <= horaActualStr) {
    return {
      ok: false,
      error: `El horario solicitado (${input.horaSalida.trim()} hs) ya no está disponible porque ya pasó o ya inició el viaje (hora actual: ${horaActualStr} hs).`,
    };
  }

  const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });

  const usuarioEncontrado = input.usuarioId
    ? estadoActual.usuarios.find((u) => u.id === Number(input.usuarioId))
    : null;
  const userGmail = input.gmail?.trim().toLowerCase() || (usuarioEncontrado ? usuarioEncontrado.gmail : undefined);

  const esParaFamiliar = Boolean(input.esParaFamiliar);
  const dniPasajeroNorm = normalizarDni(input.dni);

  // 1. Evitar inscripciones duplicadas en el mismo viaje:
  // - Si es para un familiar, evitar duplicar el mismo DNI de pasajero en ese viaje (permitiendo anotar a un familiar aunque el titular también viaje).
  // - Si es para sí mismo, evitar duplicar con el mismo Gmail (en órdenes propias) o el mismo DNI.
  if (input.viajeDiarioId) {
    const targetViajeId = Number(input.viajeDiarioId);
    if (esParaFamiliar) {
      const yaInscriptoDni =
        dniPasajeroNorm.length > 0 &&
        estadoActual.ordenes.some((o) => {
          return (
            o.viajeDiarioId === targetViajeId &&
            o.estado !== "RECHAZADA" &&
            normalizarDni(o.dni) === dniPasajeroNorm
          );
        });
      if (yaInscriptoDni) {
        return {
          ok: false,
          error: "Ya existe una solicitud registrada o confirmada para ese familiar (DNI) en este viaje.",
        };
      }
    } else if (userGmail) {
      const yaInscripto = estadoActual.ordenes.some((o) => {
        const oGmail = (o.gmail || gmailsPorOrdenStore.get(o.id) || "").trim().toLowerCase();
        const oEsFam = Boolean(o.esParaFamiliar || familiaresPorOrdenStore.get(o.id)?.esParaFamiliar);
        return (
          o.viajeDiarioId === targetViajeId &&
          !oEsFam &&
          oGmail === userGmail &&
          o.estado !== "RECHAZADA"
        );
      });
      if (yaInscripto) {
        return {
          ok: false,
          error: "Ya contás con una solicitud registrada o confirmada para este viaje con tu cuenta de correo.",
        };
      }
    }
  }

  const lugaresRequeridos = input.acompanante ? 2 : 1;
  if (input.viajeDiarioId) {
    const viaje = estadoActual.viajesDiarios.find((v) => v.id === Number(input.viajeDiarioId));
    if (!viaje) {
      return { ok: false, error: "Viaje diario no encontrado." };
    }
    const transporte = estadoActual.transportes.find((t) => t.id === viaje.transporteId);
    // El cupo disponible solo baja cuando el cliente es ACEPTADA (aprobado), sumando 2 si lleva acompañante
    const ocupadosAprobados = estadoActual.ordenes
      .filter((o) => o.viajeDiarioId === viaje.id && o.estado === "ACEPTADA")
      .reduce((acc, o) => acc + (o.acompanante || acompanantesStore.get(o.id) ? 2 : 1), 0);

    if (transporte && ocupadosAprobados + lugaresRequeridos > transporte.lugaresDisp) {
      const disponibles = Math.max(0, transporte.lugaresDisp - ocupadosAprobados);
      return {
        ok: false,
        error:
          lugaresRequeridos === 2 && disponibles === 1
            ? "Solo queda 1 lugar disponible en este viaje y solicitaste 2 (con acompañante)."
            : "Este vehículo ya no cuenta con lugares suficientes disponibles.",
      };
    }
  }

  const esAcompanante = Boolean(input.acompanante);
  const motivoParaGuardar = esAcompanante
    ? `${input.motivo.trim()} [ACOMP]`
    : input.motivo.trim();

  const familiarMeta: FamiliarOrdenData | null = esParaFamiliar
    ? {
        esParaFamiliar: true,
        parentescoFamiliar: input.parentescoFamiliar?.trim() || "Familiar",
        solicitanteNombre:
          input.solicitanteNombre?.trim() || usuarioEncontrado?.nombre || null,
        solicitanteDni:
          input.solicitanteDni?.trim() || usuarioEncontrado?.dni || null,
        solicitanteNroUsuario:
          input.solicitanteNroUsuario?.trim() || usuarioEncontrado?.nroUsuario || null,
        solicitanteEmail:
          input.solicitanteEmail?.trim() || userGmail || usuarioEncontrado?.gmail || null,
      }
    : null;

  try {
    const orden = await db.orm.public.Orden.create({
      nombre: input.nombre.trim(),
      dni: input.dni.trim(),
      imagenes: (input.imagenes || "[]").trim(),
      partida: input.partida.trim(),
      destino: input.destino.trim(),
      motivo: motivoParaGuardar,
      horaSalida: input.horaSalida.trim(),
      fecha: fechaHoy,
      telefono: input.telefono.trim(),
      estado: "PENDIENTE",
      usuarioId: input.usuarioId ? Number(input.usuarioId) : null,
      viajeDiarioId: input.viajeDiarioId ? Number(input.viajeDiarioId) : null,
    });
    if (userGmail) {
      gmailsPorOrdenStore.set(orden.id, userGmail);
    }
    acompanantesStore.set(orden.id, esAcompanante);
    if (familiarMeta) {
      familiaresPorOrdenStore.set(orden.id, familiarMeta);
    }
    if (input.direccionRetiro) {
      direccionesRetiroStore.set(orden.id, {
        direccion: input.direccionRetiro.trim(),
        lat: input.latRetiro != null ? Number(input.latRetiro) : null,
        lng: input.lngRetiro != null ? Number(input.lngRetiro) : null,
      });
    }
    await persistirStoresCompletos();
    return {
      ok: true,
      orden: {
        ...orden,
        motivo: input.motivo.trim(),
        gmail: userGmail,
        acompanante: esAcompanante,
        cantidadLugares: lugaresRequeridos,
        nroUsuario: input.nroUsuario?.trim() || null,
        direccionRetiro: input.direccionRetiro?.trim() || null,
        latRetiro: input.latRetiro != null ? Number(input.latRetiro) : null,
        lngRetiro: input.lngRetiro != null ? Number(input.lngRetiro) : null,
        esParaFamiliar,
        parentescoFamiliar: familiarMeta?.parentescoFamiliar || null,
        solicitanteNombre: familiarMeta?.solicitanteNombre || null,
        solicitanteDni: familiarMeta?.solicitanteDni || null,
        solicitanteNroUsuario: familiarMeta?.solicitanteNroUsuario || null,
        solicitanteEmail: familiarMeta?.solicitanteEmail || null,
      },
    };
  } catch {
    const nextId =
      store.ordenes.length > 0 ? Math.max(...store.ordenes.map((o) => o.id)) + 1 : 101;
    const nuevaOrden: OrdenItem = {
      id: nextId,
      nombre: input.nombre.trim(),
      dni: input.dni.trim(),
      imagenes: (input.imagenes || "[]").trim(),
      partida: input.partida.trim(),
      destino: input.destino.trim(),
      motivo: input.motivo.trim(),
      horaSalida: input.horaSalida.trim(),
      fecha: fechaHoy,
      telefono: input.telefono.trim(),
      estado: "PENDIENTE",
      usuarioId: input.usuarioId ? Number(input.usuarioId) : null,
      viajeDiarioId: input.viajeDiarioId ? Number(input.viajeDiarioId) : null,
      gmail: userGmail,
      acompanante: esAcompanante,
      cantidadLugares: lugaresRequeridos,
      nroUsuario: input.nroUsuario?.trim() || null,
      direccionRetiro: input.direccionRetiro?.trim() || null,
      latRetiro: input.latRetiro != null ? Number(input.latRetiro) : null,
      lngRetiro: input.lngRetiro != null ? Number(input.lngRetiro) : null,
      esParaFamiliar,
      parentescoFamiliar: familiarMeta?.parentescoFamiliar || null,
      solicitanteNombre: familiarMeta?.solicitanteNombre || null,
      solicitanteDni: familiarMeta?.solicitanteDni || null,
      solicitanteNroUsuario: familiarMeta?.solicitanteNroUsuario || null,
      solicitanteEmail: familiarMeta?.solicitanteEmail || null,
    };
    if (userGmail) {
      gmailsPorOrdenStore.set(nextId, userGmail);
    }
    acompanantesStore.set(nextId, esAcompanante);
    if (familiarMeta) {
      familiaresPorOrdenStore.set(nextId, familiarMeta);
    }
    if (input.direccionRetiro) {
      direccionesRetiroStore.set(nextId, {
        direccion: input.direccionRetiro.trim(),
        lat: input.latRetiro != null ? Number(input.latRetiro) : null,
        lng: input.lngRetiro != null ? Number(input.lngRetiro) : null,
      });
    }
    guardarStoresEnDisco();
    store.ordenes.push(nuevaOrden);
    return { ok: true, orden: nuevaOrden };
  }
}

export async function aceptarOrdenDB(
  ordenId: number,
  nuevoEstado = "ACEPTADA",
  motivoRechazo?: string,
  gmail?: string
): Promise<{ ok: boolean; error?: string }> {
  const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const ordenActual = estadoActual.ordenes.find((o) => o.id === Number(ordenId));
  if (!ordenActual) {
    return { ok: false, error: "Solicitud no encontrada." };
  }

  // Si se aprueba al cliente, verificar que todavía queden asientos disponibles en su viaje
  if (nuevoEstado === "ACEPTADA" && ordenActual.viajeDiarioId !== null) {
    const viaje = estadoActual.viajesDiarios.find((v) => v.id === ordenActual.viajeDiarioId);
    if (viaje) {
      const transporte = estadoActual.transportes.find((t) => t.id === viaje.transporteId);
      const lugaresRequeridos =
        ordenActual.acompanante || acompanantesStore.get(ordenActual.id) ? 2 : 1;
      const aprobadosActuales = estadoActual.ordenes
        .filter(
          (o) =>
            o.viajeDiarioId === viaje.id &&
            o.id !== ordenActual.id &&
            o.estado === "ACEPTADA"
        )
        .reduce(
          (acc, o) => acc + (o.acompanante || acompanantesStore.get(o.id) ? 2 : 1),
          0
        );
      if (transporte && aprobadosActuales + lugaresRequeridos > transporte.lugaresDisp) {
        return {
          ok: false,
          error: `El vehículo (${transporte.tipo}) no cuenta con suficientes lugares disponibles (${aprobadosActuales}/${transporte.lugaresDisp} ocupados, se requieren ${lugaresRequeridos}).`,
        };
      }
    }
  }

  if (gmail?.trim() || motivoRechazo) {
    await persistirStoresCompletos();
  }

  try {
    await db.orm.public.Orden.where({ id: Number(ordenId) }).update({
      estado: nuevoEstado,
    });
    const ordenMemoria = store.ordenes.find((o) => o.id === Number(ordenId));
    if (ordenMemoria) {
      ordenMemoria.estado = nuevoEstado;
      if (motivoRechazo) ordenMemoria.motivoRechazo = motivoRechazo.trim();
      if (gmail?.trim()) ordenMemoria.gmail = gmail.trim().toLowerCase();
    }
    return { ok: true };
  } catch (dbErr: any) {
    console.error("[aceptarOrdenDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return { ok: false, error: `Error actualizando solicitud en PostgreSQL: ${dbErr?.message || ""}` };
    }
    const orden = store.ordenes.find((o) => o.id === Number(ordenId));
    if (!orden) return { ok: false, error: "Orden no encontrada." };
    orden.estado = nuevoEstado;
    if (motivoRechazo) orden.motivoRechazo = motivoRechazo.trim();
    if (gmail?.trim()) orden.gmail = gmail.trim().toLowerCase();
    return { ok: true };
  }
}

export async function reubicarOrdenDB(
  ordenId: number,
  viajeDiarioId: number | null,
  aceptarAlReubicar = false
): Promise<{ ok: boolean; error?: string }> {
  const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const orden = estadoActual.ordenes.find((o) => o.id === Number(ordenId));
  if (!orden) {
    return { ok: false, error: "Orden no encontrada." };
  }

  let nuevaPartida = orden.partida;
  let nuevoDestino = orden.destino;
  let nuevaHoraSalida = orden.horaSalida;

  const nuevoEstado = aceptarAlReubicar ? "ACEPTADA" : orden.estado;

  if (viajeDiarioId !== null) {
    const viaje = estadoActual.viajesDiarios.find((v) => v.id === Number(viajeDiarioId));
    if (!viaje) {
      return { ok: false, error: "Viaje no encontrado." };
    }
    const transporte = estadoActual.transportes.find((t) => t.id === viaje.transporteId);
    const lugaresQueOcupa = orden.acompanante ? 2 : 1;
    const ocupadosAprobados = estadoActual.ordenes
      .filter(
        (o) =>
          o.viajeDiarioId === viaje.id &&
          o.id !== orden.id &&
          o.estado === "ACEPTADA"
      )
      .reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
    if (
      transporte &&
      nuevoEstado === "ACEPTADA" &&
      ocupadosAprobados + lugaresQueOcupa > transporte.lugaresDisp
    ) {
      return {
        ok: false,
        error: `El vehículo (${transporte.tipo}) no cuenta con suficientes lugares disponibles para esta solicitud (${lugaresQueOcupa} lugar${lugaresQueOcupa > 1 ? "es" : ""}).`,
      };
    }
    nuevaPartida = viaje.partida;
    nuevoDestino = viaje.destino;
    nuevaHoraSalida = viaje.horaSalida;
  }

  try {
    await db.orm.public.Orden.where({ id: Number(ordenId) }).update({
      viajeDiarioId,
      partida: nuevaPartida,
      destino: nuevoDestino,
      horaSalida: nuevaHoraSalida,
      estado: nuevoEstado,
    });
    return { ok: true };
  } catch (dbErr: any) {
    console.error("[reubicarOrdenDB] Error en PostgreSQL:", dbErr);
    if (hasDatabaseUrl()) {
      return { ok: false, error: `Error reubicando solicitud en PostgreSQL: ${dbErr?.message || ""}` };
    }
    const localOrden = store.ordenes.find((o) => o.id === Number(ordenId));
    if (localOrden) {
      localOrden.viajeDiarioId = viajeDiarioId;
      localOrden.partida = nuevaPartida;
      localOrden.destino = nuevoDestino;
      localOrden.horaSalida = nuevaHoraSalida;
      localOrden.estado = nuevoEstado;
    }
    return { ok: true };
  }
}

export async function eliminarOrdenDB(
  ordenId: number
): Promise<{ ok: boolean; error?: string }> {
  const targetId = Number(ordenId);
  try {
    await db.orm.public.Orden.where({ id: targetId }).delete();
    store.ordenes = store.ordenes.filter((o) => o.id !== targetId);
    motivosRechazoStore.delete(targetId);
    gmailsPorOrdenStore.delete(targetId);
    acompanantesStore.delete(targetId);
    return { ok: true };
  } catch {
    store.ordenes = store.ordenes.filter((o) => o.id !== targetId);
    motivosRechazoStore.delete(targetId);
    gmailsPorOrdenStore.delete(targetId);
    acompanantesStore.delete(targetId);
    return { ok: true };
  }
}

export async function limpiarOrdenesProcesadasDB(): Promise<{
  ok: boolean;
  eliminadas: number;
}> {
  try {
    const ordenesActuales = await db.orm.public.Orden.all();
    const paraEliminar = ordenesActuales.filter(
      (o) => o.estado === "RECHAZADA" || o.estado === "PASADO"
    );
    for (const o of paraEliminar) {
      try {
        await db.orm.public.Orden.where({ id: o.id }).delete();
      } catch { }
      motivosRechazoStore.delete(o.id);
      gmailsPorOrdenStore.delete(o.id);
      acompanantesStore.delete(o.id);
    }
    store.ordenes = store.ordenes.filter(
      (o) => o.estado !== "RECHAZADA" && o.estado !== "PASADO"
    );
    return { ok: true, eliminadas: paraEliminar.length };
  } catch {
    const cantAntes = store.ordenes.length;
    const paraEliminar = store.ordenes.filter(
      (o) => o.estado === "RECHAZADA" || o.estado === "PASADO"
    );
    for (const o of paraEliminar) {
      motivosRechazoStore.delete(o.id);
      gmailsPorOrdenStore.delete(o.id);
      acompanantesStore.delete(o.id);
    }
    store.ordenes = store.ordenes.filter(
      (o) => o.estado !== "RECHAZADA" && o.estado !== "PASADO"
    );
    return { ok: true, eliminadas: cantAntes - store.ordenes.length };
  }
}

export async function vaciarTodasLasOrdenesDB(
  soloSinViaje = false
): Promise<{ ok: boolean; eliminadas: number }> {
  try {
    const ordenesActuales = await db.orm.public.Orden.all();
    const viajesActuales = await db.orm.public.ViajeDiario.all();
    const viajesIds = new Set(viajesActuales.map((v) => v.id));

    const paraEliminar = soloSinViaje
      ? ordenesActuales.filter(
        (o) => !o.viajeDiarioId || !viajesIds.has(o.viajeDiarioId)
      )
      : ordenesActuales;

    for (const o of paraEliminar) {
      try {
        await db.orm.public.Orden.where({ id: o.id }).delete();
      } catch { }
      motivosRechazoStore.delete(o.id);
      gmailsPorOrdenStore.delete(o.id);
      acompanantesStore.delete(o.id);
    }

    if (soloSinViaje) {
      store.ordenes = store.ordenes.filter(
        (o) => o.viajeDiarioId && viajesIds.has(o.viajeDiarioId)
      );
    } else {
      store.ordenes = [];
    }

    return { ok: true, eliminadas: paraEliminar.length };
  } catch {
    const cantAntes = store.ordenes.length;
    if (soloSinViaje) {
      const viajesIds = new Set(store.viajesDiarios.map((v) => v.id));
      store.ordenes = store.ordenes.filter(
        (o) => o.viajeDiarioId && viajesIds.has(o.viajeDiarioId)
      );
    } else {
      store.ordenes = [];
    }
    return { ok: true, eliminadas: cantAntes - store.ordenes.length };
  }
}
