import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEnBD } from "../../../../lib/auth-guard";
import {
  obtenerAlertasSeguridad,
  marcarAlertaLeida,
  desbloquearIp,
  desbloquearUsuario,
  alertasSeguridadStore,
} from "../../../../lib/security-monitor";

export const dynamic = "force-dynamic";

async function verificarAdmin(req: NextRequest) {
  return verificarAccesoEnBD(req, "super");
}

export async function GET(req: NextRequest) {
  const check = await verificarAdmin(req);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const datosSeguridad = obtenerAlertasSeguridad();
  return NextResponse.json(
    {
      ok: true,
      ...datosSeguridad,
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(req: NextRequest) {
  const check = await verificarAdmin(req);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const body = await req.json();
  const { action, id, ip, usuario } = body;

  if (action === "marcar_leida" && id) {
    const ok = marcarAlertaLeida(String(id));
    return NextResponse.json({ ok });
  }

  if (action === "marcar_todas_leidas") {
    alertasSeguridadStore.forEach((a) => (a.leida = true));
    return NextResponse.json({ ok: true });
  }

  if (action === "desbloquear_ip" && ip) {
    desbloquearIp(String(ip));
    return NextResponse.json({ ok: true, mensaje: `IP ${ip} desbloqueada exitosamente.` });
  }

  if (action === "desbloquear_usuario" && usuario) {
    desbloquearUsuario(String(usuario));
    return NextResponse.json({ ok: true, mensaje: `Usuario ${usuario} desbloqueado exitosamente.` });
  }

  return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
}
