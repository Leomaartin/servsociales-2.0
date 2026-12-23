import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEnBD } from "../../../../lib/auth-guard";
import {
  TIPOS_MEDICO,
  esTipoMedicoValido,
  obtenerMedicoPorUsuarioId,
  guardarPerfilMedico,
  listarTurnosDeMedico,
  guardarTurnoDisponible,
  eliminarTurnoDisponible,
  normalizarHorariosLista,
  obtenerAgendaFijaMedico,
  guardarAgendaFijaMedico,
  sincronizarAgendaFija3Semanas,
  listarFeriadosMedico,
  marcarFeriadoMedico,
  quitarFeriadoMedico,
  listarReservasDeMedico,
} from "../../../../lib/medicos-service";

export const dynamic = "force-dynamic";

async function construirRespuestaMedico(usuario: {
  id: number;
  nombre: string;
  gmail?: string;
  rol?: string;
}) {
  const medico = await obtenerMedicoPorUsuarioId(usuario.id);
  if (medico) {
    await sincronizarAgendaFija3Semanas(medico, false);
  }
  const [turnosDisponibles, agendaFija, feriados, reservas] = medico
    ? await Promise.all([
        listarTurnosDeMedico(medico.id),
        obtenerAgendaFijaMedico(medico.id),
        listarFeriadosMedico(medico.id),
        listarReservasDeMedico(medico.id),
      ])
    : [[], null, [], []];

  return {
    ok: true,
    usuario: {
      id: usuario.id,
      nombre: usuario.nombre,
      gmail: usuario.gmail || "",
      rol: usuario.rol || "medico",
    },
    medico,
    turnosDisponibles,
    agendaFija,
    feriados,
    reservas,
    tiposPermitidos: TIPOS_MEDICO,
  };
}

export async function GET(req: NextRequest) {
  const check = await verificarAccesoEnBD(req, "medico");
  if (!check.ok) {
    return NextResponse.json(
      { error: check.error || "Acceso restringido a médicos." },
      { status: check.status }
    );
  }

  const usuarioEfectivo = check.usuarioDb || {
    id: check.session?.id || 0,
    nombre: check.session?.name || "Médico",
    gmail: check.session?.email || "",
    rol: "medico",
  };

  if (!usuarioEfectivo.id) {
    return NextResponse.json(
      { error: "No se pudo identificar tu cuenta de usuario. Cerrá sesión y volvé a ingresar." },
      { status: 401 }
    );
  }

  const payload = await construirRespuestaMedico(usuarioEfectivo);
  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
  });
}

