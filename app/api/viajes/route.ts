import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "../../../lib/auth";
import { sanitizeText, sanitizeIdentifier, sanitizeFilename, validarDataUrlArchivo } from "../../../lib/security";
import { verificarAccesoEnBD } from "../../../lib/auth-guard";
import {
  obtenerEstadoGeneral,
  crearOrdenDB,
  crearViajeDiarioDB,
  crearTransporteDB,
  aceptarOrdenDB,
  reubicarOrdenDB,
  actualizarPerfilUsuarioDB,
  pasoLimiteInscripcion72h,
  esNroUsuarioReservado,
} from "../../../lib/db-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  const data = await obtenerEstadoGeneral();

  // Filtrar viajes para el público general en el portal /viajes:
  // - Los viajes regulares siempre son públicos.
  // - Los viajes exclusivos solo se muestran si fueron habilitados explícitamente (publicoEnWeb: true).
  const viajesPublicos = data.viajesDiarios
    .filter((v) => !v.esExclusivo || Boolean(v.publicoEnWeb))
    .sort((a, b) => {
      const fa = a.fecha || "";
      const fb = b.fecha || "";
      if (fa !== fb) return fa.localeCompare(fb);
      return (a.horaSalida || "").localeCompare(b.horaSalida || "");
    });
  const viajesPublicosIds = new Set(viajesPublicos.map((v) => v.id));

  // Principio de Privacidad ISO 27001 (A.8.11 y A.8.12):
  // El endpoint público de viajes solo entrega la flota y los cupos disponibles.
  // Las órdenes se anonimizan por completo para que los ciudadanos no puedan
  // ver nombres, DNIs, teléfonos, motivos médicos ni recetas de otros usuarios.
  const ordenesAnonimas = data.ordenes
    .filter((o) => o.estado === "ACEPTADA" && o.viajeDiarioId !== null && viajesPublicosIds.has(o.viajeDiarioId))
    .map((o) => ({
      id: o.id,
      viajeDiarioId: o.viajeDiarioId,
      estado: o.estado,
      acompanante: o.acompanante,
      cantidadLugares: o.cantidadLugares || (o.acompanante ? 2 : 1),
    }));

  // Detectar viajes donde el usuario logueado ya cuenta con una solicitud o reserva activa
  const userEmail = (session?.email || "").toLowerCase().trim();
  const userId = session?.id ? Number(session.id) : null;
  const esGoogle = Boolean(session?.sub);
  const misViajesInscriptosIds =
    userId !== null || (esGoogle && userEmail)
      ? data.ordenes
          .filter((o) => {
            if (o.estado === "RECHAZADA" || !o.viajeDiarioId || o.esParaFamiliar) return false;
            if (o.usuarioId && userId !== null) {
              return o.usuarioId === userId;
            }
            const oEmail = (o.gmail || "").toLowerCase().trim();
            return (
              (userId !== null && o.usuarioId === userId) ||
              (esGoogle && userEmail && oEmail && oEmail === userEmail)
            );
          })
          .map((o) => o.viajeDiarioId as number)
      : [];

  return NextResponse.json(
    {
      transportes: data.transportes,
      viajesDiarios: viajesPublicos,
      ordenes: ordenesAnonimas,
      misViajesInscriptosIds,
      sinViajesHoy: viajesPublicos.length === 0,
      mensajeViajes:
        viajesPublicos.length === 0
          ? "El día de hoy no hay viajes registrados."
          : null,
    },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(request: NextRequest) {
  const session = await getSessionFromRequest(request);
  const body = await request.json();
  const { action } = body;

  if (action === "crear_orden") {
    // Control: Registro obligatorio en el sistema (cuenta creada o con Google)
    if (!session || (!session.email && !session.id && !session.nroUsuario)) {
      return NextResponse.json(
        {
          error:
            "Es obligatorio registrarse o iniciar sesión (con cuenta de usuario o con Google) para solicitar o inscribirte en un traslado.",
        },
        { status: 401 }
      );
    }

    const {
      nombre,
      dni,
      nroUsuario,
      imagenes,
      partida,
      destino,
      motivo,
      horaSalida,
      fecha,
      telefono,
      viajeDiarioId,
      acompanante,
      direccionRetiro,
      latRetiro,
      lngRetiro,
      esParaFamiliar,
      parentescoFamiliar,
    } = body;

    const esFamiliar = Boolean(esParaFamiliar);
    const parentescoLimpio = esFamiliar ? sanitizeText(parentescoFamiliar || "", 60) : "";

    if (esFamiliar && !parentescoLimpio) {
      return NextResponse.json(
        { error: "Seleccioná el parentesco del familiar para el que estás solicitando el traslado." },
        { status: 400 }
      );
    }

    if (esFamiliar && (!String(nombre || "").trim() || !String(dni || "").trim())) {
      return NextResponse.json(
        { error: "Completá el nombre y apellido y el DNI del familiar para registrar el traslado." },
        { status: 400 }
      );
    }

    // Validación estricta: usuarios autenticados con Google deben indicar nro de usuario obligatoriamente
    const userEmail = (session.email || "").toLowerCase().trim();
    const esGoogleUser = Boolean(
      userEmail &&
      userEmail.includes("@") &&
      (!session.nroUsuario || session.sub)
    );
    const nroFinal = (nroUsuario || session.nroUsuario || "").trim();

    if (nroUsuario && esNroUsuarioReservado(nroUsuario) && !session.esAdmin && !session.esSuperadmin) {
      return NextResponse.json(
        { error: "El número de usuario ingresado está reservado para administración del sistema." },
        { status: 400 }
      );
    }

    if (esGoogleUser && !esFamiliar && !nroFinal) {
      return NextResponse.json(
        {
          error:
            "Al iniciar sesión con Google es obligatorio ingresar tu Número de Usuario / Socio para registrar la solicitud.",
        },
        { status: 400 }
      );
    }

    // Validación de anticipación mínima: los viajes solo admiten inscripción hasta 72 horas antes de la salida
    if (viajeDiarioId) {
      const estadoActual = await obtenerEstadoGeneral({ sinAutoFinalizar: true });
      const viajeTarget = estadoActual.viajesDiarios.find((v) => v.id === Number(viajeDiarioId));
      const fechaCheck = viajeTarget?.fecha || fecha;
      const horaCheck = viajeTarget?.horaSalida || horaSalida;
      if (pasoLimiteInscripcion72h(fechaCheck, horaCheck)) {
        return NextResponse.json(
          {
            error:
              "Ya pasó el tiempo límite de inscripción. Solo podés inscribirte hasta 72 horas antes de la salida del viaje.",
          },
          { status: 400 }
        );
      }
    }

    // Validación y sanitización de archivos médicos (ISO 27001 A.8.7 y A.8.28)
    let imagenesSanitizadas = "[]";
    if (imagenes) {
      try {
        const parsed = typeof imagenes === "string" ? JSON.parse(imagenes) : imagenes;
        if (Array.isArray(parsed)) {
          // Máximo 5 imágenes permitidas por solicitud
          const recortadas = parsed.slice(0, 5);
          const seguras = recortadas
            .filter((img: any) => {
              if (!img || typeof img !== "object") return false;
              const dataUrl = String(img.dataUrl || "");
              return validarDataUrlArchivo(dataUrl, {
                permitirPdf: true,
                maxBytes: 4 * 1024 * 1024,
              });
            })
            .map((img: any) => ({
              nombre: sanitizeFilename(img.nombre),
              dataUrl: String(img.dataUrl),
            }));
          const jsonSeguras = JSON.stringify(seguras);
          if (jsonSeguras.length <= 15 * 1024 * 1024) {
            imagenesSanitizadas = jsonSeguras;
          }
        }
      } catch {
        imagenesSanitizadas = "[]";
      }
    }

    const res = await crearOrdenDB({
      nombre: esFamiliar
        ? sanitizeText(nombre, 120)
        : sanitizeText(nombre || session.name, 120),
      dni: sanitizeIdentifier(dni, 20),
      imagenes: imagenesSanitizadas,
      partida: sanitizeText(partida, 150),
      destino: sanitizeText(destino, 150),
      motivo: sanitizeText(motivo, 250),
      horaSalida: sanitizeText(horaSalida, 10),
      fecha: fecha ? sanitizeIdentifier(fecha, 15) : undefined,
      telefono: sanitizeText(telefono, 30),
      usuarioId: session.id ? Number(session.id) : null,
      viajeDiarioId: viajeDiarioId ? Number(viajeDiarioId) : null,
      gmail: session.email,
      acompanante: Boolean(acompanante),
      nroUsuario: esFamiliar
        ? (nroUsuario ? sanitizeText(nroUsuario, 40) : null)
        : (nroUsuario ? sanitizeText(nroUsuario, 40) : (session.nroUsuario ? String(session.nroUsuario) : null)),
      direccionRetiro: direccionRetiro ? sanitizeText(direccionRetiro, 200) : undefined,
      latRetiro: latRetiro != null && !isNaN(Number(latRetiro)) ? Number(latRetiro) : undefined,
      lngRetiro: lngRetiro != null && !isNaN(Number(lngRetiro)) ? Number(lngRetiro) : undefined,
      esParaFamiliar: esFamiliar,
      parentescoFamiliar: esFamiliar ? parentescoLimpio : null,
      solicitanteNombre: esFamiliar ? sanitizeText(session.name || "", 120) : null,
      solicitanteDni: esFamiliar ? sanitizeIdentifier(session.dni || "", 20) : null,
      solicitanteNroUsuario: esFamiliar ? sanitizeText(session.nroUsuario || "", 40) : null,
      solicitanteEmail: esFamiliar ? sanitizeText(session.email || "", 120) : null,
    });

    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }

    // Auto-actualizar el perfil del usuario solo cuando la solicitud es para sí mismo (nunca pisar el perfil con datos de un familiar)
    if (!esFamiliar) {
      try {
        await actualizarPerfilUsuarioDB({
          id: session.id ? Number(session.id) : null,
          gmail: session.email || null,
          nroUsuario: session.nroUsuario || null,
          nombre: nombre ? sanitizeText(nombre, 120) : undefined,
          dni: dni ? sanitizeIdentifier(dni, 20) : undefined,
          telefono: telefono ? sanitizeText(telefono, 30) : undefined,
          direccion: direccionRetiro ? sanitizeText(direccionRetiro, 180) : undefined,
          latRetiro: latRetiro != null && !isNaN(Number(latRetiro)) ? Number(latRetiro) : undefined,
          lngRetiro: lngRetiro != null && !isNaN(Number(lngRetiro)) ? Number(lngRetiro) : undefined,
          nuevoNroUsuario: nroFinal || undefined,
        });
      } catch {}
    }

    return NextResponse.json({ ok: true, orden: res.orden });
  }

  // Cualquier otra acción operativa requiere privilegios de administrador validados en BD (ISO 27001 A.8.2)
  const adminCheck = await verificarAccesoEnBD(request, "admin");
  if (!adminCheck.ok) {
    return NextResponse.json(
      { error: adminCheck.error },
      { status: adminCheck.status }
    );
  }

  if (action === "crear_viaje_diario" || action === "crear_viaje") {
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
    } = body;
    const res = await crearViajeDiarioDB({
      transporteId: Number(transporteId),
      partida: String(partida || ""),
      destino: String(destino || ""),
      partidaLat: partidaLat !== undefined && partidaLat !== null ? Number(partidaLat) : null,
      partidaLng: partidaLng !== undefined && partidaLng !== null ? Number(partidaLng) : null,
      destinoLat: destinoLat !== undefined && destinoLat !== null ? Number(destinoLat) : null,
      destinoLng: destinoLng !== undefined && destinoLng !== null ? Number(destinoLng) : null,
      horaSalida: String(horaSalida || ""),
      horaVuelta: String(horaVuelta || ""),
      fecha: fecha ? String(fecha) : undefined,
      esExclusivo: Boolean(esExclusivo),
      publicoEnWeb: Boolean(publicoEnWeb),
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, viajeDiario: res.viaje });
  }

  if (action === "crear_transporte") {
    const { tipo, lugaresDisp } = body;
    const transporte = await crearTransporteDB({
      tipo: String(tipo || ""),
      lugaresDisp: Number(lugaresDisp) || 4,
    });
    return NextResponse.json({ ok: true, transporte });
  }

  if (action === "aceptar_solicitud") {
    const { ordenId, estado } = body;
    const res = await aceptarOrdenDB(Number(ordenId), estado || "ACEPTADA");
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "asignar_vehiculo" || action === "reubicar_solicitud") {
    const { ordenId, viajeDiarioId, aceptar } = body;
    const targetId =
      viajeDiarioId === "" || viajeDiarioId === null || viajeDiarioId === undefined
        ? null
        : Number(viajeDiarioId);
    const res = await reubicarOrdenDB(Number(ordenId), targetId, Boolean(aceptar));
    if (!res.ok) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
}
