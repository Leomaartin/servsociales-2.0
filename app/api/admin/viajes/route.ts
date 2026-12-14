import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEnBD } from "../../../../lib/auth-guard";
import { sanitizeText, sanitizeIdentifier } from "../../../../lib/security";
import {
  obtenerEstadoGeneral,
  crearViajeDiarioDB,
  eliminarViajeDiarioDB,
  marcarViajeComoRealizadoDB,
  crearTransporteDB,
  actualizarTransporteDB,
  eliminarTransporteDB,
  crearOrdenDB,
  aceptarOrdenDB,
  reubicarOrdenDB,
  reordenarParadasViaje,
  eliminarOrdenDB,
  limpiarOrdenesProcesadasDB,
  vaciarTodasLasOrdenesDB,
  toggleExclusivoViajeDB,
  togglePublicoWebViajeDB,
  gmailsPorOrdenStore,
  direccionesRetiroStore,
  persistirStoresCompletos,
  guardarViajeRecurrenteDB,
  toggleViajeRecurrenteDB,
  eliminarViajeRecurrenteDB,
  limpiarViajesPendientesViejosDB,
  generarViajesRecurrentesDelDiaDB,
} from "../../../../lib/db-service";
import {
  enviarMailConfirmacionTurno,
  enviarMailRechazoTurno,
} from "../../../../lib/email-service";

export const dynamic = "force-dynamic";

async function verificarAdmin(req: NextRequest) {
  return verificarAccesoEnBD(req, "admin");
}

