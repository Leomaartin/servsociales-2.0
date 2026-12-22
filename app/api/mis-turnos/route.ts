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
      { error: "No autenticado. Inicie sesión para ver sus turnos.", ordenes: [] },
      { status: 401, headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }

  const userEmail = (session.email || "").toLowerCase().trim();
  const userId = session.id ? Number(session.id) : null;

  const data = await obtenerEstadoGeneral();

  // Filtrar estrictamente por usuarioId cuando existe (para no cruzar cuentas Google y Credenciales con el mismo Gmail)
  const misOrdenes = data.ordenes.filter((o) => {
    if (o.usuarioId && userId !== null) {
      return o.usuarioId === userId;
    }
    const oEmail = (o.gmail || "").toLowerCase().trim();
    const coincideEmail = Boolean(session.sub) && userEmail.length > 0 && oEmail.length > 0 && oEmail === userEmail;
    const coincideId = userId !== null && o.usuarioId === userId;
    return coincideId || coincideEmail;
  });

  // Extraer también del historial los viajes realizados donde participó este usuario
  const pasadosDelHistorial: any[] = [];
  for (const vr of data.viajesRealizados || []) {
    try {
      const pasajeros = JSON.parse(vr.pasajerosJson || "[]");
      if (Array.isArray(pasajeros)) {
        for (const p of pasajeros) {
          const pEmail = (p.gmail || "").toLowerCase().trim();
          const coincide =
            p.usuarioId && userId !== null
              ? p.usuarioId === userId
              : Boolean(session.sub) && pEmail.length > 0 && pEmail === userEmail;
          if (coincide) {
            pasadosDelHistorial.push({
              id: p.id,
              nombre: p.nombre,
              dni: p.dni,
              telefono: p.telefono,
              motivo: p.motivo,
              partida: p.partida || vr.partida,
              destino: p.destino || vr.destino,
              horaSalida: p.horaSalida || vr.horaSalida,
              fecha: p.fecha || vr.fechaRealizacion,
              acompanante: Boolean(p.acompanante),
              estado: "PASADO",
              gmail: p.gmail,
              viajeDiarioId: null,
              esParaFamiliar: Boolean(p.esParaFamiliar),
              parentescoFamiliar: p.parentescoFamiliar || null,
            });
          }
        }
      }
    } catch {}
  }

  const [turnosMedicos, solicitudesOrtopedicas] =
    userId !== null
      ? await Promise.all([
          listarReservasMedicasDeUsuario(userId),
          listarSolicitudesOrtopedicasDeUsuario(userId),
        ])
      : [[], []];

  return NextResponse.json(
    {
      ok: true,
      ordenes: [...misOrdenes, ...pasadosDelHistorial],
      turnosMedicos,
      solicitudesOrtopedicas,
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

