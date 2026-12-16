import { NextRequest, NextResponse } from "next/server";
import { autenticarUsuarioCredencial } from "../../../../lib/db-service";
import { signSessionToken, SESSION_COOKIE_NAME } from "../../../../lib/auth";
import { sanitizeInternalRedirectUrl } from "../../../../lib/security";
import { getClientIp } from "../../../../lib/rate-limit";
import { registrarActividadSospechosa } from "../../../../lib/security-monitor";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const body = await req.json();
    const { dni, nroUsuario, password, from } = body;
    const identificador = dni || nroUsuario;

    const res = await autenticarUsuarioCredencial({
      dni: identificador,
      password,
    });

    if (!res.ok || !res.user) {
      registrarActividadSospechosa({
        ip,
        usuario: identificador ? String(identificador) : null,
        tipo: "FUERZA_BRUTA_LOGIN",
        puntos: 1,
        ruta: "/api/auth/login",
        detalles: `Fallo de autenticación para DNI/usuario "${identificador || 'vacío'}" desde IP ${ip}.`,
      });

      return NextResponse.json(
        { ok: false, error: res.error || "DNI o contraseña incorrectos." },
        { status: 401 }
      );
    }

    // El login con credenciales (DNI + contraseña) respeta estrictamente el rol de SU propia cuenta
    // y no hereda roles de otra cuenta de Google que pudiera compartir el mismo correo.
    const esSuperadmin =
      res.user.rol === "super" ||
      Boolean(res.user.esSuperadmin);

    const esAdmin =
      esSuperadmin ||
      res.user.rol === "admin" ||
      Boolean(res.user.esAdmin);

    const esMedico =
      !esSuperadmin &&
      !esAdmin &&
      (res.user.rol === "medico" || Boolean(res.user.esMedico));

    const rolFinal = esSuperadmin ? "super" : esAdmin ? "admin" : esMedico ? "medico" : "comun";

    const sessionToken = await signSessionToken({
      id: res.user.id,
      email: res.user.gmail || "",
      name: res.user.nombre,
      dni: res.user.dni || null,
      nroUsuario: res.user.nroUsuario || null,
      role: esSuperadmin ? "superadmin" : esAdmin ? "administrador" : esMedico ? "medico" : "cliente",
      esMedico,
      esAdmin,
      esSuperadmin,
    });

    const safeFrom = from ? sanitizeInternalRedirectUrl(String(from), "/mis-turnos") : "/mis-turnos";
    const defaultRedirect = esSuperadmin ? "/monitoreo" : esAdmin ? "/admin" : esMedico ? "/medico" : safeFrom;

    const response = NextResponse.json({
      ok: true,
      user: {
        id: res.user.id,
        nombre: res.user.nombre,
        dni: res.user.dni || null,
        nroUsuario: res.user.nroUsuario || null,
        gmail: res.user.gmail || "",
        rol: rolFinal,
        role: esSuperadmin ? "superadmin" : esAdmin ? "administrador" : esMedico ? "medico" : "cliente",
        esMedico,
        esAdmin,
        esSuperadmin,
      },
      redirectUrl: defaultRedirect,
    });

    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 días
    });

    return response;
  } catch (err: any) {
    console.error("Error en /api/auth/login:", err);
    return NextResponse.json(
      { ok: false, error: "Ocurrió un error inesperado al iniciar sesión." },
      { status: 500 }
    );
  }
}
