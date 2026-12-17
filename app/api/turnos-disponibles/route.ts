import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "../../../lib/auth";
import { obtenerEstadoGeneral } from "../../../lib/db-service";
import {
  TIPOS_MEDICO,
  esTipoMedicoValido,
  listarMedicosYTurnosPorTipo,
  crearReservaTurnoMedico,
} from "../../../lib/medicos-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const tipoParam = (searchParams.get("tipo") || "Oftalmologia").trim();

  if (!esTipoMedicoValido(tipoParam)) {
    return NextResponse.json(
      { error: `Tipo inválido. Permitidos: ${TIPOS_MEDICO.join(", ")}` },
      { status: 400 }
    );
  }

  const { medicos } = await listarMedicosYTurnosPorTipo(tipoParam);

  return NextResponse.json(
    {
      ok: true,
      tipo: tipoParam,
      medicos,
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (!session.id && !session.email && !session.dni)) {
    return NextResponse.json(
      { error: "Tenés que iniciar sesión para reservar un turno." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const idMedico = Number(body.idMedico);
    const fecha = String(body.fecha || "").trim();
    const hora = String(body.hora || "").trim();
    const ordenMedica = String(body.ordenMedica || "").trim();

    if (!idMedico || Number.isNaN(idMedico)) {
      return NextResponse.json({ error: "Profesional inválido." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) {
      return NextResponse.json({ error: "Fecha u horario inválido." }, { status: 400 });
    }
    if (!ordenMedica) {
      return NextResponse.json(
        { error: "Es obligatorio cargar la foto de la orden médica para reservar el turno." },
        { status: 400 }
      );
    }

    const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const usuarioDb = session.id
      ? estado.usuarios.find((u) => u.id === session.id)
      : undefined;

    const esParaFamiliar = Boolean(body.esParaFamiliar);
    const parentescoFamiliar = esParaFamiliar
      ? String(body.parentescoFamiliar || "").trim()
      : "";

    if (esParaFamiliar && !parentescoFamiliar) {
      return NextResponse.json(
        { error: "Seleccioná el parentesco del familiar para el que estás solicitando el turno." },
        { status: 400 }
      );
    }

    const nombrePaciente = esParaFamiliar
      ? String(body.nombrePaciente || "").trim()
      : String(body.nombrePaciente || usuarioDb?.nombre || session.name || "").trim();
    const nroUsuarioPaciente = esParaFamiliar
      ? String(body.nroUsuarioPaciente || "").trim()
      : String(body.nroUsuarioPaciente || usuarioDb?.nroUsuario || "").trim();
    const dniPaciente = esParaFamiliar
      ? String(body.dniPaciente || "").trim()
      : String(body.dniPaciente || usuarioDb?.dni || session.dni || "").trim();
    const telefonoPaciente = esParaFamiliar
      ? String(body.telefonoPaciente || "").trim()
      : String(body.telefonoPaciente || usuarioDb?.telefono || "").trim();

    if (!nombrePaciente) {
      return NextResponse.json(
        {
          error: esParaFamiliar
            ? "Ingresá el nombre y apellido del familiar para solicitar el turno."
            : "Ingresá tu nombre y apellido para solicitar el turno.",
        },
        { status: 400 }
      );
    }
    if (!nroUsuarioPaciente) {
      return NextResponse.json(
        {
          error: esParaFamiliar
            ? "Ingresá el número de usuario / socio del familiar para solicitar el turno."
            : "Ingresá tu número de usuario para solicitar el turno.",
        },
        { status: 400 }
      );
    }
    if (!dniPaciente) {
      return NextResponse.json(
        {
          error: esParaFamiliar
            ? "Ingresá el DNI del familiar para solicitar el turno."
            : "Ingresá tu DNI para solicitar el turno.",
        },
        { status: 400 }
      );
    }

    const solicitanteNombre = String(usuarioDb?.nombre || session.name || "").trim();
    const solicitanteDni = String(usuarioDb?.dni || session.dni || "").trim();
    const solicitanteNroUsuario = String(usuarioDb?.nroUsuario || session.nroUsuario || "").trim();
    const solicitanteEmail = String(usuarioDb?.gmail || session.email || "").trim();

    const resultado = await crearReservaTurnoMedico({
      idMedico,
      fecha,
      hora,
      usuarioId: usuarioDb?.id ?? session.id ?? null,
      nombrePaciente,
      nroUsuarioPaciente,
      dniPaciente,
      telefonoPaciente,
      ordenMedica,
      esParaFamiliar,
      parentescoFamiliar,
      solicitanteNombre,
      solicitanteDni,
      solicitanteNroUsuario,
      solicitanteEmail,
    });

    if (!resultado.ok) {
      return NextResponse.json(
        { error: resultado.error || "No se pudo reservar el turno." },
        { status: resultado.status || 400 }
      );
    }

    return NextResponse.json({ ok: true, reserva: resultado.reserva });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error al registrar la reserva del turno." },
      { status: 500 }
    );
  }
}
