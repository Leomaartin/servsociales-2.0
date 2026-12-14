import { NextRequest, NextResponse } from "next/server";
import { registrarUsuarioCredencial } from "../../../../lib/db-service";
import { signSessionToken, SESSION_COOKIE_NAME } from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { nombre, dni, nroUsuario, password, repetirPassword } = body;

    const res = await registrarUsuarioCredencial({
      nombre,
      dni,
      nroUsuario,
      password,
      repetirPassword,
    });

    if (!res.ok || !res.user) {
      return NextResponse.json(
        { ok: false, error: res.error || "No se pudo registrar el usuario." },
        { status: 400 }
      );
    }

    // Generar sesión JWT firmada por defecto con rol sin administración
    const sessionToken = await signSessionToken({
      id: res.user.id,
      email: res.user.gmail,
      name: res.user.nombre,
      dni: res.user.dni || null,
      nroUsuario: res.user.nroUsuario || null,
      role: "cliente",
      esAdmin: false,
      esSuperadmin: false,
    });

    const response = NextResponse.json({
      ok: true,
      user: {
        id: res.user.id,
        nombre: res.user.nombre,
        dni: res.user.dni || null,
        nroUsuario: res.user.nroUsuario || null,
        gmail: res.user.gmail,
        role: "cliente",
        esAdmin: false,
      },
      redirectUrl: "/mis-turnos",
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
    console.error("Error en /api/auth/register:", err);
    return NextResponse.json(
      { ok: false, error: "Ocurrió un error inesperado al procesar el registro." },
      { status: 500 }
    );
  }
}
