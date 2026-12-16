import { NextResponse, type NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME, esSuperadminEmail } from "./lib/auth";
import { checkRateLimit, getClientIp } from "./lib/rate-limit";
import { validateCsrfOrigin } from "./lib/security";
import {
  esIpOUsuarioBloqueado,
  registrarActividadSospechosa,
  detectarPatronMalicioso,
} from "./lib/security-monitor";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();
  const ip = getClientIp(req);

  // Obtener sesión previa si existe token en cookies
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;
  const usuarioIdentificador = session?.email || session?.nroUsuario || null;

  // =========================================================================
  // 1. VERIFICACIÓN DE BLOQUEO ACTIVO (JAIL / LISTA NEGRA TEMPORAL)
  // =========================================================================
  // En desarrollo local las IPs de loopback no se bloquean; en producción no se exime ninguna IP
  const esIpLocal =
    process.env.NODE_ENV !== "production" &&
    (ip === "127.0.0.1" || ip === "::1" || ip === "localhost" || ip.startsWith("192.168.") || ip.startsWith("10."));
  const estadoBloqueo = !esIpLocal ? esIpOUsuarioBloqueado(ip, usuarioIdentificador) : { bloqueado: false };
  if (estadoBloqueo.bloqueado) {
    const minutosRestantes = estadoBloqueo.bloqueadoHasta
      ? Math.max(1, Math.ceil((estadoBloqueo.bloqueadoHasta - Date.now()) / 60000))
      : 30;

    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        {
          error: "Acceso bloqueado preventivamente por el Centro de Seguridad de la Cooperativa.",
          motivo: estadoBloqueo.motivo || "Reiteradas peticiones sospechosas.",
          minutosRestantes,
        },
        { status: 403 }
      );
    }

    // Para páginas web, redirigir a pantalla informativa
    const blockedUrl = new URL("/login", req.url);
    blockedUrl.searchParams.set("error", "blocked_suspicious");
    blockedUrl.searchParams.set("minutos", String(minutosRestantes));
    return NextResponse.redirect(blockedUrl);
  }

  // =========================================================================
  // 2. DETECCIÓN DE PATRONES MALICIOSOS (XSS, SQLi, Path Traversal, .env)
  // =========================================================================
  const queryCompleta = req.nextUrl.pathname + req.nextUrl.search;
  const deteccionMaliciosa = detectarPatronMalicioso(queryCompleta);
  if (deteccionMaliciosa.detectado) {
    registrarActividadSospechosa({
      ip,
      usuario: usuarioIdentificador,
      tipo: "INYECCION_MALICIOSA",
      puntos: 3,
      ruta: pathname,
      detalles: `Patrón malicioso detectado en URL: ${deteccionMaliciosa.patron}`,
    });

    return NextResponse.json(
      { error: "Petición rechazada por el sistema de seguridad institucional." },
      { status: 400 }
    );
  }

  // =========================================================================
  // 3. LIMITACIÓN DE TASA POR IP (Rate Limiting y Anti-Bots)
  // =========================================================================
  if (pathname.startsWith("/api/")) {
    let policy: "read" | "write" | "auth" = "read";
    if (pathname.startsWith("/api/auth") && pathname !== "/api/auth/me") {
      policy = "auth";
    } else if (method === "POST" || method === "PUT" || method === "DELETE") {
      policy = "write";
    }

    const rateResult = checkRateLimit(req, policy);
    if (!rateResult.allowed) {
      registrarActividadSospechosa({
        ip,
        usuario: usuarioIdentificador,
        tipo: "FLOOD_RATE_LIMIT",
        puntos: 1,
        ruta: pathname,
        detalles: `Excedió límite de peticiones (Política: ${policy}, IP: ${ip}).`,
      });

      return NextResponse.json(
        {
          error: "Límite de peticiones excedido para su dirección IP. Prevención de consultas automatizadas activa.",
          retryAfterSeconds: rateResult.resetSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateResult.resetSeconds),
            "X-RateLimit-Policy": policy,
          },
        }
      );
    }

    // =========================================================================
    // 4. PROTECCIÓN ANTI-CSRF EN PETICIONES MUTANTES (POST, PUT, DELETE)
    // =========================================================================
    if (method === "POST" || method === "PUT" || method === "DELETE") {
      const esOrigenValido = validateCsrfOrigin(req);
      if (!esOrigenValido) {
        registrarActividadSospechosa({
          ip,
          usuario: usuarioIdentificador,
          tipo: "CSRF_FALLIDO",
          puntos: 3,
          ruta: pathname,
          detalles: `Origen no autorizado o alterado (Referer: ${req.headers.get("referer") || "ninguno"}).`,
        });

        return NextResponse.json(
          { error: "Petición bloqueada por seguridad: Validación de origen (Anti-CSRF) fallida." },
          { status: 403 }
        );
      }
    }
  }

  // =========================================================================
  // 5. CONTROL DE ACCESO ESTRICTO: SUPERADMIN Y ADMINISTRACIÓN
  // =========================================================================
  const esRutaSuperadmin =
    pathname.startsWith("/monitoreo") ||
    pathname.startsWith("/superadmin") ||
    pathname.startsWith("/api/superadmin") ||
    pathname.startsWith("/api/admin/seguridad");

  if (esRutaSuperadmin) {
    if (!session) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "No autorizado. Se requieren credenciales de Superadministrador." },
          { status: 401 }
        );
      }
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const esSuper =
      Boolean(session.esSuperadmin) ||
      (Boolean(session.sub) && esSuperadminEmail(session.email));

    if (!esSuper) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "Acceso denegado. Se requieren permisos exclusivos de Superadministrador." },
          { status: 403 }
        );
      }
      const deniedUrl = new URL("/admin", req.url);
      deniedUrl.searchParams.set("error", "superadmin_required");
      return NextResponse.redirect(deniedUrl);
    }
  }

  const esRutaAdmin =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api/admin");

  if (esRutaAdmin && !esRutaSuperadmin) {
    if (!session) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: "No autorizado. Inicie sesión como administrador para continuar." },
          { status: 401 }
        );
      }
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("from", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Permitimos pasar a usuarios autenticados para que /admin (vía /api/auth/me)
    // y los endpoints /api/admin/* validen el rol ACTUALIZADO en PostgreSQL en tiempo real
    // (evitando rechazos por cookie JWT vieja cuando un Superadmin otorga o revoca el rol).
  }

  // =========================================================================
  // 6. ACCESO OBLIGATORIO CON SESIÓN PARA SACAR CUALQUIER TURNO O TRASLADO
  // =========================================================================
  const esRutaTurnos =
    pathname.startsWith("/turnos") ||
    pathname.startsWith("/traslados") ||
    pathname.startsWith("/oftalmologia") ||
    pathname.startsWith("/viajes");

  if (esRutaTurnos && !session) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/superadmin/:path*",
    "/monitoreo/:path*",
    "/turnos/:path*",
    "/traslados/:path*",
    "/oftalmologia/:path*",
    "/viajes/:path*",
    "/api/:path*",
  ],
};
