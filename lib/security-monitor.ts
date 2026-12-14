// Monitor de Seguridad y Prevención de Amenazas en Tiempo Real (Edge Compatible)
// ISO 27001 (A.8.16 Monitoreo de actividades, A.8.20 Seguridad de redes)

export type TipoInfraccion =
  | "ACCESO_ADMIN_DENEGADO"
  | "FUERZA_BRUTA_LOGIN"
  | "INYECCION_MALICIOSA"
  | "FLOOD_RATE_LIMIT"
  | "CSRF_FALLIDO"
  | "PROBING_SENSIBLE"
  | "BLOQUEO_AUTOMATICO";

export interface AlertaSeguridad {
  id: string;
  fecha: string;
  timestamp: number;
  ip: string;
  usuario?: string | null;
  tipo: TipoInfraccion;
  nivel: "BAJA" | "MEDIA" | "ALTA" | "CRITICA";
  ruta: string;
  detalles: string;
  bloqueadoHasta?: number | null;
  leida: boolean;
}

interface RegistroInfraccion {
  timestamp: number;
  puntos: number;
  tipo: TipoInfraccion;
  ruta: string;
}

interface BloqueoEntry {
  bloqueadoHasta: number;
  motivo: string;
  usuario?: string | null;
  ip?: string;
  fechaBloqueo: string;
}

// Almacenes en memoria compatibles con Edge Runtime y Node.js
export const ipsBloqueadasStore = new Map<string, BloqueoEntry>();
export const usuariosBloqueadosStore = new Map<string, BloqueoEntry>();
export const infraccionesPorIpStore = new Map<string, RegistroInfraccion[]>();
export const infraccionesPorUsuarioStore = new Map<string, RegistroInfraccion[]>();
export const alertasSeguridadStore: AlertaSeguridad[] = [];

/**
 * Limpia inmediatamente todos los bloqueos e infracciones activas
 */
export function limpiarTodosLosBloqueos() {
  ipsBloqueadasStore.clear();
  usuariosBloqueadosStore.clear();
  infraccionesPorIpStore.clear();
  infraccionesPorUsuarioStore.clear();
}

/**
 * Verifica si una IP o usuario está en la lista de bloqueo activo (Jail)
 */
export function esIpOUsuarioBloqueado(
  ip: string,
  usuarioIdOEmail?: string | null
): { bloqueado: boolean; bloqueadoHasta?: number; motivo?: string } {
  // Solo en entorno local (desarrollo) se eximen IPs de loopback/privadas para no trabar pruebas
  const esIpLocalDev =
    process.env.NODE_ENV !== "production" &&
    (ip === "127.0.0.1" || ip === "::1" || ip === "localhost" || ip.startsWith("192.168.") || ip.startsWith("10."));
  if (esIpLocalDev) {
    return { bloqueado: false };
  }

  const ahora = Date.now();

  // Verificar IP (excepto marcador genérico "unknown" para evitar bloquear usuarios distintos sin IP)
  const bloqueoIp = ip && ip !== "unknown" ? ipsBloqueadasStore.get(ip) : undefined;
  if (bloqueoIp) {
    if (bloqueoIp.bloqueadoHasta > ahora) {
      return {
        bloqueado: true,
        bloqueadoHasta: bloqueoIp.bloqueadoHasta,
        motivo: bloqueoIp.motivo,
      };
    } else {
      ipsBloqueadasStore.delete(ip); // Expirado
    }
  }

  // Verificar Usuario
  if (usuarioIdOEmail) {
    const keyUser = usuarioIdOEmail.toLowerCase().trim();
    const bloqueoUser = usuariosBloqueadosStore.get(keyUser);
    if (bloqueoUser) {
      if (bloqueoUser.bloqueadoHasta > ahora) {
        return {
          bloqueado: true,
          bloqueadoHasta: bloqueoUser.bloqueadoHasta,
          motivo: bloqueoUser.motivo,
        };
      } else {
        usuariosBloqueadosStore.delete(keyUser);
      }
    }
  }

  return { bloqueado: false };
}

