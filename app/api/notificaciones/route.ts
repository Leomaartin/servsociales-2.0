import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "../../../lib/auth";
import { obtenerEstadoGeneral } from "../../../lib/db-service";
import { listarReservasMedicasDeUsuario } from "../../../lib/medicos-service";
import { listarSolicitudesOrtopedicasDeUsuario } from "../../../lib/banco-ortopedico-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);

  if (!session || (!session.email && !session.id && !session.nroUsuario)) {
    return NextResponse.json(
      {
        ok: true,
        authenticated: false,
        turnos: [],
        turnosMedicos: [],
        solicitudesOrtopedicas: [],
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }

  const userEmail = (session.email || "").toLowerCase().trim();
  const userId = session.id ? Number(session.id) : null;
  const esGoogle = Boolean(session.sub);

  const [data, reservasMedicas, solicitudesOrto] = await Promise.all([
    obtenerEstadoGeneral(),
    userId !== null ? listarReservasMedicasDeUsuario(userId) : Promise.resolve([]),
    userId !== null ? listarSolicitudesOrtopedicasDeUsuario(userId) : Promise.resolve([]),
  ]);

  // Filtrar estrictamente por usuarioId (o correo verificado de Google si la orden no tiene usuarioId)
  const misOrdenes = data.ordenes
    .filter((o) => {
      if (o.usuarioId && userId !== null) {
        return o.usuarioId === userId;
      }
      const oEmail = (o.gmail || "").toLowerCase().trim();
      const coincideEmailGoogle = esGoogle && userEmail.length > 0 && oEmail.length > 0 && oEmail === userEmail;
      const coincideId = userId !== null && o.usuarioId === userId;
      return coincideId || coincideEmailGoogle;
    })
    .map((o) => ({
      id: o.id,
      estado: o.estado,
      partida: o.partida,
      destino: o.destino,
      fecha: o.fecha,
      horaSalida: o.horaSalida,
      motivoRechazo: o.motivoRechazo,
      acompanante: o.acompanante,
      nombre: o.nombre,
      esParaFamiliar: Boolean(o.esParaFamiliar),
      parentescoFamiliar: o.parentescoFamiliar || "",
    }));

  const misTurnosMedicos = reservasMedicas.map((r) => ({
    id: r.id,
    tipo: r.tipo,
    nombreMedico: r.nombreMedico || "Profesional",
    fecha: r.fecha,
    hora: r.hora,
    estado: r.estado,
    motivoRechazo: r.motivoRechazo || "",
    nombrePaciente: r.nombrePaciente || "",
    esParaFamiliar: Boolean(r.esParaFamiliar),
    parentescoFamiliar: r.parentescoFamiliar || "",
  }));

  const misSolicitudesOrto = solicitudesOrto.map((s) => ({
    id: s.id,
    elementoNombre: s.elementoNombre,
    estado: s.estado,
    motivoRechazo: s.motivoRechazo || "",
    fechaDevolucionPactada: s.fechaDevolucionPactada || "",
    nombrePaciente: s.nombrePaciente || "",
    esParaFamiliar: Boolean(s.esParaFamiliar),
    parentescoFamiliar: s.parentescoFamiliar || "",
  }));

  return NextResponse.json(
    {
      ok: true,
      authenticated: true,
      usuario: {
        nombre: session.name,
        gmail: userEmail,
      },
      turnos: misOrdenes,
      turnosMedicos: misTurnosMedicos,
      solicitudesOrtopedicas: misSolicitudesOrto,
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}
