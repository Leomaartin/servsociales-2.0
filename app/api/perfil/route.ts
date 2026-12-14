import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "../../../lib/auth";
import {
  actualizarPerfilUsuarioDB,
  obtenerPerfilUsuarioDB,
  obtenerEstadoGeneral,
  normalizarDni,
  esCuentaGoogle,
} from "../../../lib/db-service";
import { sanitizeText, sanitizeIdentifier, validarFotoPerfil } from "../../../lib/security";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);

  if (!session || (!session.email && !session.id && !session.nroUsuario && !session.dni)) {
    return NextResponse.json(
      { ok: false, error: "No autenticado. Por favor iniciá sesión." },
      { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }

  const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
  const userEmail = (session.email || "").toLowerCase().trim();
  const userId = session.id ? Number(session.id) : null;
  const userDni = normalizarDni(session.dni);
  const sesionEsGoogle = Boolean(session.sub);

  // Buscar ESTRICTAMENTE por ID primero (garantiza que Google y Credenciales jamás se crucen)
  const usuarioDb =
    (userId !== null ? estado.usuarios.find((u) => u.id === userId) : undefined) ||
    (!sesionEsGoogle && userDni.length >= 6
      ? estado.usuarios.find((u) => !esCuentaGoogle(u) && normalizarDni(u.dni) === userDni)
      : undefined) ||
    (sesionEsGoogle && userEmail.length > 0
      ? estado.usuarios.find((u) => esCuentaGoogle(u) && (u.gmail || "").toLowerCase().trim() === userEmail)
      : undefined);

  const perfil = obtenerPerfilUsuarioDB({
    id: usuarioDb?.id || userId,
  });

  const esGoogle = usuarioDb ? esCuentaGoogle(usuarioDb) : sesionEsGoogle;

  const finalFoto = usuarioDb?.foto ?? perfil?.foto ?? (esGoogle ? session.picture : null) ?? null;
  const finalNro = (usuarioDb as any)?.nroUsuario ?? perfil?.nroUsuario ?? session.nroUsuario ?? "";
  const finalDni = (usuarioDb as any)?.dni ?? perfil?.dni ?? session.dni ?? "";
  const finalTel = (usuarioDb as any)?.telefono ?? perfil?.telefono ?? "";
  const finalDireccion = (usuarioDb as any)?.direccion ?? perfil?.direccion ?? "";
  const finalNombre = usuarioDb?.nombre || perfil?.nombre || session.name || "";
  const finalEmail = usuarioDb?.gmail ?? perfil?.gmail ?? session.email ?? "";

  return NextResponse.json(
    {
      ok: true,
      perfil: {
        id: usuarioDb ? usuarioDb.id : userId,
        nombre: finalNombre,
        dni: finalDni,
        telefono: finalTel,
        direccion: finalDireccion,
        latRetiro: perfil?.latRetiro ?? usuarioDb?.latRetiro ?? null,
        lngRetiro: perfil?.lngRetiro ?? usuarioDb?.lngRetiro ?? null,
        nroUsuario: finalNro,
        foto: finalFoto,
        gmail: finalEmail,
        esGoogle,
      },
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);

  if (!session || (!session.email && !session.id && !session.nroUsuario)) {
    return NextResponse.json(
      { ok: false, error: "No autenticado. Por favor iniciá sesión." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const { nombre, dni, telefono, direccion, latRetiro, lngRetiro, nroUsuario, foto, gmail } = body;

    if (foto !== undefined && !validarFotoPerfil(foto)) {
      return NextResponse.json(
        { ok: false, error: "La foto de perfil debe ser una imagen válida (JPG, PNG o WebP) de hasta 2 MB." },
        { status: 400 }
      );
    }

    const res = await actualizarPerfilUsuarioDB({
      id: session.id ? Number(session.id) : null,
      gmail: session.email || null,
      nroUsuario: session.nroUsuario || null,
      nombre: nombre ? sanitizeText(nombre, 120) : undefined,
      dni: dni ? sanitizeIdentifier(dni, 20) : undefined,
      telefono: telefono ? sanitizeText(telefono, 30) : undefined,
      direccion: direccion !== undefined ? sanitizeText(direccion, 180) : undefined,
      latRetiro: latRetiro != null && !isNaN(Number(latRetiro)) ? Number(latRetiro) : undefined,
      lngRetiro: lngRetiro != null && !isNaN(Number(lngRetiro)) ? Number(lngRetiro) : undefined,
      nuevoNroUsuario: nroUsuario !== undefined ? sanitizeIdentifier(nroUsuario, 30) : undefined,
      nuevoGmail: gmail !== undefined ? sanitizeText(gmail, 120) : undefined,
      foto: typeof foto === "string" ? foto : foto === null ? null : undefined,
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: res.error || "No se pudo actualizar el perfil." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        mensaje: "Perfil actualizado correctamente.",
        perfil: res.perfil,
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: "Error al procesar la actualización del perfil." },
      { status: 500 }
    );
  }
}
