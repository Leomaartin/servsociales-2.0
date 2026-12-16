import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, esSuperadminEmail, signSessionToken, SESSION_COOKIE_NAME } from "../../../../lib/auth";
import { loginConGoogleDB, obtenerEstadoGeneral, obtenerPerfilUsuarioDB, normalizarDni, esCuentaGoogle } from "../../../../lib/db-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);

  if (!session || (!session.email && !session.id && !session.nroUsuario && !session.dni)) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }

  const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const userEmail = (session.email || "").toLowerCase().trim();
  const userDni = normalizarDni(session.dni);
  const sesionEsGoogle = Boolean(session.sub);

  // Buscar ESTRICTAMENTE por ID primero (jamás cruzar cuentas Google y Credenciales aunque compartan Gmail)
  let usuarioDb =
    (session.id ? estado.usuarios.find((u) => u.id === session.id) : undefined) ||
    (!sesionEsGoogle && userDni.length >= 6
      ? estado.usuarios.find((u) => !esCuentaGoogle(u) && normalizarDni(u.dni) === userDni)
      : undefined) ||
    (sesionEsGoogle && userEmail.length > 0
      ? estado.usuarios.find((u) => esCuentaGoogle(u) && (u.gmail || "").toLowerCase().trim() === userEmail)
      : undefined);

  if (!usuarioDb && sesionEsGoogle && session.email && session.email.includes("@")) {
    usuarioDb = await loginConGoogleDB({
      nombre: session.name || session.email.split("@")[0],
      gmail: session.email,
      foto: session.picture || null,
      googleId: session.sub || null,
    });
  }

  const perfil = obtenerPerfilUsuarioDB({
    id: usuarioDb?.id || session.id,
  });

  const esGoogle = usuarioDb ? esCuentaGoogle(usuarioDb) : sesionEsGoogle;

  const finalFoto = usuarioDb?.foto ?? perfil?.foto ?? (esGoogle ? session.picture : null) ?? null;
  const finalNro = (usuarioDb as any)?.nroUsuario ?? perfil?.nroUsuario ?? session.nroUsuario ?? null;
  const finalDni = (usuarioDb as any)?.dni ?? perfil?.dni ?? session.dni ?? null;
  const finalTel = (usuarioDb as any)?.telefono ?? perfil?.telefono ?? null;
  const finalDireccion = (usuarioDb as any)?.direccion ?? perfil?.direccion ?? null;
  const finalNombre = usuarioDb?.nombre || perfil?.nombre || session.name || "Usuario";
  const finalEmail = usuarioDb?.gmail ?? perfil?.gmail ?? session.email ?? "";
  const finalEmailClean = finalEmail.toLowerCase().trim();

  // El auto-superadmin por correo solo aplica a cuentas Google (nunca a una cuenta de Credenciales que escriba ese correo en su perfil)
  const esSuperadmin = usuarioDb
    ? usuarioDb.rol === "super" ||
      Boolean(usuarioDb.esSuperadmin) ||
      (esGoogle && (esSuperadminEmail(finalEmailClean) || esSuperadminEmail(userEmail)))
    : Boolean(session.esSuperadmin) ||
      (esGoogle && (esSuperadminEmail(finalEmailClean) || esSuperadminEmail(userEmail)));

  const esAdmin = usuarioDb
    ? esSuperadmin ||
      usuarioDb.rol === "admin" ||
      Boolean(usuarioDb.esAdmin)
    : esSuperadmin || Boolean(session.esAdmin);

  const esMedico = usuarioDb
    ? !esSuperadmin && !esAdmin && (usuarioDb.rol === "medico" || Boolean(usuarioDb.esMedico))
    : !esSuperadmin && !esAdmin && Boolean(session.esMedico);

  const rolFinal = esSuperadmin ? "super" : esAdmin ? "admin" : esMedico ? "medico" : "comun";

  const response = NextResponse.json(
    {
      authenticated: true,
      user: {
        id: usuarioDb ? usuarioDb.id : session.id,
        email: finalEmail,
        gmail: finalEmail,
        name: finalNombre,
        nombre: finalNombre,
        nroUsuario: finalNro,
        dni: finalDni,
        telefono: finalTel,
        direccion: finalDireccion,
        latRetiro: perfil?.latRetiro ?? usuarioDb?.latRetiro ?? null,
        lngRetiro: perfil?.lngRetiro ?? usuarioDb?.lngRetiro ?? null,
        picture: finalFoto,
        foto: finalFoto,
        googleId: usuarioDb?.googleId || session.sub || null,
        esGoogle,
        rol: rolFinal,
        role: esSuperadmin ? "superadmin" : esAdmin ? "administrador" : esMedico ? "medico" : "cliente",
        esMedico,
        esAdmin,
        esSuperadmin,
      },
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );

  // Si la cookie de sesión no tiene el rol actualizado (ej. modificado recientemente en BD), sincronizar cookie
  if (
    Boolean(session.esSuperadmin) !== esSuperadmin ||
    Boolean(session.esAdmin) !== esAdmin ||
    Boolean(session.esMedico) !== esMedico
  ) {
    try {
      const updatedToken = await signSessionToken({
        id: usuarioDb ? usuarioDb.id : session.id,
        email: finalEmail,
        name: finalNombre,
        picture: finalFoto || undefined,
        sub: session.sub,
        dni: finalDni || session.dni || null,
        nroUsuario: finalNro,
        role: esSuperadmin ? "superadmin" : esAdmin ? "administrador" : esMedico ? "medico" : "cliente",
        esMedico,
        esAdmin,
        esSuperadmin,
      });

      response.cookies.set(SESSION_COOKIE_NAME, updatedToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    } catch {}
  }

  return response;
}
