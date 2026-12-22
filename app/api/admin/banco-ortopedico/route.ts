import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEnBD } from "../../../../lib/auth-guard";
import { obtenerEstadoGeneral } from "../../../../lib/db-service";
import {
  listarElementosOrtopedicos,
  listarSolicitudesBancoOrtopedico,
  actualizarSolicitudBancoOrtopedico,
  crearElementoOrtopedico,
  actualizarElementoOrtopedico,
  eliminarElementoOrtopedico,
  type SolicitudBancoOrtopedicoItem,
} from "../../../../lib/banco-ortopedico-service";

export const dynamic = "force-dynamic";

async function enriquecerSolicitudes(solicitudes: SolicitudBancoOrtopedicoItem[]) {
  try {
    const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const usuarios = estado.usuarios || [];
    return solicitudes.map((s) => {
      const uPorId = s.usuarioId ? usuarios.find((x) => x.id === s.usuarioId) : undefined;
      return {
        ...s,
        emailContacto: s.solicitanteEmail || uPorId?.gmail || "",
        solicitanteNombre: s.solicitanteNombre || (s.esParaFamiliar ? uPorId?.nombre || "" : ""),
        solicitanteDni: s.solicitanteDni || (s.esParaFamiliar ? uPorId?.dni || "" : ""),
        solicitanteNroUsuario:
          s.solicitanteNroUsuario || (s.esParaFamiliar ? uPorId?.nroUsuario || "" : ""),
        solicitanteEmail: s.solicitanteEmail || uPorId?.gmail || "",
      };
    });
  } catch {
    return solicitudes.map((s) => ({ ...s, emailContacto: s.solicitanteEmail || "" }));
  }
}

export async function GET(req: NextRequest) {
  const check = await verificarAccesoEnBD(req, "admin");
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const [solicitudesRaw, elementos] = await Promise.all([
      listarSolicitudesBancoOrtopedico(),
      listarElementosOrtopedicos(false),
    ]);
    const solicitudes = await enriquecerSolicitudes(solicitudesRaw);

    return NextResponse.json(
      { ok: true, solicitudes, elementos },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error cargando datos del Banco Ortopédico." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const check = await verificarAccesoEnBD(req, "admin");
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const body = await req.json();
    const action = String(body.action || "").trim();

    if (
      action === "aprobar" ||
      action === "rechazar" ||
      action === "entregar" ||
      action === "devolver"
    ) {
      const res = await actualizarSolicitudBancoOrtopedico({
        id: Number(body.id),
        accion: action,
        motivoRechazo: body.motivoRechazo,
        fechaEntrega: body.fechaEntrega,
        fechaDevolucionPactada: body.fechaDevolucionPactada,
        fechaDevolucionReal: body.fechaDevolucionReal,
        notasAdmin: body.notasAdmin,
      });

      if (!res.ok) {
        return NextResponse.json({ error: res.error || "No se pudo actualizar." }, { status: 400 });
      }
    } else if (action === "crear_elemento") {
      const res = await crearElementoOrtopedico({
        nombre: String(body.nombre || ""),
        categoria: String(body.categoria || "Movilidad"),
        descripcion: String(body.descripcion || ""),
        stockTotal: Number(body.stockTotal) || 1,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error || "No se pudo crear el elemento." }, { status: 400 });
      }
    } else if (action === "actualizar_elemento") {
      const res = await actualizarElementoOrtopedico({
        id: Number(body.id),
        nombre: body.nombre,
        categoria: body.categoria,
        descripcion: body.descripcion,
        stockTotal: body.stockTotal !== undefined ? Number(body.stockTotal) : undefined,
        activo: body.activo !== undefined ? Boolean(body.activo) : undefined,
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error || "No se pudo actualizar el elemento." }, { status: 400 });
      }
    } else if (action === "eliminar_elemento") {
      const res = await eliminarElementoOrtopedico(Number(body.id));
      if (!res.ok) {
        return NextResponse.json({ error: res.error || "No se pudo eliminar el elemento." }, { status: 400 });
      }
    } else {
      return NextResponse.json({ error: "Acción inválida." }, { status: 400 });
    }

    const [solicitudesRaw, elementos] = await Promise.all([
      listarSolicitudesBancoOrtopedico(),
      listarElementosOrtopedicos(false),
    ]);
    const solicitudes = await enriquecerSolicitudes(solicitudesRaw);

    return NextResponse.json({ ok: true, solicitudes, elementos });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error procesando acción de Banco Ortopédico." },
      { status: 500 }
    );
  }
}
