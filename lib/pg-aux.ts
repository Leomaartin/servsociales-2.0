import { Pool } from "pg";

const rawDatabaseUrl = process.env["DATABASE_URL"]
  ?.trim()
  .replace(/^["']|["']$/g, "")
  .trim();

export function hasDatabaseUrl(): boolean {
  return Boolean(rawDatabaseUrl);
}

const SCHEMA_VERSION = 8;

const globalForPgAux = globalThis as unknown as {
  __cezPgAuxPool?: Pool;
  __cezSchemaVersion?: number;
  __cezSchemaPromise?: Promise<boolean> | null;
};

export function resetPostgresSchemaCache(): void {
  globalForPgAux.__cezSchemaVersion = undefined;
  globalForPgAux.__cezSchemaPromise = null;
}

function getPgPool(): Pool | null {
  if (!rawDatabaseUrl) return null;
  if (!globalForPgAux.__cezPgAuxPool) {
    globalForPgAux.__cezPgAuxPool = new Pool({
      connectionString: rawDatabaseUrl,
      max: 5,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
    });
  }
  return globalForPgAux.__cezPgAuxPool;
}

/**
 * Garantiza en tiempo de ejecución que las tablas y columnas auxiliares existan en PostgreSQL
 * (por ejemplo ViajeRecurrente y AppKvStore), evitando fallos silenciosos si `prisma db update`
 * no alcanzó a aplicarse tras un deploy.
 */
export async function ensurePostgresSchemaReady(): Promise<boolean> {
  if (!rawDatabaseUrl) return false;
  if (globalForPgAux.__cezSchemaVersion === SCHEMA_VERSION) return true;
  if (globalForPgAux.__cezSchemaPromise) {
    return globalForPgAux.__cezSchemaPromise;
  }

  const pool = getPgPool();
  if (!pool) return false;

  globalForPgAux.__cezSchemaPromise = (async () => {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS "ViajeRecurrente" (
          "id" SERIAL PRIMARY KEY,
          "transporteId" INTEGER NOT NULL REFERENCES "Transporte"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          "partida" TEXT NOT NULL,
          "destino" TEXT NOT NULL,
          "horaSalida" TEXT NOT NULL,
          "horaVuelta" TEXT NOT NULL,
          "diasSemana" TEXT NOT NULL,
          "activo" BOOLEAN NOT NULL DEFAULT true,
          "partidaLat" DOUBLE PRECISION,
          "partidaLng" DOUBLE PRECISION,
          "destinoLat" DOUBLE PRECISION,
          "destinoLng" DOUBLE PRECISION,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS "ViajeRecurrente_transporteId_idx"
        ON "ViajeRecurrente"("transporteId");
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "AppKvStore" (
          "clave" TEXT PRIMARY KEY,
          "valor" TEXT NOT NULL,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "Medico" (
          "id" SERIAL PRIMARY KEY,
          "usuarioId" INTEGER UNIQUE,
          "tipoMedico" TEXT NOT NULL,
          "nombre" TEXT NOT NULL,
          "horario" TEXT NOT NULL DEFAULT '',
          "foto" TEXT NOT NULL DEFAULT '',
          "descripcion" TEXT NOT NULL DEFAULT '',
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        ALTER TABLE "Medico"
          ADD COLUMN IF NOT EXISTS "foto" TEXT NOT NULL DEFAULT '';
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "Medico"
          ADD COLUMN IF NOT EXISTS "descripcion" TEXT NOT NULL DEFAULT '';
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "Medico"
          ADD COLUMN IF NOT EXISTS "cuposPorTurno" INTEGER NOT NULL DEFAULT 1;
      `).catch(() => {});

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "TurnoDisponible" (
          "id" SERIAL PRIMARY KEY,
          "tipo" TEXT NOT NULL,
          "idMedico" INTEGER NOT NULL REFERENCES "Medico"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          "dias" TEXT NOT NULL,
          "horarios" TEXT NOT NULL,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "TurnoDisponible_idMedico_idx"
        ON "TurnoDisponible"("idMedico");
        CREATE INDEX IF NOT EXISTS "TurnoDisponible_tipo_idx"
        ON "TurnoDisponible"("tipo");
      `).catch(() => {});

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "AgendaFijaMedico" (
          "id" SERIAL PRIMARY KEY,
          "idMedico" INTEGER NOT NULL UNIQUE REFERENCES "Medico"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          "diasSemana" TEXT NOT NULL,
          "horaInicio" TEXT NOT NULL,
          "horaFin" TEXT NOT NULL,
          "duracionMin" INTEGER NOT NULL DEFAULT 30,
          "activo" BOOLEAN NOT NULL DEFAULT true,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "FeriadoMedico" (
          "id" SERIAL PRIMARY KEY,
          "idMedico" INTEGER NOT NULL REFERENCES "Medico"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          "fecha" TEXT NOT NULL,
          "motivo" TEXT NOT NULL DEFAULT 'Feriado',
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE ("idMedico", "fecha")
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "ReservaTurnoMedico" (
          "id" SERIAL PRIMARY KEY,
          "tipo" TEXT NOT NULL,
          "idMedico" INTEGER NOT NULL REFERENCES "Medico"("id") ON DELETE CASCADE ON UPDATE CASCADE,
          "fecha" TEXT NOT NULL,
          "hora" TEXT NOT NULL,
          "usuarioId" INTEGER,
          "nombrePaciente" TEXT NOT NULL DEFAULT '',
          "nroUsuarioPaciente" TEXT NOT NULL DEFAULT '',
          "dniPaciente" TEXT NOT NULL DEFAULT '',
          "telefonoPaciente" TEXT NOT NULL DEFAULT '',
          "ordenMedica" TEXT NOT NULL DEFAULT '',
          "motivoRechazo" TEXT NOT NULL DEFAULT '',
          "estado" TEXT NOT NULL DEFAULT 'EN_REVISION',
          "esParaFamiliar" BOOLEAN NOT NULL DEFAULT false,
          "parentescoFamiliar" TEXT NOT NULL DEFAULT '',
          "solicitanteNombre" TEXT NOT NULL DEFAULT '',
          "solicitanteDni" TEXT NOT NULL DEFAULT '',
          "solicitanteNroUsuario" TEXT NOT NULL DEFAULT '',
          "solicitanteEmail" TEXT NOT NULL DEFAULT '',
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        ALTER TABLE "ReservaTurnoMedico"
          ADD COLUMN IF NOT EXISTS "ordenMedica" TEXT NOT NULL DEFAULT '';
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "ReservaTurnoMedico"
          ADD COLUMN IF NOT EXISTS "motivoRechazo" TEXT NOT NULL DEFAULT '';
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "ReservaTurnoMedico"
          ADD COLUMN IF NOT EXISTS "nroUsuarioPaciente" TEXT NOT NULL DEFAULT '';
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "ReservaTurnoMedico"
          ADD COLUMN IF NOT EXISTS "esParaFamiliar" BOOLEAN NOT NULL DEFAULT false,
          ADD COLUMN IF NOT EXISTS "parentescoFamiliar" TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS "solicitanteNombre" TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS "solicitanteDni" TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS "solicitanteNroUsuario" TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS "solicitanteEmail" TEXT NOT NULL DEFAULT '';
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "ReservaTurnoMedico"
          DROP CONSTRAINT IF EXISTS "ReservaTurnoMedico_idMedico_fecha_hora_key";
      `).catch(() => {});

      await pool.query(`
        DROP INDEX IF EXISTS "ReservaTurnoMedico_activa_unique";
      `).catch(() => {});

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "ElementoOrtopedico" (
          "id" SERIAL PRIMARY KEY,
          "nombre" TEXT NOT NULL,
          "categoria" TEXT NOT NULL DEFAULT 'Movilidad',
          "descripcion" TEXT NOT NULL DEFAULT '',
          "stockTotal" INTEGER NOT NULL DEFAULT 1,
          "activo" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS "SolicitudBancoOrtopedico" (
          "id" SERIAL PRIMARY KEY,
          "elementoId" INTEGER NOT NULL REFERENCES "ElementoOrtopedico"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
          "elementoNombre" TEXT NOT NULL DEFAULT '',
          "usuarioId" INTEGER,
          "nombrePaciente" TEXT NOT NULL DEFAULT '',
          "nroUsuarioPaciente" TEXT NOT NULL DEFAULT '',
          "dniPaciente" TEXT NOT NULL DEFAULT '',
          "telefonoPaciente" TEXT NOT NULL DEFAULT '',
          "domicilioPaciente" TEXT NOT NULL DEFAULT '',
          "ordenMedica" TEXT NOT NULL DEFAULT '',
          "observaciones" TEXT NOT NULL DEFAULT '',
          "estado" TEXT NOT NULL DEFAULT 'EN_REVISION',
          "motivoRechazo" TEXT NOT NULL DEFAULT '',
          "fechaEntrega" TEXT NOT NULL DEFAULT '',
          "fechaDevolucionPactada" TEXT NOT NULL DEFAULT '',
          "fechaDevolucionReal" TEXT NOT NULL DEFAULT '',
          "notasAdmin" TEXT NOT NULL DEFAULT '',
          "esParaFamiliar" BOOLEAN NOT NULL DEFAULT false,
          "parentescoFamiliar" TEXT NOT NULL DEFAULT '',
          "solicitanteNombre" TEXT NOT NULL DEFAULT '',
          "solicitanteDni" TEXT NOT NULL DEFAULT '',
          "solicitanteNroUsuario" TEXT NOT NULL DEFAULT '',
          "solicitanteEmail" TEXT NOT NULL DEFAULT '',
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await pool.query(`
        CREATE INDEX IF NOT EXISTS "SolicitudBancoOrtopedico_usuarioId_idx"
        ON "SolicitudBancoOrtopedico"("usuarioId");
        CREATE INDEX IF NOT EXISTS "SolicitudBancoOrtopedico_elementoId_idx"
        ON "SolicitudBancoOrtopedico"("elementoId");
      `).catch(() => {});

      // Asegurar compatibilidad de columnas/índices en tablas existentes
      await pool.query(`
        ALTER TABLE "Usuario" DROP CONSTRAINT IF EXISTS "Usuario_gmail_key";
        DROP INDEX IF EXISTS "Usuario_gmail_key";
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "Usuario"
          ADD COLUMN IF NOT EXISTS "rol" TEXT NOT NULL DEFAULT 'comun',
          ADD COLUMN IF NOT EXISTS "dni" TEXT,
          ADD COLUMN IF NOT EXISTS "direccion" TEXT,
          ADD COLUMN IF NOT EXISTS "latRetiro" DOUBLE PRECISION,
          ADD COLUMN IF NOT EXISTS "lngRetiro" DOUBLE PRECISION,
          ADD COLUMN IF NOT EXISTS "nroUsuario" TEXT,
          ADD COLUMN IF NOT EXISTS "passwordHash" TEXT,
          ADD COLUMN IF NOT EXISTS "googleId" TEXT,
          ADD COLUMN IF NOT EXISTS "foto" TEXT,
          ADD COLUMN IF NOT EXISTS "telefono" TEXT,
          ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "ViajeDiario"
          ADD COLUMN IF NOT EXISTS "partidaLat" DOUBLE PRECISION,
          ADD COLUMN IF NOT EXISTS "partidaLng" DOUBLE PRECISION,
          ADD COLUMN IF NOT EXISTS "destinoLat" DOUBLE PRECISION,
          ADD COLUMN IF NOT EXISTS "destinoLng" DOUBLE PRECISION;
      `).catch(() => {});

      await pool.query(`
        ALTER TABLE "Orden"
          ADD COLUMN IF NOT EXISTS "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
          ADD COLUMN IF NOT EXISTS "nombre" TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS "fecha" TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS "usuarioId" INTEGER;
      `).catch(() => {});

      // Sincronizar secuencias SERIAL en caso de backups/restauraciones manuales
      const tablasConId = [
        "Usuario",
        "Transporte",
        "ViajeDiario",
        "Orden",
        "ViajeRealizado",
        "ViajeRecurrente",
        "Medico",
        "TurnoDisponible",
        "AgendaFijaMedico",
        "FeriadoMedico",
        "ReservaTurnoMedico",
        "ElementoOrtopedico",
        "SolicitudBancoOrtopedico",
      ];
      for (const tabla of tablasConId) {
        await pool
          .query(
            `SELECT setval(pg_get_serial_sequence('"${tabla}"', 'id'), COALESCE((SELECT MAX("id") FROM "${tabla}"), 0) + 1, false)`
          )
          .catch(() => {});
      }

      globalForPgAux.__cezSchemaVersion = SCHEMA_VERSION;
      globalForPgAux.__cezSchemaPromise = null;
      return true;
    } catch (err) {
      console.error("[pg-aux] Error asegurando esquema PostgreSQL:", err);
      globalForPgAux.__cezSchemaPromise = null;
      return false;
    }
  })();

  return globalForPgAux.__cezSchemaPromise;
}

export async function leerKvStorePG(clave: string): Promise<string | null> {
  const pool = getPgPool();
  if (!pool) return null;
  try {
    await ensurePostgresSchemaReady();
    const res = await pool.query<{ valor: string }>(
      `SELECT "valor" FROM "AppKvStore" WHERE "clave" = $1 LIMIT 1`,
      [clave]
    );
    return res.rows[0]?.valor ?? null;
  } catch (err) {
    console.error(`[pg-aux] Error leyendo AppKvStore(${clave}):`, err);
    return null;
  }
}

export async function escribirKvStorePG(clave: string, valor: string): Promise<boolean> {
  const pool = getPgPool();
  if (!pool) return false;
  try {
    await ensurePostgresSchemaReady();
    await pool.query(
      `INSERT INTO "AppKvStore" ("clave", "valor", "updatedAt")
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT ("clave") DO UPDATE SET
         "valor" = EXCLUDED."valor",
         "updatedAt" = CURRENT_TIMESTAMP`,
      [clave, valor]
    );
    return true;
  } catch (err) {
    console.error(`[pg-aux] Error escribiendo AppKvStore(${clave}):`, err);
    return false;
  }
}
