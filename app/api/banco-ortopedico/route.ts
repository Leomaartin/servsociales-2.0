import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "../../../lib/auth";
import { obtenerEstadoGeneral } from "../../../lib/db-service";
import { sanitizeText, sanitizeIdentifier, validarDataUrlArchivo } from "../../../lib/security";
import {
  listarElementosOrtopedicos,
  crearSolicitudBancoOrtopedico,
} from "../../../lib/banco-ortopedico-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const elementos = await listarElementosOrtopedicos(true);
    return NextResponse.json(
      { ok: true, elementos },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "No se pudo cargar el catálogo del Banco Ortopédico." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (!session.id && !session.email && !session.dni)) {
    return NextResponse.json(
      { error: "Tenés que iniciar sesión para solicitar un elemento del Banco Ortopédico." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const elementoId = Number(body.elementoId);
    const ordenMedica = String(body.ordenMedica || "").trim();

    if (!elementoId || Number.isNaN(elementoId)) {
      return NextResponse.json({ error: "Seleccioná el elemento ortopédico." }, { status: 400 });
    }
    if (!ordenMedica) {
      return NextResponse.json(
        { error: "Es obligatorio adjuntar la foto o PDF de la orden médica." },
        { status: 400 }
      );
    }
    if (!validarDataUrlArchivo(ordenMedica, { permitirPdf: true, maxBytes: 5 * 1024 * 1024 })) {
      return NextResponse.json(
        { error: "El archivo adjunto debe ser una imagen (JPG/PNG/WEBP) o PDF de hasta 5 MB." },
        { status: 400 }
      );
    }

    const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const usuarioDb = session.id
      ? estado.usuarios.find((u) => u.id === session.id)
      : undefined;

    const esParaFamiliar = Boolean(body.esParaFamiliar);
    const parentescoFamiliar = esParaFamiliar
      ? sanitizeText(body.parentescoFamiliar || "", 60)
      : "";

    if (esParaFamiliar && !parentescoFamiliar) {
      return NextResponse.json(
        { error: "Seleccioná el parentesco del familiar para el que solicitás el préstamo." },
        { status: 400 }
      );
    }

    const nombrePaciente = esParaFamiliar
      ? sanitizeText(body.nombrePaciente || "", 120)
      : sanitizeText(body.nombrePaciente || usuarioDb?.nombre || session.name || "", 120);
    const nroUsuarioPaciente = esParaFamiliar
      ? sanitizeText(body.nroUsuarioPaciente || "", 40)
      : sanitizeText(body.nroUsuarioPaciente || usuarioDb?.nroUsuario || session.nroUsuario || "", 40);
    const dniPaciente = esParaFamiliar
      ? sanitizeIdentifier(body.dniPaciente || "", 20)
      : sanitizeIdentifier(body.dniPaciente || usuarioDb?.dni || session.dni || "", 20);
    const telefonoPaciente = esParaFamiliar
      ? sanitizeText(body.telefonoPaciente || "", 30)
      : sanitizeText(body.telefonoPaciente || usuarioDb?.telefono || "", 30);
    const domicilioPaciente = esParaFamiliar
      ? sanitizeText(body.domicilioPaciente || "", 180)
      : sanitizeText(body.domicilioPaciente || usuarioDb?.direccion || "", 180);
    const observaciones = sanitizeText(body.observaciones || "", 400);

    const resultado = await crearSolicitudBancoOrtopedico({
      elementoId,
      usuarioId: usuarioDb?.id ?? session.id ?? null,
      nombrePaciente,
      nroUsuarioPaciente,
      dniPaciente,
      telefonoPaciente,
      domicilioPaciente,
      ordenMedica,
      observaciones,
      esParaFamiliar,
      parentescoFamiliar,
      solicitanteNombre: String(usuarioDb?.nombre || session.name || "").trim(),
      solicitanteDni: String(usuarioDb?.dni || session.dni || "").trim(),
      solicitanteNroUsuario: String(usuarioDb?.nroUsuario || session.nroUsuario || "").trim(),
      solicitanteEmail: String(usuarioDb?.gmail || session.email || "").trim(),
    });

    if (!resultado.ok) {
      return NextResponse.json(
        { error: resultado.error || "No se pudo registrar la solicitud." },
        { status: resultado.status || 400 }
      );
    }

    return NextResponse.json({ ok: true, solicitud: resultado.solicitud });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error al registrar la solicitud de Banco Ortopédico." },
      { status: 500 }
    );
  }
}
