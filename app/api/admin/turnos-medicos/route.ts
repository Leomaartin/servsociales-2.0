import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEnBD } from "../../../../lib/auth-guard";
import { obtenerEstadoGeneral } from "../../../../lib/db-service";
import { enviarMailTurnoMedicoEstado } from "../../../../lib/email-service";
import {
  listarTodasLasReservasMedicas,
  listarTodosLosMedicos,
  actualizarEstadoReservaMedico,
  reasignarReservaMedico,
  type ReservaTurnoMedicoItem,
} from "../../../../lib/medicos-service";

export const dynamic = "force-dynamic";

async function enriquecerReservasConEmail(reservas: ReservaTurnoMedicoItem[]) {
  try {
    const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const usuarios = estado.usuarios || [];
    return reservas.map((r) => {
      const uPorId = r.usuarioId ? usuarios.find((x) => x.id === r.usuarioId) : undefined;
      const u =
        uPorId ||
        (!r.esParaFamiliar && r.dniPaciente
          ? usuarios.find((x) => x.dni && x.dni.trim() === r.dniPaciente.trim())
          : undefined) ||
        (!r.esParaFamiliar && r.nroUsuarioPaciente
          ? usuarios.find((x) => x.nroUsuario && x.nroUsuario.trim() === r.nroUsuarioPaciente!.trim())
          : undefined);
      return {
        ...r,
        emailPaciente: r.solicitanteEmail || u?.gmail || "",
        solicitanteNombre: r.solicitanteNombre || (r.esParaFamiliar ? uPorId?.nombre || u?.nombre || "" : ""),
        solicitanteDni: r.solicitanteDni || (r.esParaFamiliar ? uPorId?.dni || u?.dni || "" : ""),
        solicitanteNroUsuario:
          r.solicitanteNroUsuario || (r.esParaFamiliar ? uPorId?.nroUsuario || u?.nroUsuario || "" : ""),
        solicitanteEmail: r.solicitanteEmail || (r.esParaFamiliar ? uPorId?.gmail || u?.gmail || "" : ""),
      };
    });
  } catch {
    return reservas.map((r) => ({ ...r, emailPaciente: r.solicitanteEmail || "" }));
  }
}

export async function GET(req: NextRequest) {
  const check = await verificarAccesoEnBD(req, "admin");
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const [reservasRaw, medicos] = await Promise.all([
    listarTodasLasReservasMedicas(),
    listarTodosLosMedicos(),
  ]);
  const reservas = await enriquecerReservasConEmail(reservasRaw);

  return NextResponse.json(
    { ok: true, reservas, medicos },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(req: NextRequest) {
  const check = await verificarAccesoEnBD(req, "admin");
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const body = await req.json();
    const id = Number(body.id);
    const accion = String(body.action || "").trim();
    const motivoRechazo = String(body.motivoRechazo || "").trim();

    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ error: "ID de reserva inválido." }, { status: 400 });
    }

    if (accion !== "aprobar" && accion !== "rechazar" && accion !== "reasignar") {
      return NextResponse.json(
        { error: "Acción inválida. Usá 'aprobar', 'rechazar' o 'reasignar'." },
        { status: 400 }
      );
    }

    if (accion === "reasignar") {
      const nuevoIdMedico = Number(body.nuevoIdMedico);
      const nuevaFecha = body.nuevaFecha ? String(body.nuevaFecha).trim() : undefined;
      const nuevaHora = body.nuevaHora ? String(body.nuevaHora).trim() : undefined;
      const motivoReasignacion = String(body.motivoReasignacion || "").trim();

      if (!nuevoIdMedico || Number.isNaN(nuevoIdMedico)) {
        return NextResponse.json(
          { error: "Seleccioná un profesional válido de la misma especialidad." },
          { status: 400 }
        );
      }

      const resReasig = await reasignarReservaMedico({
        id,
        nuevoIdMedico,
        nuevaFecha,
        nuevaHora,
      });

      if (!resReasig.ok || !resReasig.reserva) {
        return NextResponse.json(
          { error: resReasig.error || "No se pudo reasignar el turno." },
          { status: resReasig.status || 400 }
        );
      }

      const [reservasRaw, medicos] = await Promise.all([
        listarTodasLasReservasMedicas(),
        listarTodosLosMedicos(),
      ]);
      const reservas = await enriquecerReservasConEmail(reservasRaw);
      const actualizada = reservas.find((r) => r.id === id);

      let emailResult: { ok: boolean; simulado?: boolean; error?: string; destino?: string } = {
        ok: false,
        error: "Sin email registrado",
      };

      if (actualizada?.emailPaciente) {
        const mail = await enviarMailTurnoMedicoEstado({
          destinoEmail: actualizada.emailPaciente,
          tipoNotificacion: "REASIGNADO",
          nombrePaciente: actualizada.nombrePaciente,
          dniPaciente: actualizada.dniPaciente,
          nroUsuarioPaciente: actualizada.nroUsuarioPaciente,
          especialidad: actualizada.tipo,
          nombreMedico: resReasig.medicoNuevoNombre || actualizada.nombreMedico || "Profesional",
          nombreMedicoAnterior: resReasig.medicoAnteriorNombre,
          fecha: actualizada.fecha,
          hora: actualizada.hora,
          motivo: motivoReasignacion,
        });
        emailResult = { ...mail, destino: actualizada.emailPaciente };
      }

      return NextResponse.json({
        ok: true,
        reserva: actualizada || resReasig.reserva,
        reservas,
        medicos,
        emailResult,
      });
    }

    const res = await actualizarEstadoReservaMedico({
      id,
      estado: accion === "aprobar" ? "APROBADO" : "RECHAZADO",
      motivoRechazo,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error || "No se pudo actualizar." }, { status: 400 });
    }

    const [reservasRaw, medicos] = await Promise.all([
      listarTodasLasReservasMedicas(),
      listarTodosLosMedicos(),
    ]);
    const reservas = await enriquecerReservasConEmail(reservasRaw);
    const actualizada = reservas.find((r) => r.id === id);

    let emailResult: { ok: boolean; simulado?: boolean; error?: string; destino?: string } = {
      ok: false,
      error: "Sin email registrado",
    };

    if (actualizada?.emailPaciente) {
      const mail = await enviarMailTurnoMedicoEstado({
        destinoEmail: actualizada.emailPaciente,
        tipoNotificacion: accion === "aprobar" ? "APROBADO" : "RECHAZADO",
        nombrePaciente: actualizada.nombrePaciente,
        dniPaciente: actualizada.dniPaciente,
        nroUsuarioPaciente: actualizada.nroUsuarioPaciente,
        especialidad: actualizada.tipo,
        nombreMedico: actualizada.nombreMedico || "Profesional",
        fecha: actualizada.fecha,
        hora: actualizada.hora,
        motivo: accion === "rechazar" ? motivoRechazo : "",
      });
      emailResult = { ...mail, destino: actualizada.emailPaciente };
    }

    return NextResponse.json({
      ok: true,
      reserva: actualizada || res.reserva,
      reservas,
      medicos,
      emailResult,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error actualizando solicitud médica." },
      { status: 500 }
    );
  }
}
