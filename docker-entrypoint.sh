#!/bin/sh
set -e

# Sincronizar esquema de Prisma 8 sin borrar datos si DATABASE_URL está definida
if [ -n "$DATABASE_URL" ]; then
  echo "=> Sincronizando contrato Prisma 8 con PostgreSQL (sin borrar datos)..."
  npx prisma db update --yes || npx prisma db init --yes || echo "⚠ Advertencia: no se pudo sincronizar automáticamente el esquema con PostgreSQL."
else
  echo "⚠ ADVERTENCIA: DATABASE_URL no está definida. Los datos se guardarán solo en memoria temporal y se perderán al redeployar."
fi

# Iniciar servidor Next.js
echo "=> Iniciando Servidor CEZ Servicios Sociales en el puerto ${PORT:-3000}..."
exec "$@"