/**
 * Registra un evento de actividad sospechosa y aplica bloqueo automático
 * cuando se supera el umbral de tolerancia.
 */
export function registrarActividadSospechosa(params: {
  ip: string;
  usuario?: string | null;
  tipo: TipoInfraccion;
  puntos: number;
  ruta: string;
  detalles: string;
}): { bloqueado: boolean; mensaje?: string } {
  const ahora = Date.now();
  const ventanaMs = 10 * 60 * 1000; // Ventana de evaluación: 10 minutos
  const tiempoBloqueoMs = 30 * 60 * 1000; // Duración del bloqueo: 30 minutos

  // 1. Agregar infracción a la IP
  const listaIp = infraccionesPorIpStore.get(params.ip) || [];
  const listaIpFiltrada = listaIp.filter((i) => ahora - i.timestamp < ventanaMs);
  listaIpFiltrada.push({
    timestamp: ahora,
    puntos: params.puntos,
    tipo: params.tipo,
    ruta: params.ruta,
  });
  infraccionesPorIpStore.set(params.ip, listaIpFiltrada);

  // 2. Agregar infracción al usuario si existe
  let listaUserFiltrada: RegistroInfraccion[] = [];
  const keyUser = params.usuario ? params.usuario.toLowerCase().trim() : null;
  if (keyUser) {
    const listaUser = infraccionesPorUsuarioStore.get(keyUser) || [];
    listaUserFiltrada = listaUser.filter((i) => ahora - i.timestamp < ventanaMs);
    listaUserFiltrada.push({
      timestamp: ahora,
      puntos: params.puntos,
      tipo: params.tipo,
      ruta: params.ruta,
    });
    infraccionesPorUsuarioStore.set(keyUser, listaUserFiltrada);
  }

  const puntosTotalesIp = listaIpFiltrada.reduce((acc, curr) => acc + curr.puntos, 0);
  const puntosTotalesUser = listaUserFiltrada.reduce((acc, curr) => acc + curr.puntos, 0);

  // Umbral: 3 puntos (ej: 1 intento admin denegado = 2pts, 2 intentos = 4pts -> BLOQUEO; o 3 fallos login)
  const UMBRAL_BLOQUEO = 3;
  const debeBloquear = puntosTotalesIp >= UMBRAL_BLOQUEO || puntosTotalesUser >= UMBRAL_BLOQUEO;

  let nivelAlerta: "BAJA" | "MEDIA" | "ALTA" | "CRITICA" = "MEDIA";
  if (params.puntos >= 3 || debeBloquear) {
    nivelAlerta = "CRITICA";
  } else if (params.puntos >= 2) {
    nivelAlerta = "ALTA";
  }

  const fechaIso = new Date().toISOString();
  const fechaLegible = new Date().toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });

  let bloqueadoHasta: number | null = null;

  if (debeBloquear) {
    bloqueadoHasta = ahora + tiempoBloqueoMs;
    const motivoBloqueo = `Bloqueado por acumulación de ${Math.max(puntosTotalesIp, puntosTotalesUser)} puntos de infracción (${params.tipo}).`;

    ipsBloqueadasStore.set(params.ip, {
      bloqueadoHasta,
      motivo: motivoBloqueo,
      usuario: params.usuario,
      fechaBloqueo: fechaLegible,
    });

    if (keyUser) {
      usuariosBloqueadosStore.set(keyUser, {
        bloqueadoHasta,
        motivo: motivoBloqueo,
        ip: params.ip,
        fechaBloqueo: fechaLegible,
      });
    }

    console.warn(
      `🚨 [CENTRO DE SEGURIDAD CEZ] BLOQUEO AUTOMÁTICO APLICADO: IP ${params.ip} (Usuario: ${params.usuario || "Anónimo"}) bloqueado por 30 minutos. Motivo: ${params.detalles}`
    );
  }

  // 3. Crear registro de Alerta para el Administrador
  const nuevaAlerta: AlertaSeguridad = {
    id: `sec_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    fecha: fechaLegible,
    timestamp: ahora,
    ip: params.ip,
    usuario: params.usuario,
    tipo: debeBloquear ? "BLOQUEO_AUTOMATICO" : params.tipo,
    nivel: nivelAlerta,
    ruta: params.ruta,
    detalles: debeBloquear
      ? `BLOQUEO TEMPORAL ACTIVADO: ${params.detalles} (Acumuló ${Math.max(puntosTotalesIp, puntosTotalesUser)} infracciones). IP y usuario suspendidos por 30 min.`
      : params.detalles,
    bloqueadoHasta,
    leida: false,
  };

  alertasSeguridadStore.unshift(nuevaAlerta);

  // Mantener como máximo 150 alertas en memoria
  if (alertasSeguridadStore.length > 150) {
    alertasSeguridadStore.pop();
  }

  return {
    bloqueado: debeBloquear,
    mensaje: debeBloquear ? "Acceso temporalmente restringido por seguridad." : undefined,
  };
}

/**
 * Obtener lista completa de alertas de seguridad
 */
export function obtenerAlertasSeguridad() {
  const noLeidas = alertasSeguridadStore.filter((a) => !a.leida).length;
  const ipsBloqueadas = Array.from(ipsBloqueadasStore.entries())
    .filter(([_, b]) => b.bloqueadoHasta > Date.now())
    .map(([ip, b]) => ({
      ip,
      bloqueadoHasta: b.bloqueadoHasta,
      minutosRestantes: Math.ceil((b.bloqueadoHasta - Date.now()) / 60000),
      motivo: b.motivo,
      usuario: b.usuario,
      fechaBloqueo: b.fechaBloqueo,
    }));

  return {
    alertas: alertasSeguridadStore,
    noLeidas,
    ipsBloqueadas,
  };
}

/**
 * Marcar una alerta como revisada/leída
 */
export function marcarAlertaLeida(id: string) {
  const alerta = alertasSeguridadStore.find((a) => a.id === id);
  if (alerta) {
    alerta.leida = true;
    return true;
  }
  return false;
}

/**
 * Desbloquear manualmente una IP
 */
export function desbloquearIp(ip: string) {
  const borrado = ipsBloqueadasStore.delete(ip);
  infraccionesPorIpStore.delete(ip);
  return borrado;
}

/**
 * Desbloquear manualmente un usuario
 */
export function desbloquearUsuario(usuario: string) {
  const key = usuario.toLowerCase().trim();
  const borrado = usuariosBloqueadosStore.delete(key);
  infraccionesPorUsuarioStore.delete(key);
  return borrado;
}

/**
 * Detector de patrones de ataque comunes en URLs, parámetros o payloads
 */
export function detectarPatronMalicioso(texto: string): { detectado: boolean; patron?: string } {
  if (!texto || typeof texto !== "string") return { detectado: false };

  const patrones = [
    { regex: /<script[\s\S]*?>/i, nombre: "XSS (<script>)" },
    { regex: /javascript:\s*/i, nombre: "XSS (javascript:)" },
    { regex: /onerror\s*=/i, nombre: "XSS (onerror=)" },
    { regex: /onload\s*=/i, nombre: "XSS (onload=)" },
    { regex: /eval\s*\(/i, nombre: "Ejecución de código (eval)" },
    { regex: /(\bunion\b[\s\S]*?\bselect\b)/i, nombre: "Inyección SQL (UNION SELECT)" },
    { regex: /(\bor\b\s+['"\d]+\s*=\s*['"\d]+)/i, nombre: "Inyección SQL (OR 1=1)" },
    { regex: /\.\.\/|\.\.\\/i, nombre: "Path Traversal (../)" },
    { regex: /\/etc\/passwd|\/windows\/system32/i, nombre: "Acceso a archivos del sistema" },
    { regex: /\.env|\.git/i, nombre: "Sondeo de archivos confidenciales (.env / .git)" },
  ];

  for (const p of patrones) {
    if (p.regex.test(texto)) {
      return { detectado: true, patron: p.nombre };
    }
  }

  return { detectado: false };
}