export async function GET(request: NextRequest) {
  const check = await verificarAdmin(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const data = await obtenerEstadoGeneral({ forzarGeneracionRecurrentes: true });
  return NextResponse.json(
    {
      ...data,
      sinViajesHoy: data.viajesDiarios.length === 0,
      mensajeViajes:
        data.viajesDiarios.length === 0
          ? "El día de hoy no hay viajes registrados."
          : null,
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(request: NextRequest) {
  const check = await verificarAdmin(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  const body = await request.json();
  const { action } = body;

  if (action === "crear_viaje") {
    const {
      transporteId,
      partida,
      destino,
      partidaLat,
      partidaLng,
      destinoLat,
      destinoLng,
      horaSalida,
      horaVuelta,
      fecha,
      esExclusivo,
      publicoEnWeb,
      pasajeroTitular,
      ordenId,
    } = body;
    if (!transporteId || !partida || !destino || !horaSalida || !horaVuelta) {
      return NextResponse.json(
        { error: "Completá todos los campos del viaje." },
        { status: 400 }
      );
    }

    // Validación de viaje exclusivo:
    // - En Módulo 1 (creación desde cero): requiere indicar un Gmail de titular.
    // - En Módulo 3 (creación para una solicitud entrante existente con ordenId): el que viaja es el solicitante, no se exige ingresar otro Gmail.
    if (esExclusivo && !ordenId && (!pasajeroTitular || !pasajeroTitular.gmail || !pasajeroTitular.gmail.includes("@"))) {
      return NextResponse.json(
        { error: "Para crear un viaje exclusivo desde cero es obligatorio indicar o seleccionar el Gmail del pasajero titular." },
        { status: 400 }
      );
    }

    const resultado = await crearViajeDiarioDB({
      transporteId: Number(transporteId),
      partida: sanitizeText(partida, 150),
      destino: sanitizeText(destino, 150),
      partidaLat: partidaLat !== undefined && partidaLat !== null ? Number(partidaLat) : null,
      partidaLng: partidaLng !== undefined && partidaLng !== null ? Number(partidaLng) : null,
      destinoLat: destinoLat !== undefined && destinoLat !== null ? Number(destinoLat) : null,
      destinoLng: destinoLng !== undefined && destinoLng !== null ? Number(destinoLng) : null,
      horaSalida: sanitizeText(horaSalida, 10),
      horaVuelta: sanitizeText(horaVuelta, 10),
      fecha: fecha ? sanitizeIdentifier(fecha, 15) : undefined,
      esExclusivo: Boolean(esExclusivo),
      publicoEnWeb: Boolean(publicoEnWeb),
    });
    if (!resultado.ok || !resultado.viaje) {
      return NextResponse.json({ error: resultado.error || "No se pudo crear el viaje" }, { status: 400 });
    }

    let emailDespachado = false;
    let emailError: string | undefined = undefined;

    // CASO A: MÓDULO 3 — El viaje se crea para una solicitud ya existente (ordenId).
    // Se vincula y aprueba directamente la orden del solicitante y se le despacha la confirmación.
    if (ordenId) {
      const targetOrdenId = Number(ordenId);
      await reubicarOrdenDB(targetOrdenId, resultado.viaje.id);

      const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
      const ordenExistente = estado.ordenes.find((o) => o.id === targetOrdenId);
      const emailPasajero = (
        ordenExistente?.gmail ||
        gmailsPorOrdenStore.get(targetOrdenId) ||
        pasajeroTitular?.gmail ||
        ""
      ).trim().toLowerCase();

      await aceptarOrdenDB(targetOrdenId, "ACEPTADA", undefined, emailPasajero || undefined);
      if (emailPasajero) {
        gmailsPorOrdenStore.set(targetOrdenId, emailPasajero);
        await persistirStoresCompletos();
      }

      if (emailPasajero && emailPasajero.includes("@")) {
        try {
          const transporte = estado.transportes.find((t) => t.id === Number(transporteId));
          const resMail = await enviarMailConfirmacionTurno({
            destinoEmail: emailPasajero,
            nombrePasajero: ordenExistente?.nombre || pasajeroTitular?.nombre || "Pasajero",
            dni: ordenExistente?.dni || pasajeroTitular?.dni || "A completar",
            partida: sanitizeText(partida, 150),
            destino: sanitizeText(destino, 150),
            horaSalida: sanitizeText(horaSalida, 10),
            horaVuelta: sanitizeText(horaVuelta, 10),
            tipoVehiculo: transporte?.tipo || "Unidad Exclusiva Asignada",
            fecha: fecha ? sanitizeIdentifier(fecha, 15) : undefined,
            acompanante: Boolean(ordenExistente?.acompanante || pasajeroTitular?.acompanante),
          });
          emailDespachado = Boolean(resMail.ok && !resMail.simulado);
          if (!resMail.ok) {
            emailError = resMail.error;
          }
        } catch (mErr: any) {
          emailError = mErr?.message || "Error al conectar con servidor de correo";
        }
      }
    } else if (esExclusivo && pasajeroTitular && pasajeroTitular.gmail) {
      // CASO B: MÓDULO 1 — Viaje exclusivo creado desde cero con nuevo pasajero titular registrado
      const pGmail = pasajeroTitular.gmail.trim().toLowerCase();
      const pNombre = sanitizeText(pasajeroTitular.nombre || "Pasajero Titular", 120);
      const pDni = sanitizeIdentifier(pasajeroTitular.dni || "A completar", 20);
      const pTel = sanitizeText(pasajeroTitular.telefono || "A completar", 30);
      const pUsuarioId = pasajeroTitular.usuarioId ? Number(pasajeroTitular.usuarioId) : null;
      const pAcomp = Boolean(pasajeroTitular.acompanante);

      const resOrden = await crearOrdenDB({
        nombre: pNombre,
        dni: pDni,
        imagenes: "[]",
        partida: sanitizeText(partida, 150),
        destino: sanitizeText(destino, 150),
        motivo: sanitizeText(pasajeroTitular.motivo || "Servicio Exclusivo a Demanda", 250),
        horaSalida: sanitizeText(horaSalida, 10),
        fecha: fecha ? sanitizeIdentifier(fecha, 15) : undefined,
        telefono: pTel,
        usuarioId: pUsuarioId,
        viajeDiarioId: resultado.viaje.id,
        gmail: pGmail,
        acompanante: pAcomp,
      });

      if (resOrden.ok && resOrden.orden) {
        await aceptarOrdenDB(resOrden.orden.id, "ACEPTADA", undefined, pGmail);
        gmailsPorOrdenStore.set(resOrden.orden.id, pGmail);
        await persistirStoresCompletos();

        if (pasajeroTitular.enviarEmail !== false) {
          try {
            const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
            const transporte = estado.transportes.find((t) => t.id === Number(transporteId));
            const resMail = await enviarMailConfirmacionTurno({
              destinoEmail: pGmail,
              nombrePasajero: pNombre,
              dni: pDni,
              partida: sanitizeText(partida, 150),
              destino: sanitizeText(destino, 150),
              horaSalida: sanitizeText(horaSalida, 10),
              horaVuelta: sanitizeText(horaVuelta, 10),
              tipoVehiculo: transporte?.tipo || "Unidad Exclusiva Asignada",
              fecha: fecha ? sanitizeIdentifier(fecha, 15) : undefined,
              acompanante: pAcomp,
              solicitarDatos: Boolean(pasajeroTitular.solicitarDatos || !pasajeroTitular.dni || pasajeroTitular.dni === "A completar"),
            });
            emailDespachado = Boolean(resMail.ok && !resMail.simulado);
            if (!resMail.ok) {
              emailError = resMail.error;
            }
          } catch (mErr: any) {
            emailError = mErr?.message || "Error al conectar con servidor de correo";
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      viaje: resultado.viaje,
      emailDespachado,
      emailError,
    });
  }

  if (action === "eliminar_viaje") {
    const { viajeId } = body;
    if (!viajeId) {
      return NextResponse.json(
        { error: "ID de viaje no especificado." },
        { status: 400 }
      );
    }
    const res = await eliminarViajeDiarioDB(Number(viajeId));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "toggle_exclusivo") {
    const { viajeId } = body;
    if (!viajeId) {
      return NextResponse.json(
        { error: "ID de viaje no especificado." },
        { status: 400 }
      );
    }
    const res = await toggleExclusivoViajeDB(Number(viajeId));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, esExclusivo: res.esExclusivo });
  }

  if (action === "toggle_publico_web") {
    const { viajeId } = body;
    if (!viajeId) {
      return NextResponse.json(
        { error: "ID de viaje no especificado." },
        { status: 400 }
      );
    }
    const res = await togglePublicoWebViajeDB(Number(viajeId));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, publicoEnWeb: res.publicoEnWeb });
  }

  if (action === "marcar_realizado") {
    const { viajeId } = body;
    if (!viajeId) {
      return NextResponse.json(
        { error: "ID de viaje no especificado." },
        { status: 400 }
      );
    }
    const res = await marcarViajeComoRealizadoDB(Number(viajeId));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({
      ok: true,
      registro: res.registro,
      cantPasajeros: res.cantPasajeros,
      cantDescartadas: res.cantDescartadas,
    });
  }

  if (action === "crear_transporte") {
    const { tipo, lugaresDisp, matricula } = body;
    if (!tipo || !lugaresDisp) {
      return NextResponse.json(
        { error: "Debe ingresar el tipo de vehículo y la cantidad de asientos." },
        { status: 400 }
      );
    }
    try {
      const transporte = await crearTransporteDB({
        tipo: String(tipo),
        lugaresDisp: Number(lugaresDisp) || 4,
        matricula: matricula ? String(matricula) : undefined,
      });
      return NextResponse.json({ ok: true, transporte });
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || "No se pudo guardar el vehículo en la base de datos." },
        { status: 500 }
      );
    }
  }

  if (action === "actualizar_transporte") {
    const { id, tipo, lugaresDisp, matricula } = body;
    if (!id || !tipo || !lugaresDisp) {
      return NextResponse.json(
        { error: "Datos incompletos para actualizar el transporte." },
        { status: 400 }
      );
    }
    const res = await actualizarTransporteDB({
      id: Number(id),
      tipo: String(tipo),
      lugaresDisp: Number(lugaresDisp),
      matricula: matricula !== undefined ? String(matricula) : undefined,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "eliminar_transporte") {
    const { transporteId } = body;
    if (!transporteId) {
      return NextResponse.json(
        { error: "ID de transporte no especificado." },
        { status: 400 }
      );
    }
    const res = await eliminarTransporteDB(Number(transporteId));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "guardar_viaje_recurrente") {
    const {
      id,
      transporteId,
      partida,
      destino,
      horaSalida,
      horaVuelta,
      diasSemana,
      activo,
      partidaLat,
      partidaLng,
      destinoLat,
      destinoLng,
    } = body;

    if (!transporteId || !partida || !destino || !horaSalida || !horaVuelta || !Array.isArray(diasSemana)) {
      return NextResponse.json(
        { error: "Completá vehículo, punto de salida, destino, horarios y los días de la semana." },
        { status: 400 }
      );
    }

    const res = await guardarViajeRecurrenteDB({
      id: id ? Number(id) : null,
      transporteId: Number(transporteId),
      partida: sanitizeText(partida, 150),
      destino: sanitizeText(destino, 150),
      horaSalida: sanitizeText(horaSalida, 20),
      horaVuelta: sanitizeText(horaVuelta, 20),
      diasSemana: diasSemana.map(Number),
      activo: activo !== undefined ? Boolean(activo) : true,
      partidaLat: partidaLat != null ? Number(partidaLat) : null,
      partidaLng: partidaLng != null ? Number(partidaLng) : null,
      destinoLat: destinoLat != null ? Number(destinoLat) : null,
      destinoLng: destinoLng != null ? Number(destinoLng) : null,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({
      ok: true,
      recurrente: res.recurrente,
      creados: res.creados || 0,
      conflictos: res.conflictos || 0,
      omitidosYaExistentes: res.omitidosYaExistentes || 0,
      errorDetalle: res.errorDetalle,
      creadosHoy: res.creadosHoy || 0,
    });
  }

  if (action === "generar_recurrentes_ahora") {
    const gen = await generarViajesRecurrentesDelDiaDB({ esperarYReintentar: true });
    return NextResponse.json({
      ok: true,
      creados: gen.creados,
      conflictos: gen.conflictos,
      omitidosYaExistentes: gen.omitidosYaExistentes,
      reglasActivasCount: gen.reglasActivasCount,
      resumenDiagnostico: gen.resumenDiagnostico,
      errorDetalle: gen.errorDetalle,
    });
  }

  if (action === "toggle_viaje_recurrente") {
    const { id, activo } = body;
    if (!id) {
      return NextResponse.json({ error: "ID de viaje recurrente requerido." }, { status: 400 });
    }
    const res = await toggleViajeRecurrenteDB(Number(id), Boolean(activo));
    return NextResponse.json(res);
  }

  if (action === "eliminar_viaje_recurrente") {
    const { id } = body;
    if (!id) {
      return NextResponse.json({ error: "ID de viaje recurrente requerido." }, { status: 400 });
    }
    const res = await eliminarViajeRecurrenteDB(Number(id));
    if (!res.ok) {
      return NextResponse.json(res, { status: 400 });
    }
    return NextResponse.json(res);
  }

  if (action === "limpiar_viajes_pendientes_viejos") {
    const transporteId = body?.transporteId ? Number(body.transporteId) : null;
    const res = await limpiarViajesPendientesViejosDB(transporteId);
    if (!res.ok) {
      return NextResponse.json(res, { status: 400 });
    }
    return NextResponse.json(res);
  }

  if (action === "reordenar_paradas") {
    const { viajeId, ordenIds } = body;
    if (!viajeId || !Array.isArray(ordenIds)) {
      return NextResponse.json(
        { error: "Parámetros inválidos para reordenar las paradas." },
        { status: 400 }
      );
    }
    const res = await reordenarParadasViaje(Number(viajeId), ordenIds);
    return NextResponse.json(res);
  }

  if (action === "aceptar_solicitud") {
    const { ordenId, estado, motivoRechazo, gmail: adminGmail } = body;
    const nuevoEstado = estado || "ACEPTADA";
    const res = await aceptarOrdenDB(
      Number(ordenId),
      nuevoEstado,
      motivoRechazo,
      adminGmail ? String(adminGmail) : undefined
    );
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    // Enviar correo de notificación al Gmail del pasajero
    const estadoActual = await obtenerEstadoGeneral();
    const orden = estadoActual.ordenes.find((o) => o.id === Number(ordenId));
    const destinoEmail =
      (adminGmail ? String(adminGmail).trim() : null) ||
      orden?.gmail ||
      gmailsPorOrdenStore.get(Number(ordenId));

    let resultadoMail: { ok: boolean; simulado?: boolean; error?: string } = {
      ok: false,
      error: "No se encontró dirección de correo para este pasajero.",
    };

    if (orden && destinoEmail && destinoEmail.includes("@")) {
      if (nuevoEstado === "ACEPTADA") {
        const viaje = orden.viajeDiarioId
          ? estadoActual.viajesDiarios.find((v) => v.id === orden.viajeDiarioId)
          : null;
        const transporte = viaje
          ? estadoActual.transportes.find((t) => t.id === viaje.transporteId)
          : null;

        resultadoMail = await enviarMailConfirmacionTurno({
          destinoEmail,
          nombrePasajero: orden.nombre,
          dni: orden.dni,
          partida: orden.partida,
          destino: orden.destino,
          horaSalida: orden.horaSalida,
          horaVuelta: viaje?.horaVuelta,
          tipoVehiculo: transporte?.tipo,
          fecha: orden.fecha,
          acompanante: Boolean(orden.acompanante),
        }).catch((err) => ({
          ok: false,
          error: err?.message || "Error al conectar con servidor SMTP",
        }));
      } else if (nuevoEstado === "RECHAZADA") {
        resultadoMail = await enviarMailRechazoTurno({
          destinoEmail,
          nombrePasajero: orden.nombre,
          dni: orden.dni,
          partida: orden.partida,
          destino: orden.destino,
          horaSalida: orden.horaSalida,
          motivoRechazo:
            motivoRechazo || "No fue posible asignar cupo para este viaje.",
          fecha: orden.fecha,
        }).catch((err) => ({
          ok: false,
          error: err?.message || "Error al conectar con servidor SMTP",
        }));
      }
    }

    return NextResponse.json({
      ok: true,
      emailEnviado: resultadoMail.ok && !resultadoMail.simulado,
      simulado: Boolean(resultadoMail.simulado),
      emailError: resultadoMail.error,
      gmail: destinoEmail || null,
    });
  }

  if (action === "reubicar_solicitud") {
    const { ordenId, viajeDiarioId, aceptar } = body;
    const targetId =
      viajeDiarioId === "" || viajeDiarioId === null || viajeDiarioId === undefined
        ? null
        : Number(viajeDiarioId);
    const res = await reubicarOrdenDB(Number(ordenId), targetId, Boolean(aceptar));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    if (aceptar && targetId) {
      try {
        const estadoActual = await obtenerEstadoGeneral();
        const orden = estadoActual.ordenes.find((o) => o.id === Number(ordenId));
        const viaje = estadoActual.viajesDiarios.find((v) => v.id === targetId);
        const transporte = viaje ? estadoActual.transportes.find((t) => t.id === viaje.transporteId) : null;
        const targetGmail =
          (body.gmail ? String(body.gmail).trim() : null) ||
          orden?.gmail ||
          gmailsPorOrdenStore.get(Number(ordenId));
        if (targetGmail && targetGmail.includes("@") && viaje) {
          await enviarMailConfirmacionTurno({
            destinoEmail: targetGmail,
            nombrePasajero: orden?.nombre || "Pasajero",
            dni: orden?.dni || "",
            partida: viaje.partida,
            destino: viaje.destino,
            horaSalida: viaje.horaSalida,
            horaVuelta: viaje.horaVuelta,
            tipoVehiculo: transporte ? transporte.tipo : "Vehículo Asignado",
            fecha: viaje.fecha,
            acompanante: Boolean(orden?.acompanante),
          }).catch((err) => {
            console.error("Error al despachar correo en reubicación:", err);
          });
        }
      } catch (err) {
        console.error("Error en flujo de reubicar y notificar:", err);
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "reordenar_paradas") {
    const { viajeId, ordenIds } = body;
    if (!viajeId || !Array.isArray(ordenIds)) {
      return NextResponse.json(
        { error: "Parámetros inválidos para reordenar las paradas." },
        { status: 400 }
      );
    }
    const res = await reordenarParadasViaje(Number(viajeId), ordenIds);
    return NextResponse.json(res);
  }

  if (action === "eliminar_orden" || action === "eliminar_solicitud") {
    const { ordenId } = body;
    if (!ordenId) {
      return NextResponse.json(
        { error: "ID de solicitud no especificado." },
        { status: 400 }
      );
    }
    const res = await eliminarOrdenDB(Number(ordenId));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "limpiar_ordenes_procesadas") {
    const res = await limpiarOrdenesProcesadasDB();
    return NextResponse.json({ ok: true, eliminadas: res.eliminadas });
  }

  if (action === "vaciar_solicitudes" || action === "vaciar_todas_ordenes") {
    const { soloSinViaje } = body;
    const res = await vaciarTodasLasOrdenesDB(Boolean(soloSinViaje));
    return NextResponse.json({ ok: true, eliminadas: res.eliminadas });
  }

  if (action === "inscribir_pasajero_manual") {
    const {
      viajeDiarioId,
      nombre,
      dni,
      telefono,
      direccionRetiro,
      nroUsuario,
      gmail,
      motivo,
      acompanante,
    } = body;

    if (!viajeDiarioId) {
      return NextResponse.json({ error: "Debe indicar el viaje al que inscribir." }, { status: 400 });
    }
    if (!nombre || !nombre.trim()) {
      return NextResponse.json({ error: "El nombre y apellido es obligatorio." }, { status: 400 });
    }

    const estado = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
    const viaje = estado.viajesDiarios.find((v) => v.id === Number(viajeDiarioId));
    if (!viaje) {
      return NextResponse.json({ error: "El viaje seleccionado no existe o no está activo." }, { status: 404 });
    }

    // Comprobar cupos disponibles
    const tr = estado.transportes.find((t) => t.id === viaje.transporteId);
    const capacidad = tr ? tr.lugaresDisp : 4;
    const ocupados = estado.ordenes
      .filter((o) => o.viajeDiarioId === viaje.id && o.estado.toUpperCase() === "ACEPTADA")
      .reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
    const requeridos = acompanante ? 2 : 1;
    if (ocupados + requeridos > capacidad) {
      return NextResponse.json(
        {
          error: `No hay suficientes lugares disponibles en este vehículo (disponibles: ${
            capacidad - ocupados
          }, requeridos: ${requeridos}).`,
        },
        { status: 400 }
      );
    }

    const emailLimpio = gmail && gmail.includes("@") ? sanitizeText(gmail.trim().toLowerCase()) : undefined;
    const resOrden = await crearOrdenDB({
      nombre: sanitizeText(nombre.trim()),
      dni: sanitizeText((dni || "").trim()),
      telefono: sanitizeText((telefono || "").trim()),
      direccionRetiro: sanitizeText((direccionRetiro || "").trim()),
      nroUsuario: sanitizeText((nroUsuario || "").trim()),
      gmail: emailLimpio,
      motivo: sanitizeText((motivo || "Inscripción administrativa directa").trim()),
      acompanante: Boolean(acompanante),
      viajeDiarioId: viaje.id,
      partida: viaje.partida,
      destino: viaje.destino,
      fecha: viaje.fecha,
      horaSalida: viaje.horaSalida,
      imagenes: "[]",
    });

    if (!resOrden.ok || !resOrden.orden) {
      return NextResponse.json(
        { error: resOrden.error || "No se pudo registrar la solicitud del pasajero en la base de datos." },
        { status: 500 }
      );
    }

    const nuevaOrden = resOrden.orden;

    // Confirmar directamente la orden en el viaje
    await aceptarOrdenDB(nuevaOrden.id, "ACEPTADA", undefined, emailLimpio);

    if (emailLimpio) {
      gmailsPorOrdenStore.set(nuevaOrden.id, emailLimpio);
    }
    await persistirStoresCompletos();

    // Intentar enviar email de confirmación si se indicó un correo válido
    if (emailLimpio) {
      try {
        await enviarMailConfirmacionTurno({
          destinoEmail: emailLimpio,
          nombrePasajero: nuevaOrden.nombre,
          dni: nuevaOrden.dni,
          partida: viaje.partida,
          destino: viaje.destino,
          horaSalida: viaje.horaSalida,
          horaVuelta: viaje.horaVuelta,
          tipoVehiculo: tr ? tr.tipo : "Unidad asignada",
          fecha: viaje.fecha || new Date().toISOString().slice(0, 10),
          acompanante: nuevaOrden.acompanante,
        });
      } catch (err) {
        console.error("Error al enviar email en inscripción administrativa:", err);
      }
    }

    const dataActualizada = await obtenerEstadoGeneral();
    return NextResponse.json({
      ok: true,
      mensaje: `Pasajero ${nuevaOrden.nombre} inscripto exitosamente con cupo confirmado.`,
      orden: nuevaOrden,
      ...dataActualizada,
    });
  }

  if (action === "actualizar_coordenadas_orden") {
    const { ordenId, lat, lng, direccion } = body;
    if (!ordenId || lat == null || lng == null) {
      return NextResponse.json({ error: "Debe indicar el ordenId y las coordenadas lat/lng." }, { status: 400 });
    }

    const oid = Number(ordenId);
    const actual = direccionesRetiroStore.get(oid) || { direccion: "" };
    const nuevaDir = typeof direccion === "string" && direccion.trim() ? direccion.trim() : actual.direccion;

    direccionesRetiroStore.set(oid, {
      direccion: nuevaDir,
      lat: Number(lat),
      lng: Number(lng),
    });
    await persistirStoresCompletos();

    return NextResponse.json({
      ok: true,
      mensaje: "Ubicación del domicilio guardada exitosamente.",
      ordenId: oid,
      lat: Number(lat),
      lng: Number(lng),
      direccion: nuevaDir,
    });
  }

  return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
}