export async function POST(req: NextRequest) {
  const check = await verificarAccesoEnBD(req, "medico");
  if (!check.ok) {
    return NextResponse.json(
      { error: check.error || "Acceso restringido a médicos." },
      { status: check.status }
    );
  }

  const usuarioEfectivo = check.usuarioDb || {
    id: check.session?.id || 0,
    nombre: check.session?.name || "Médico",
    gmail: check.session?.email || "",
    rol: "medico",
  };

  if (!usuarioEfectivo.id) {
    return NextResponse.json(
      { error: "No se pudo identificar tu cuenta de usuario. Cerrá sesión y volvé a ingresar." },
      { status: 401 }
    );
  }

  const usuarioId = usuarioEfectivo.id;

  try {
    const body = await req.json();
    const { action } = body;

    if (action === "guardar_perfil") {
      const { tipoMedico, nombre, horario, foto, descripcion, cuposPorTurno } = body;

      if (!tipoMedico || !esTipoMedicoValido(String(tipoMedico))) {
        return NextResponse.json(
          { error: `Especialización inválida. Opciones válidas: ${TIPOS_MEDICO.join(", ")}.` },
          { status: 400 }
        );
      }

      const nombreFinal = String(nombre || usuarioEfectivo.nombre || "").trim();
      if (!nombreFinal) {
        return NextResponse.json({ error: "Ingresá tu nombre profesional." }, { status: 400 });
      }

      await guardarPerfilMedico({
        usuarioId,
        tipoMedico,
        nombre: nombreFinal,
        horario: String(horario || "").trim(),
        foto: String(foto || "").trim(),
        descripcion: String(descripcion || "").trim(),
        cuposPorTurno: cuposPorTurno !== undefined ? Number(cuposPorTurno) : undefined,
      });

      const payload = await construirRespuestaMedico(usuarioEfectivo);
      return NextResponse.json(payload);
    }

    if (action === "guardar_agenda_fija") {
      const medico = await obtenerMedicoPorUsuarioId(usuarioId);
      if (!medico) {
        return NextResponse.json(
          { error: "Primero guardá tu perfil y especialización médica." },
          { status: 400 }
        );
      }

      const diasSemana: number[] = Array.isArray(body.diasSemana)
        ? body.diasSemana.map(Number)
        : [];
      const horaInicio = String(body.horaInicio || "09:00").trim();
      const horaFin = String(body.horaFin || "15:00").trim();
      const duracionMin = Number(body.duracionMin) || 30;
      const activo = body.activo !== false;

      if (activo && diasSemana.length === 0) {
        return NextResponse.json(
          { error: "Seleccioná al menos un día de la semana para el horario fijo." },
          { status: 400 }
        );
      }
      if (!/^\d{2}:\d{2}$/.test(horaInicio) || !/^\d{2}:\d{2}$/.test(horaFin) || horaFin <= horaInicio) {
        return NextResponse.json(
          { error: "Ingresá un rango horario válido (la hora de fin debe ser posterior a la de inicio)." },
          { status: 400 }
        );
      }

      await guardarAgendaFijaMedico({
        medico,
        diasSemana,
        horaInicio,
        horaFin,
        duracionMin,
        activo,
      });

      const payload = await construirRespuestaMedico(usuarioEfectivo);
      return NextResponse.json(payload);
    }

    if (action === "marcar_feriado") {
      const medico = await obtenerMedicoPorUsuarioId(usuarioId);
      if (!medico) {
        return NextResponse.json(
          { error: "Primero guardá tu perfil y especialización médica." },
          { status: 400 }
        );
      }

      const fecha = String(body.fecha || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return NextResponse.json({ error: "Fecha inválida para feriado." }, { status: 400 });
      }

      await marcarFeriadoMedico({
        idMedico: medico.id,
        fecha,
        motivo: String(body.motivo || "Feriado").trim(),
      });

      const payload = await construirRespuestaMedico(usuarioEfectivo);
      return NextResponse.json(payload);
    }

    if (action === "quitar_feriado") {
      const medico = await obtenerMedicoPorUsuarioId(usuarioId);
      if (!medico) {
        return NextResponse.json({ error: "Perfil médico no encontrado." }, { status: 404 });
      }

      const fecha = String(body.fecha || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return NextResponse.json({ error: "Fecha inválida." }, { status: 400 });
      }

      await quitarFeriadoMedico({ idMedico: medico.id, fecha });
      // Si tiene agenda fija activa, regenera el día si corresponde a su semana habitual
      await sincronizarAgendaFija3Semanas(medico, false);

      const payload = await construirRespuestaMedico(usuarioEfectivo);
      return NextResponse.json(payload);
    }

    if (action === "guardar_turno") {
      const medico = await obtenerMedicoPorUsuarioId(usuarioId);
      if (!medico) {
        return NextResponse.json(
          { error: "Primero guardá tu perfil y especialización médica antes de cargar horarios." },
          { status: 400 }
        );
      }

      const dias = String(body.dias || "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dias)) {
        return NextResponse.json(
          { error: "Seleccioná una fecha válida (YYYY-MM-DD) en el calendario." },
          { status: 400 }
        );
      }

      const horariosNorm = normalizarHorariosLista(body.horarios);
      if (!horariosNorm) {
        return NextResponse.json(
          { error: "Agregá al menos un horario válido (formato HH:MM) para ese día." },
          { status: 400 }
        );
      }

      // Si estaba marcado como feriado, quitar marca de feriado al habilitar horarios manualmente
      await quitarFeriadoMedico({ idMedico: medico.id, fecha: dias });
      await guardarTurnoDisponible({
        idMedico: medico.id,
        tipo: medico.tipoMedico,
        dias,
        horarios: horariosNorm,
      });

      const payload = await construirRespuestaMedico(usuarioEfectivo);
      return NextResponse.json(payload);
    }

    if (action === "eliminar_turno") {
      const medico = await obtenerMedicoPorUsuarioId(usuarioId);
      if (!medico) {
        return NextResponse.json({ error: "Perfil médico no encontrado." }, { status: 404 });
      }

      const turnoId = Number(body.id);
      if (!turnoId || Number.isNaN(turnoId)) {
        return NextResponse.json({ error: "ID de turno inválido." }, { status: 400 });
      }

      await eliminarTurnoDisponible({ id: turnoId, idMedico: medico.id });
      const payload = await construirRespuestaMedico(usuarioEfectivo);
      return NextResponse.json(payload);
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error procesando solicitud del perfil médico." },
      { status: 500 }
    );
  }
}
