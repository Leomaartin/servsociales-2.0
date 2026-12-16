import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEnBD } from "../../../lib/auth-guard";
import {
  obtenerPerfilUsuarioDB,
  usuariosCredencialesStore,
  perfilesUsuariosStore,
  cargarStoresDesdeDisco,
  cambiarRolUsuarioDB,
  eliminarUsuarioDB,
  esCuentaGoogle,
} from "../../../lib/db-service";
import type { UsuarioItem, ViajeDiarioItem, ViajeRealizadoItem, OrdenItem } from "../../../lib/store";

export const dynamic = "force-dynamic";

async function verificarAdminSuper(req: NextRequest) {
  return verificarAccesoEnBD(req, "super");
}

export async function GET(req: NextRequest) {
  const check = await verificarAdminSuper(req);
  if (!check.ok || !check.estado) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  cargarStoresDesdeDisco();
  const estado = check.estado;

  // 1. CONSOLIDAR Y ENRIQUECER TODOS LOS USUARIOS REGISTRADOS
  const usuariosMap = new Map<string, any>();

  // Usuarios desde PostgreSQL / Store (cada fila es un perfil completamente independiente)
  for (const u of estado.usuarios) {
    const key = u.id ? `id_${u.id}` : `tmp_${u.dni || u.gmail || u.nroUsuario}`;
    const perfil = obtenerPerfilUsuarioDB({ id: u.id });
    const esGoogle = esCuentaGoogle(u);

    // Contar órdenes propias de ESTA cuenta (por usuarioId; solo fallback por gmail en órdenes viejas sin usuarioId si es Google)
    const ordenesUsuario = estado.ordenes.filter((o) => {
      if (o.usuarioId) return o.usuarioId === u.id;
      return esGoogle && Boolean(u.gmail) && (o.gmail || "").toLowerCase() === (u.gmail || "").toLowerCase();
    });

    const rolActual: "comun" | "medico" | "admin" | "super" =
      u.rol ||
      (Boolean(u.esSuperadmin) ? "super" : Boolean(u.esAdmin) ? "admin" : Boolean(u.esMedico) ? "medico" : "comun");
    const esMedico = rolActual === "medico";
    const esAdmin = rolActual === "admin" || rolActual === "super";
    const esSuperadmin = rolActual === "super";

    usuariosMap.set(key, {
      id: u.id,
      nombre: u.nombre || perfil?.nombre || "Usuario",
      dni: u.dni || perfil?.dni || "",
      telefono: u.telefono || perfil?.telefono || "",
      direccion: u.direccion || perfil?.direccion || "",
      nroUsuario: u.nroUsuario || perfil?.nroUsuario || "",
      gmail: u.gmail || perfil?.gmail || "",
      foto: u.foto ?? perfil?.foto ?? null,
      metodoRegistro: esGoogle ? "Google" : "Credenciales",
      esGoogle,
      esMedico,
      esAdmin,
      esSuperadmin,
      rol: rolActual,
      rolEtiqueta:
        rolActual === "super"
          ? "Superadministrador"
          : rolActual === "admin"
            ? "Administrador"
            : rolActual === "medico"
              ? "Médico / Profesional"
              : "Común / Pasajero",
      cantOrdenes: ordenesUsuario.length,
      ordenesRecientes: ordenesUsuario.map((o) => ({
        id: o.id,
        fecha: o.fecha,
        horaSalida: o.horaSalida,
        destino: o.destino,
        motivo: o.motivo,
        estado: o.estado,
      })),
    });
  }

  // Fusionar usuarios registrados en usuariosCredencialesStore si no estaban ya en la tabla Usuario
  // NUNCA deduplicar contra una cuenta Google por gmail compartido
  for (const cred of usuariosCredencialesStore.values()) {
    const yaExiste = Array.from(usuariosMap.values()).some(
      (u) =>
        (cred.id && u.id === cred.id) ||
        (!u.esGoogle && cred.dni && u.dni && u.dni.replace(/\D/g, "") === cred.dni.replace(/\D/g, ""))
    );
    const key = cred.dni ? `dni_${cred.dni}` : `id_${cred.id}`;
    if (!yaExiste && !usuariosMap.has(key)) {
      const perfil = obtenerPerfilUsuarioDB({ id: cred.id });
      const ordenesUsuario = estado.ordenes.filter((o) => o.usuarioId === cred.id);
      const rolActual = "comun";

      usuariosMap.set(key, {
        id: cred.id,
        nombre: perfil?.nombre || cred.nombre || "Usuario",
        dni: perfil?.dni || cred.dni || "",
        telefono: perfil?.telefono || "",
        direccion: perfil?.direccion || "",
        nroUsuario: cred.nroUsuario,
        gmail: cred.gmail || perfil?.gmail || "",
        foto: perfil?.foto || cred.foto || null,
        metodoRegistro: "Credenciales",
        esGoogle: false,
        esAdmin: false,
        esSuperadmin: false,
        rol: rolActual,
        rolEtiqueta: "Común / Pasajero",
        cantOrdenes: ordenesUsuario.length,
        ordenesRecientes: ordenesUsuario.map((o) => ({
          id: o.id,
          fecha: o.fecha,
          horaSalida: o.horaSalida,
          destino: o.destino,
          motivo: o.motivo,
          estado: o.estado,
        })),
      });
    }
  }

  const usuariosLista = Array.from(usuariosMap.values()).sort((a, b) => {
    return (b.id || 0) - (a.id || 0);
  });

  // 2. CONSOLIDAR TODOS LOS VIAJES CREADOS (DIARIOS Y REALIZADOS/HISTORIAL)
  const hoyStr = new Date().toISOString().slice(0, 10);

  const viajesActivosYProgramados = estado.viajesDiarios.map((v) => {
    const transporte = estado.transportes.find((t) => t.id === v.transporteId);
    const pasajeros = estado.ordenes.filter((o) => o.viajeDiarioId === v.id);
    const ocupados = pasajeros
      .filter((o) => o.estado === "Aceptada")
      .reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
    const capacidad = transporte ? transporte.lugaresDisp : 4;

    const fechaViaje = v.fecha || hoyStr;
    const esPasado = fechaViaje < hoyStr;

    return {
      id: v.id,
      origenTipo: "programado",
      partida: v.partida,
      destino: v.destino,
      fecha: fechaViaje,
      horaSalida: v.horaSalida,
      vehiculo: transporte ? transporte.tipo : "Vehículo asignado",
      transporteId: v.transporteId,
      capacidad,
      lugaresOcupados: ocupados,
      lugaresDisponibles: Math.max(0, capacidad - ocupados),
      esExclusivo: Boolean(v.esExclusivo),
      publicoEnWeb: Boolean(v.publicoEnWeb),
      estadoViaje: esPasado ? "Pasado" : "Activo / Programado",
      totalPasajeros: pasajeros.length,
      pasajeros: pasajeros.map((p) => ({
        id: p.id,
        nombre: p.nombre,
        dni: p.dni,
        telefono: p.telefono,
        direccionRetiro: p.direccionRetiro || "",
        acompanante: Boolean(p.acompanante),
        estado: p.estado,
        motivo: p.motivo,
      })),
    };
  });

  const viajesHistorial = estado.viajesRealizados.map((vr) => {
    let pasajerosHist: Array<{
      id: number;
      nombre: string;
      dni: string;
      telefono: string;
      direccionRetiro: string;
      acompanante: boolean;
      estado: string;
      motivo?: string;
    }> = [];
    try {
      if (vr.pasajerosJson) {
        const parsed = JSON.parse(vr.pasajerosJson);
        if (Array.isArray(parsed)) {
          pasajerosHist = parsed.map((p: any) => ({
            id: p.id || 0,
            nombre: p.nombre || "Pasajero",
            dni: p.dni || "",
            telefono: p.telefono || "",
            direccionRetiro: p.direccionRetiro || "",
            acompanante: Boolean(p.acompanante),
            estado: p.estado || "Aceptada",
            motivo: p.motivo || "",
          }));
        }
      }
    } catch {
      pasajerosHist = [];
    }

    return {
      id: vr.id,
      origenTipo: "concluido",
      partida: vr.partida,
      destino: vr.destino,
      fecha: vr.fechaRealizacion || hoyStr,
      horaSalida: vr.horaSalida,
      vehiculo: vr.transporteTipo || "Vehículo",
      transporteId: vr.viajeDiarioId || 0,
      capacidad: vr.totalPasajeros || 4,
      lugaresOcupados: vr.totalPasajeros || pasajerosHist.length,
      lugaresDisponibles: 0,
      esExclusivo: false,
      publicoEnWeb: false,
      estadoViaje: "Concluido / Archivado",
      totalPasajeros: vr.totalPasajeros || pasajerosHist.length,
      pasajeros: pasajerosHist,
    };
  });

  const todosLosViajes = [...viajesActivosYProgramados, ...viajesHistorial].sort((a, b) => {
    if (a.fecha !== b.fecha) return b.fecha.localeCompare(a.fecha);
    return (b.horaSalida || "").localeCompare(a.horaSalida || "");
  });

  // 3. ESTADÍSTICAS TOTALES
  const stats = {
    totalUsuarios: usuariosLista.length,
    totalUsuariosGoogle: usuariosLista.filter((u) => u.esGoogle).length,
    totalUsuariosCredenciales: usuariosLista.filter((u) => !u.esGoogle).length,
    totalAdmins: usuariosLista.filter((u) => u.esAdmin).length,
    totalViajes: todosLosViajes.length,
    totalViajesActivos: viajesActivosYProgramados.length,
    totalViajesConcluidos: viajesHistorial.length,
    totalSolicitudes: estado.ordenes.length,
    totalVehiculos: estado.transportes.length,
  };

  return NextResponse.json(
    {
      ok: true,
      currentUserId: check.usuarioDb?.id ?? check.session?.id ?? null,
      stats,
      usuarios: usuariosLista,
      viajes: todosLosViajes,
      transportes: estado.transportes,
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(req: NextRequest) {
  const check = await verificarAdminSuper(req);
  if (!check.ok || !check.estado) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const body = await req.json();
    const { action, usuarioId, nuevoRol } = body;

    if (action === "cambiar_rol") {
      if (!usuarioId || !nuevoRol) {
        return NextResponse.json(
          { error: "Se requiere usuarioId y nuevoRol ('comun' | 'medico' | 'admin' | 'super')." },
          { status: 400 }
        );
      }

      const res = await cambiarRolUsuarioDB({
        usuarioId: Number(usuarioId),
        nuevoRol,
      });

      if (!res.ok) {
        return NextResponse.json({ error: res.error || "No se pudo cambiar el rol." }, { status: 400 });
      }

      return NextResponse.json({ ok: true, nuevoRol: res.rol });
    }

    if (action === "eliminar_usuario") {
      if (!usuarioId) {
        return NextResponse.json(
          { error: "Se requiere usuarioId para eliminar el usuario." },
          { status: 400 }
        );
      }

      const res = await eliminarUsuarioDB({
        usuarioId: Number(usuarioId),
        solicitanteId: check.usuarioDb?.id ?? check.session?.id ?? null,
      });

      if (!res.ok) {
        return NextResponse.json(
          { error: res.error || "No se pudo eliminar el usuario." },
          { status: 400 }
        );
      }

      return NextResponse.json({ ok: true, nombre: res.nombre });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error procesando solicitud." }, { status: 500 });
  }
}
