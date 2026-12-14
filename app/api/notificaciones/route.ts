import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "../../../lib/auth";
import { obtenerEstadoGeneral } from "../../../lib/db-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);

  if (!session || (!session.email && !session.id && !session.nroUsuario)) {
    return NextResponse.json(
      {
        ok: true,
        authenticated: false,
        turnos: [],
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }

  const userEmail = (session.email || "").toLowerCase().trim();
  const userId = session.id ? Number(session.id) : null;
  const esGoogle = Boolean(session.sub);

  const data = await obtenerEstadoGeneral();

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
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}
