import { NextRequest } from "next/server";

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// Almacén en memoria por IP y política
const rateLimitStores = {
  read: new Map<string, RateLimitEntry>(),
  write: new Map<string, RateLimitEntry>(),
  auth: new Map<string, RateLimitEntry>(),
};

// Políticas realistas de limitación de tasa por minuto
const POLICIES = {
  read: { maxRequests: 180, windowMs: 60 * 1000 },  // Consultas de viajes y lecturas generales (~3 req/seg)
  write: { maxRequests: 50, windowMs: 60 * 1000 },  // Carga de formularios, mutaciones y acciones
  auth: { maxRequests: 35, windowMs: 60 * 1000 },   // Intentos de login e intercambios de tokens
};

// Limpieza periódica de IPs inactivas cada 60 segundos
let ultimoCleanup = Date.now();
function limpiarStoresExpirados() {
  const ahora = Date.now();
  if (ahora - ultimoCleanup < 60000) return;
  ultimoCleanup = ahora;

  (Object.keys(rateLimitStores) as Array<keyof typeof rateLimitStores>).forEach((tipo) => {
    const store = rateLimitStores[tipo];
    for (const [ip, entry] of store.entries()) {
      if (entry.resetTime < ahora) {
        store.delete(ip);
      }
    }
  });
}

/**
 * Obtiene la dirección IP real del cliente detrás de proxies o balanceadores
 */
export function getClientIp(req: NextRequest): string {
  // Confiar en cf-connecting-ip solo si existe cf-ray (tráfico legítimo vía Cloudflare)
  const cfRay = req.headers.get("cf-ray");
  const cfIp = cfRay ? req.headers.get("cf-connecting-ip") : null;
  if (cfIp) return cfIp.trim();

  const reqIp = (req as unknown as { ip?: string }).ip;
  if (reqIp) return reqIp.trim();

  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const hops = forwardedFor
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    // Tomar el último salto confiable agregado por el proxy inverso antes de llegar al contenedor
    if (hops.length > 0) {
      return hops[hops.length - 1];
    }
  }

  return process.env.NODE_ENV === "production" ? "unknown" : "127.0.0.1";
}

/**
 * Evalúa el límite de velocidad por IP para la política especificada.
 * En desarrollo local (no producción), permite un umbral holgado para pruebas.
 */
export function checkRateLimit(
  req: NextRequest,
  policyType: "read" | "write" | "auth" = "read"
): { allowed: boolean; remaining: number; resetSeconds: number } {
  limpiarStoresExpirados();

  const ip = getClientIp(req);

  // Nunca eximir IPs spoofeadas como 127.0.0.1 en producción
  const esLocal = process.env.NODE_ENV !== "production";
  const limiteEfectivo = esLocal ? 600 : POLICIES[policyType].maxRequests;
  const ventanaMs = POLICIES[policyType].windowMs;

  const store = rateLimitStores[policyType];
  const ahora = Date.now();

  const entry = store.get(ip);

  if (!entry || entry.resetTime < ahora) {
    store.set(ip, {
      count: 1,
      resetTime: ahora + ventanaMs,
    });
    return {
      allowed: true,
      remaining: limiteEfectivo - 1,
      resetSeconds: Math.ceil(ventanaMs / 1000),
    };
  }

  entry.count += 1;
  const resetSeconds = Math.max(1, Math.ceil((entry.resetTime - ahora) / 1000));

  if (entry.count > limiteEfectivo) {
    return {
      allowed: false,
      remaining: 0,
      resetSeconds,
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, limiteEfectivo - entry.count),
    resetSeconds,
  };
}
