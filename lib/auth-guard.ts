import type { NextRequest } from "next/server";
import { getSessionFromRequest, esSuperadminEmail, type SessionUser } from "./auth";
import { obtenerEstadoGeneral, normalizarDni, esCuentaGoogle } from "./db-service";
import type { UsuarioItem } from "./store";

export type NivelAcceso = "admin" | "super";

export interface ResultadoAcceso {
  ok: boolean;
  status: 200 | 401 | 403;
  error?: string;
  session?: SessionUser;
  usuarioDb?: UsuarioItem;
  estado?: Awaited<ReturnType<typeof obtenerEstadoGeneral>>;
  esAdmin: boolean;
  esSuper: boolean;
}

/**
 * Valida la sesión y consulta el rol REAL actualizado en PostgreSQL.
 * Nunca confía en `nroUsuario === "admin"` ni eleva cuentas de credenciales por correo no verificado.
 */
export async function verificarAccesoEnBD(
  req: NextRequest,
  nivel: NivelAcceso = "admin"
): Promise<ResultadoAcceso> {
  const session = await getSessionFromRequest(req);
  if (!session || (!session.email && !session.id && !session.nroUsuario && !session.dni)) {
    return {
      ok: false,
      status: 401,
      esAdmin: false,
      esSuper: false,
      error:
        nivel === "super"
          ? "No autenticado. Se requieren credenciales de Superadministrador."
          : "No autenticado. Inicie sesión para acceder a las funciones administrativas.",
    };
  }

  const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const sessionEmail = (session.email || "").toLowerCase().trim();
  const sessionDni = normalizarDni(session.dni);
  const sesionEsGoogle = Boolean(session.sub);

  const usuarioDb =
    (session.id ? estado.usuarios.find((u) => u.id === session.id) : undefined) ||
    (!sesionEsGoogle && sessionDni.length >= 6
      ? estado.usuarios.find((u) => !esCuentaGoogle(u) && normalizarDni(u.dni) === sessionDni)
      : undefined) ||
    (sesionEsGoogle && sessionEmail.length > 0
      ? estado.usuarios.find(
          (u) => esCuentaGoogle(u) && (u.gmail || "").toLowerCase().trim() === sessionEmail
        )
      : undefined);

  const emailVerificado = usuarioDb && esCuentaGoogle(usuarioDb)
    ? (usuarioDb.gmail || sessionEmail).toLowerCase().trim()
    : sesionEsGoogle
      ? sessionEmail
      : "";

  const esSuper = usuarioDb
    ? usuarioDb.rol === "super" ||
      Boolean(usuarioDb.esSuperadmin) ||
      (esCuentaGoogle(usuarioDb) && esSuperadminEmail(emailVerificado))
    : sesionEsGoogle && esSuperadminEmail(sessionEmail);

  const esAdmin =
    esSuper ||
    (usuarioDb
      ? usuarioDb.rol === "admin" ||
        Boolean(usuarioDb.esAdmin) ||
        (esCuentaGoogle(usuarioDb) &&
          estado.usuariosAdmin.some(
            (a) => (a.gmail || "").toLowerCase().trim() === emailVerificado
          ))
      : sesionEsGoogle &&
        estado.usuariosAdmin.some((a) => (a.gmail || "").toLowerCase().trim() === sessionEmail));

  if (nivel === "super" && !esSuper) {
    return {
      ok: false,
      status: 403,
      esAdmin,
      esSuper: false,
      error: "Acceso denegado. Se requieren permisos exclusivos de Superadministrador.",
    };
  }

  if (nivel === "admin" && !esAdmin) {
    return {
      ok: false,
      status: 403,
      esAdmin: false,
      esSuper: false,
      error: "Acceso denegado. Se requieren privilegios de administrador.",
    };
  }

  return {
    ok: true,
    status: 200,
    session,
    usuarioDb,
    estado,
    esAdmin,
    esSuper,
  };
}
