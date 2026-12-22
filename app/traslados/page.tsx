"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import VehiculoAsientos from "../../components/vehiculo-asientos";
import MapaTrayecto, { CENTRO_ZARATE } from "../../components/mapa-trayecto";
import MapaGoogle from "../../components/mapa-google";
import MapaSelectorDomicilio from "../../components/mapa-selector-domicilio";
import ModalEstadoSolicitud, { type SolicitudEnviadaInfo } from "../../components/modal-estado-solicitud";
import { esSalidaADomicilio, formatearPuntoPartida } from "../../lib/geo-utils";
import type {
  TransporteItem,
  ViajeDiarioItem,
  OrdenItem,
  UsuarioItem,
} from "../../lib/store";

const SERVICIOS_DISPONIBLES = [
  "Turno Médico",
  "Rehabilitación",
  "Estudios / Laboratorio",
  "Hemodiálisis",
  "Trámite Social",
];

const PARENTESCOS_FAMILIAR = [
  "Hijo/a",
  "Padre / Madre",
  "Cónyuge / Pareja",
  "Hermano/a",
  "Abuelo/a",
  "Nieto/a",
  "Otro familiar",
];

export interface ArchivoImagen {
  nombre: string;
  dataUrl: string;
}

export default function TrasladosPage() {
  const [transportes, setTransportes] = useState<TransporteItem[]>([]);
  const [viajesDiarios, setViajesDiarios] = useState<ViajeDiarioItem[]>([]);
  const [ordenes, setOrdenes] = useState<OrdenItem[]>([]);
  const [misViajesInscriptos, setMisViajesInscriptos] = useState<number[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtros uno abajo del otro
  const [servicioElegido, setServicioElegido] = useState<string>("");
  const [fechaFiltro, setFechaFiltro] = useState<string>("");
  const [soloHabilitados72h, setSoloHabilitados72h] = useState<boolean>(false);
  const [partidaFiltro, setPartidaFiltro] = useState<string>("");
  const [destinoFiltro, setDestinoFiltro] = useState<string>("");
  const [horarioFiltro, setHorarioFiltro] = useState<string>("");
  const [paginaActual, setPaginaActual] = useState<number>(1);
  const VIAJES_POR_PAGINA = 20;

  // Viaje cuyo mapa "Ver ruta proyectada" está abierto en modal
  const [viajeMapaModal, setViajeMapaModal] = useState<ViajeDiarioItem | null>(null);

  // Selección de viaje y datos del formulario
  const [viajeSeleccionado, setViajeSeleccionado] = useState<ViajeDiarioItem | null>(null);
  const [usuarioGoogle, setUsuarioGoogle] = useState<UsuarioItem | null>(null);
  const [nombre, setNombre] = useState("");
  const [dni, setDni] = useState("");
  const [nroUsuario, setNroUsuario] = useState("");
  const [telefono, setTelefono] = useState("");
  const [direccionRetiro, setDireccionRetiro] = useState("");
  const [coordRetiro, setCoordRetiro] = useState<{ lat: number; lng: number } | null>(null);
  const [archivosImagenes, setArchivosImagenes] = useState<ArchivoImagen[]>([]);
  const [llevaAcompanante, setLlevaAcompanante] = useState(false);
  const [esParaFamiliar, setEsParaFamiliar] = useState(false);
  const [parentescoFamiliar, setParentescoFamiliar] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Estado de animación "Tu solicitud está pendiente"
  const [solicitudPendiente, setSolicitudPendiente] = useState<{
    orden: OrdenItem;
    vehiculo: string;
  } | null>(null);
  const [modalExitoTraslado, setModalExitoTraslado] = useState<SolicitudEnviadaInfo | null>(null);

  // Modal y formulario de "Solicitud Especial / Traslado a Demanda" (¿No encontrás el viaje que necesitás?)
  const [modalSolicitudEspecial, setModalSolicitudEspecial] = useState(false);
  const [servicioEspecial, setServicioEspecial] = useState("Turno Médico");
  const [partidaEspecial, setPartidaEspecial] = useState("Zárate");
  const [destinoEspecial, setDestinoEspecial] = useState("");
  const [fechaEspecial, setFechaEspecial] = useState(new Date().toISOString().slice(0, 10));
  const [horaEspecial, setHoraEspecial] = useState("08:00");
  const [esParaFamiliarEspecial, setEsParaFamiliarEspecial] = useState(false);
  const [parentescoEspecial, setParentescoEspecial] = useState("");
  const [nombreEspecial, setNombreEspecial] = useState("");
  const [dniEspecial, setDniEspecial] = useState("");
  const [nroUsuarioEspecial, setNroUsuarioEspecial] = useState("");
  const [telefonoEspecial, setTelefonoEspecial] = useState("");
  const [llevaAcompananteEspecial, setLlevaAcompananteEspecial] = useState(false);
  const [imagenesEspecial, setImagenesEspecial] = useState<ArchivoImagen[]>([]);
  const [enviandoEspecial, setEnviandoEspecial] = useState(false);
  const [errorEspecial, setErrorEspecial] = useState<string | null>(null);

  function cambiarTipoDestinatarioTraslado(paraFamiliar: boolean) {
    setEsParaFamiliar(paraFamiliar);
    setErrorMsg(null);
    if (paraFamiliar) {
      setParentescoFamiliar("");
      setNombre("");
      setDni("");
      setNroUsuario("");
      setTelefono("");
    } else {
      setParentescoFamiliar("");
      autocompletarDesdePerfil(usuarioGoogle);
    }
  }

  function cambiarTipoDestinatarioEspecial(paraFamiliar: boolean) {
    setEsParaFamiliarEspecial(paraFamiliar);
    setErrorEspecial(null);
    if (paraFamiliar) {
      setParentescoEspecial("");
      setNombreEspecial("");
      setDniEspecial("");
      setNroUsuarioEspecial("");
      setTelefonoEspecial("");
    } else {
      setParentescoEspecial("");
      setNombreEspecial(usuarioGoogle ? usuarioGoogle.nombre : "");
      setDniEspecial(usuarioGoogle?.dni ? String(usuarioGoogle.dni) : "");
      setNroUsuarioEspecial(usuarioGoogle?.nroUsuario ? String(usuarioGoogle.nroUsuario) : "");
      setTelefonoEspecial(usuarioGoogle?.telefono ? String(usuarioGoogle.telefono) : "");
    }
  }

  function autocompletarDesdePerfil(user: UsuarioItem | null) {
    if (!user) return;
    if (user.nombre) {
      setNombre(user.nombre);
      setNombreEspecial(user.nombre);
    }
    if (user.dni) {
      setDni(String(user.dni));
      setDniEspecial(String(user.dni));
    }
    if (user.telefono) {
      setTelefono(String(user.telefono));
      setTelefonoEspecial(String(user.telefono));
    }
    if (user.direccion) {
      setDireccionRetiro(String(user.direccion));
      if (user.latRetiro != null && user.lngRetiro != null && !isNaN(Number(user.latRetiro))) {
        setCoordRetiro({ lat: Number(user.latRetiro), lng: Number(user.lngRetiro) });
      }
    }
    if (user.nroUsuario) {
      setNroUsuario(String(user.nroUsuario));
      setNroUsuarioEspecial(String(user.nroUsuario));
    }
  }

  async function sincronizarUsuario() {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        if (data?.authenticated && data?.user) {
          setUsuarioGoogle(data.user);
          autocompletarDesdePerfil(data.user);
          return;
        }
      }
      setUsuarioGoogle(null);
    } catch {
      setUsuarioGoogle(null);
    }
  }

  async function cargarDatos() {
    setCargando(true);
    try {
      const res = await fetch("/api/viajes", { cache: "no-store" });
      const data = await res.json();
      const listaViajes: ViajeDiarioItem[] = data.viajesDiarios || [];
      setTransportes(data.transportes || []);
      setViajesDiarios(listaViajes);
      setOrdenes(data.ordenes || []);
      setMisViajesInscriptos(data.misViajesInscriptosIds || []);

      // Si un viaje o destino fue eliminado desde /admin, limpiar selección o filtro obsoleto
      setViajeSeleccionado((prev) =>
        prev && listaViajes.some((v) => v.id === prev.id) ? prev : null
      );
      setPartidaFiltro((prev) =>
        prev && listaViajes.some((v) => v.partida === prev) ? prev : ""
      );
      setDestinoFiltro((prev) =>
        prev && listaViajes.some((v) => v.destino === prev) ? prev : ""
      );
      setHorarioFiltro((prev) =>
        prev && listaViajes.some((v) => v.horaSalida === prev) ? prev : ""
      );
    } catch {
      setErrorMsg("Error al cargar los viajes disponibles.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    sincronizarUsuario();
    cargarDatos();
    try {
      const saved = localStorage.getItem("cez_domicilio_guardado");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.texto) {
          setDireccionRetiro((prev) => prev || parsed.texto);
        }
        if (parsed?.coord?.lat && parsed?.coord?.lng) {
          setCoordRetiro((prev) => prev || parsed.coord);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (viajeSeleccionado && usuarioGoogle) {
      const timer = setTimeout(() => {
        const el = document.getElementById("formulario-inscripcion");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [viajeSeleccionado, usuarioGoogle]);

  useEffect(() => {
    if (!solicitudPendiente) return;
    const timer = setTimeout(() => {
      const el = document.getElementById("estado-solicitud-pendiente");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }, 80);
    return () => clearTimeout(timer);
  }, [solicitudPendiente]);

  useEffect(() => {
    if (!errorMsg) return;
    const timer = setTimeout(() => {
      const el = document.getElementById("alerta-error-viajes");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [errorMsg]);

  useEffect(() => {
    setPaginaActual(1);
  }, [fechaFiltro, soloHabilitados72h, partidaFiltro, destinoFiltro, horarioFiltro]);

  const dLocal = new Date();
  const hoyStr = `${dLocal.getFullYear()}-${String(dLocal.getMonth() + 1).padStart(2, "0")}-${String(dLocal.getDate()).padStart(2, "0")}`;
  const horaActualStr = `${String(dLocal.getHours()).padStart(2, "0")}:${String(dLocal.getMinutes()).padStart(2, "0")}`;

  const fechaLimite15Dias = new Date(dLocal.getFullYear(), dLocal.getMonth(), dLocal.getDate() + 15);
  const limite15DiasStr = `${fechaLimite15Dias.getFullYear()}-${String(fechaLimite15Dias.getMonth() + 1).padStart(2, "0")}-${String(fechaLimite15Dias.getDate()).padStart(2, "0")}`;

  function esViajeDentroDe72h(fechaIso?: string, hora?: string): boolean {
    const f = (fechaIso || hoyStr).trim();
    const m = (hora || "00:00").trim().match(/(\d{1,2}):(\d{2})/);
    const hh = m ? m[1].padStart(2, "0") : "00";
    const mm = m ? m[2].padStart(2, "0") : "00";
    const ts = Date.parse(`${f}T${hh}:${mm}:00-03:00`);
    return !Number.isNaN(ts) && ts - Date.now() < 72 * 60 * 60 * 1000;
  }

  function formatearFechaViaje(fechaIso: string): string {
    if (!fechaIso || !/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) return fechaIso;
    const [y, m, d] = fechaIso.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const dias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const prefijo = fechaIso === hoyStr ? "Hoy · " : "";
    return `${prefijo}${dias[dt.getDay()]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
  }

  const viajesActivos = viajesDiarios
    .filter((v) => {
      const fViaje = v.fecha || hoyStr;
      if (fViaje < hoyStr) return false;
      if (fViaje > limite15DiasStr) return false;
      if (fViaje === hoyStr && v.horaSalida && v.horaSalida <= horaActualStr) return false;
      return true;
    })
    .sort((a, b) => {
      const fa = a.fecha || hoyStr;
      const fb = b.fecha || hoyStr;
      if (fa !== fb) return fa.localeCompare(fb);
      return (a.horaSalida || "").localeCompare(b.horaSalida || "");
    });

  const fechasUnicas = Array.from(new Set(viajesActivos.map((v) => v.fecha || hoyStr))).sort();
  const partidasUnicas = Array.from(new Set(viajesActivos.map((v) => v.partida)));
  const destinosUnicos = Array.from(new Set(viajesActivos.map((v) => v.destino)));
  const horariosUnicos = Array.from(new Set(viajesActivos.map((v) => v.horaSalida))).sort();

  const viajesFiltrados = viajesActivos.filter((v) => {
    const fViaje = v.fecha || hoyStr;
    if (fechaFiltro && fViaje !== fechaFiltro) return false;
    if (soloHabilitados72h && esViajeDentroDe72h(fViaje, v.horaSalida)) return false;
    if (partidaFiltro && v.partida !== partidaFiltro) return false;
    if (destinoFiltro && v.destino !== destinoFiltro) return false;
    if (horarioFiltro && v.horaSalida !== horarioFiltro) return false;
    return true;
  });

  const totalPaginas = Math.max(1, Math.ceil(viajesFiltrados.length / VIAJES_POR_PAGINA));
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const indiceInicioPagina = (paginaSegura - 1) * VIAJES_POR_PAGINA;
  const viajesPaginados = viajesFiltrados.slice(
    indiceInicioPagina,
    indiceInicioPagina + VIAJES_POR_PAGINA
  );

  function irAPagina(nuevaPagina: number) {
    const clamped = Math.max(1, Math.min(totalPaginas, nuevaPagina));
    setPaginaActual(clamped);
    const el = document.getElementById("seccion-viajes-disponibles");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  }

  function obtenerTransporte(transporteId: number) {
    return transportes.find((t) => t.id === transporteId);
  }

  // Solo descuentan lugar los clientes cuya solicitud fue ACEPTADA (aprobada)
  function obtenerOrdenesDeViaje(viajeId: number) {
    return ordenes.filter(
      (o) => o.viajeDiarioId === viajeId && o.estado === "ACEPTADA"
    );
  }

  // Leer múltiples archivos de imagen al mismo tiempo
  function handleSubirArchivos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const listaArchivos = Array.from(files);
    Promise.all(
      listaArchivos.map(
        (file) =>
          new Promise<ArchivoImagen>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              resolve({
                nombre: file.name,
                dataUrl: typeof reader.result === "string" ? reader.result : "",
              });
            };
            reader.readAsDataURL(file);
          })
      )
    ).then((nuevasImagenes) => {
      setArchivosImagenes((prev) => [...prev, ...nuevasImagenes]);
    });
  }

  function quitarImagen(idx: number) {
    setArchivosImagenes((prev) => prev.filter((_, i) => i !== idx));
  }

  function abrirModalSolicitudEspecial() {
    setServicioEspecial(servicioElegido || "Turno Médico");
    setPartidaEspecial(partidaFiltro || "Zárate");
    setDestinoEspecial(destinoFiltro || "");
    const d = new Date();
    const hoyActual = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const horaActual = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const horaSiguiente = `${String(Math.min(23, d.getHours() + 1)).padStart(2, "0")}:00`;

    setFechaEspecial(hoyActual);
    setHoraEspecial(horarioFiltro && horarioFiltro > horaActual ? horarioFiltro : horaSiguiente);
    setEsParaFamiliarEspecial(false);
    setParentescoEspecial("");
    setNombreEspecial(usuarioGoogle ? usuarioGoogle.nombre : nombre);
    setDniEspecial(usuarioGoogle?.dni ? String(usuarioGoogle.dni) : dni);
    setTelefonoEspecial(usuarioGoogle?.telefono ? String(usuarioGoogle.telefono) : telefono);
    setNroUsuarioEspecial(usuarioGoogle?.nroUsuario ? String(usuarioGoogle.nroUsuario) : nroUsuario);
    setLlevaAcompananteEspecial(llevaAcompanante);
    setImagenesEspecial([]);
    setErrorEspecial(null);
    setModalSolicitudEspecial(true);
  }

  function handleSubirArchivosEspecial(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const listaArchivos = Array.from(files);
    Promise.all(
      listaArchivos.map(
        (file) =>
          new Promise<ArchivoImagen>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              resolve({
                nombre: file.name,
                dataUrl: typeof reader.result === "string" ? reader.result : "",
              });
            };
            reader.readAsDataURL(file);
          })
      )
    ).then((nuevasImagenes) => {
      setImagenesEspecial((prev) => [...prev, ...nuevasImagenes]);
    });
  }

  function quitarImagenEspecial(idx: number) {
    setImagenesEspecial((prev) => prev.filter((_, i) => i !== idx));
  }

  async function enviarSolicitudEspecial(e: React.FormEvent) {
    e.preventDefault();
    if (!usuarioGoogle || !usuarioGoogle.id) {
      setErrorEspecial(
        "Es obligatorio registrarse o iniciar sesión para enviar tu solicitud de traslado."
      );
      return;
    }
    if (esParaFamiliarEspecial && !parentescoEspecial.trim()) {
      setErrorEspecial("Seleccioná el parentesco del familiar para el que estás solicitando el traslado.");
      return;
    }
    if (!esParaFamiliarEspecial && usuarioGoogle.esGoogle && !nroUsuarioEspecial.trim()) {
      setErrorEspecial(
        "Al estar registrado/a con Google, es obligatorio ingresar tu Nro. de Usuario / Socio."
      );
      return;
    }
    if (!destinoEspecial.trim()) {
      setErrorEspecial("Por favor ingresá el destino al que necesitás viajar.");
      return;
    }
    if (!partidaEspecial.trim()) {
      setErrorEspecial("Por favor ingresá la localidad o punto de partida.");
      return;
    }
    if (esParaFamiliarEspecial && !nombreEspecial.trim()) {
      setErrorEspecial("Por favor ingresá el nombre y apellido del familiar.");
      return;
    }
    if (!dniEspecial.trim()) {
      setErrorEspecial(
        esParaFamiliarEspecial
          ? "Por favor ingresá el DNI del familiar."
          : "Por favor ingresá tu número de DNI."
      );
      return;
    }
    if (!telefonoEspecial.trim()) {
      setErrorEspecial("Por favor ingresá un teléfono de contacto.");
      return;
    }

    const d = new Date();
    const hoyActual = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const horaActual = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

    if (fechaEspecial < hoyActual) {
      setErrorEspecial("No podés solicitar un viaje para una fecha pasada. Por favor seleccioná hoy o una fecha posterior.");
      return;
    }
    if (fechaEspecial === hoyActual && (horaEspecial.trim() || "08:00") <= horaActual) {
      setErrorEspecial(`El horario elegido (${horaEspecial.trim()} hs) ya pasó hoy (hora actual: ${horaActual} hs). Por favor seleccioná un horario posterior.`);
      return;
    }

    setEnviandoEspecial(true);
    setErrorEspecial(null);

    try {
      const res = await fetch("/api/viajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "crear_orden",
          nombre: esParaFamiliarEspecial
            ? nombreEspecial.trim()
            : (nombreEspecial.trim() || usuarioGoogle.nombre),
          dni: dniEspecial.trim(),
          telefono: telefonoEspecial.trim(),
          nroUsuario: esParaFamiliarEspecial
            ? (nroUsuarioEspecial.trim() || undefined)
            : (nroUsuarioEspecial.trim() || usuarioGoogle.nroUsuario || undefined),
          imagenes: JSON.stringify(imagenesEspecial),
          partida: partidaEspecial.trim(),
          destino: destinoEspecial.trim(),
          direccionRetiro: direccionRetiro ? direccionRetiro.trim() : undefined,
          latRetiro: coordRetiro?.lat != null ? coordRetiro.lat : undefined,
          lngRetiro: coordRetiro?.lng != null ? coordRetiro.lng : undefined,
          motivo: servicioEspecial.trim() || "Turno Médico",
          horaSalida: horaEspecial.trim() || "08:00",
          fecha: fechaEspecial || new Date().toISOString().slice(0, 10),
          viajeDiarioId: null,
          usuarioId: usuarioGoogle.id,
          gmail: usuarioGoogle.gmail || (usuarioGoogle as any).email || "",
          acompanante: llevaAcompananteEspecial,
          esParaFamiliar: esParaFamiliarEspecial,
          parentescoFamiliar: esParaFamiliarEspecial ? parentescoEspecial.trim() : undefined,
        }),
      });

      const data = await res.json();
      setEnviandoEspecial(false);

      if (!res.ok) {
        setErrorEspecial(data.error || "No se pudo registrar la solicitud especial.");
        return;
      }

      setModalSolicitudEspecial(false);
      setSolicitudPendiente({
        orden: data.orden,
        vehiculo: "A coordinar / asignar por Administración",
      });
      setModalExitoTraslado({
        titulo: "¡Solicitud enviada correctamente!",
        subtitulo:
          "Tu pedido de traslado especial quedó en revisión por Administración. Te avisaremos apenas se asigne vehículo y se confirme.",
        estadoBadge: "ESTADO: EN REVISIÓN",
        esParaFamiliar: Boolean(data.orden?.esParaFamiliar || esParaFamiliarEspecial),
        familiarTexto:
          data.orden?.esParaFamiliar || esParaFamiliarEspecial
            ? `Solicitado para tu familiar: ${data.orden?.nombre || nombreEspecial.trim()} (${data.orden?.parentescoFamiliar || parentescoEspecial.trim() || "Familiar"})`
            : undefined,
        detalles: [
          { label: "Nro. de solicitud", valor: `#${data.orden?.id ?? ""}` },
          { label: "Pasajero", valor: `${data.orden?.nombre || nombreEspecial.trim()} · DNI ${data.orden?.dni || dniEspecial.trim()}` },
          { label: "Recorrido", valor: `${data.orden?.partida || partidaEspecial} → ${data.orden?.destino || destinoEspecial}` },
          { label: "Fecha y salida", valor: `${data.orden?.fecha || fechaEspecial} · ${data.orden?.horaSalida || horaEspecial} hs` },
          { label: "Vehículo", valor: "A coordinar por Administración" },
        ],
        hrefPrincipal: "/mis-turnos",
        textoPrincipal: "Ver en Mis Turnos →",
        textoSecundario: "Entendido",
      });
      setDestinoEspecial("");
      setImagenesEspecial([]);
      setLlevaAcompananteEspecial(false);
      await cargarDatos();
    } catch {
      setEnviandoEspecial(false);
      setErrorEspecial("Error al enviar la solicitud al servidor. Intentá nuevamente.");
    }
  }

  async function confirmarOrdenPasajero(e: React.FormEvent) {
    e.preventDefault();
    if (!usuarioGoogle || !usuarioGoogle.id) {
      setErrorMsg(
        "Es obligatorio registrarse o iniciar sesión para elegir un viaje y enviar tu solicitud."
      );
      return;
    }
    if (esParaFamiliar && !parentescoFamiliar.trim()) {
      setErrorMsg("Seleccioná el parentesco del familiar para el que estás solicitando el traslado.");
      return;
    }
    if (!esParaFamiliar && usuarioGoogle.esGoogle && !nroUsuario.trim()) {
      setErrorMsg(
        "Al registrarte con Google es obligatorio ingresar tu Nro. de Usuario / Socio antes de confirmar tu inscripción."
      );
      return;
    }
    if (esParaFamiliar && (!nombre.trim() || !dni.trim())) {
      setErrorMsg("Completá el nombre y apellido y el DNI del familiar antes de enviar.");
      return;
    }
    if (!viajeSeleccionado) return;
    if (!servicioElegido) {
      setErrorMsg("Seleccioná qué servicio / motivo tenés antes de enviar.");
      return;
    }

    if (esSalidaADomicilio(viajeSeleccionado.partida)) {
      if (!direccionRetiro.trim()) {
        setErrorMsg(
          "Para viajes con salida a domicilio es obligatorio ingresar tu calle y altura en Zárate o marcar el punto de retiro en el mapa."
        );
        return;
      }
    }

    const lugaresRequeridos = llevaAcompanante ? 2 : 1;
    const trPrev = obtenerTransporte(viajeSeleccionado.transporteId);
    const ocupadosPrev = obtenerOrdenesDeViaje(viajeSeleccionado.id).reduce(
      (acc, o) => acc + (o.acompanante ? 2 : 1),
      0
    );
    const capacidadPrev = trPrev ? trPrev.lugaresDisp : 4;
    const libresPrev = Math.max(0, capacidadPrev - ocupadosPrev);

    if (lugaresRequeridos > libresPrev) {
      setErrorMsg(
        llevaAcompanante
          ? `Solo queda ${libresPrev} lugar disponible y solicitaste 2 (con acompañante).`
          : "No quedan lugares suficientes disponibles en este viaje."
      );
      return;
    }

    setEnviando(true);
    setErrorMsg(null);

    // Geocodificación garantizada: si no se seleccionó en el mapa pero se escribió texto, obtener coordenadas reales
    let latFinal = coordRetiro ? coordRetiro.lat : undefined;
    let lngFinal = coordRetiro ? coordRetiro.lng : undefined;

    if (esSalidaADomicilio(viajeSeleccionado.partida) && (!latFinal || !lngFinal) && direccionRetiro.trim()) {
      try {
        const geoRes = await fetch(`/api/geocodificar?q=${encodeURIComponent(direccionRetiro.trim())}`);
        if (geoRes.ok) {
          const geoData = await geoRes.json();
          if (geoData.sugerencias && geoData.sugerencias.length > 0) {
            latFinal = geoData.sugerencias[0].lat;
            lngFinal = geoData.sugerencias[0].lng;
          }
        }
      } catch {
        // Fallback silencioso
      }
    }

    const res = await fetch("/api/viajes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "crear_orden",
        nombre,
        dni,
        nroUsuario: nroUsuario.trim() || undefined,
        telefono,
        imagenes: JSON.stringify(archivosImagenes),
        partida: viajeSeleccionado.partida,
        destino: viajeSeleccionado.destino,
        motivo: servicioElegido,
        horaSalida: viajeSeleccionado.horaSalida,
        fecha: viajeSeleccionado.fecha || hoyStr,
        viajeDiarioId: viajeSeleccionado.id,
        usuarioId: usuarioGoogle ? usuarioGoogle.id : null,
        gmail: usuarioGoogle ? (usuarioGoogle.gmail || (usuarioGoogle as any).email || "") : "",
        acompanante: llevaAcompanante,
        direccionRetiro: direccionRetiro.trim() || undefined,
        latRetiro: latFinal,
        lngRetiro: lngFinal,
        esParaFamiliar,
        parentescoFamiliar: esParaFamiliar ? parentescoFamiliar.trim() : undefined,
      }),
    });

    const data = await res.json();
    setEnviando(false);

    if (!res.ok) {
      console.warn("[confirmarOrdenPasajero] Error devuelto por /api/viajes:", data.error);
      setErrorMsg(data.error || "No se pudo registrar la solicitud.");
      return;
    }

    const tr = obtenerTransporte(viajeSeleccionado.transporteId);
    setSolicitudPendiente({
      orden: data.orden,
      vehiculo: tr ? tr.tipo : "Vehículo asignado",
    });
    setModalExitoTraslado({
      titulo: "¡Solicitud enviada correctamente!",
      subtitulo:
        "Tu solicitud de traslado quedó en revisión por Administración. Te avisaremos apenas sea aprobada o rechazada.",
      estadoBadge: "ESTADO: EN REVISIÓN",
      esParaFamiliar: Boolean(data.orden?.esParaFamiliar || esParaFamiliar),
      familiarTexto:
        data.orden?.esParaFamiliar || esParaFamiliar
          ? `Solicitado para tu familiar: ${data.orden?.nombre || nombre.trim()} (${data.orden?.parentescoFamiliar || parentescoFamiliar.trim() || "Familiar"})`
          : undefined,
      detalles: [
        { label: "Nro. de solicitud", valor: `#${data.orden?.id ?? ""}` },
        { label: "Pasajero", valor: `${data.orden?.nombre || nombre.trim()} · DNI ${data.orden?.dni || dni.trim()}` },
        { label: "Recorrido", valor: `${viajeSeleccionado.partida} → ${viajeSeleccionado.destino}` },
        { label: "Fecha y salida", valor: `${viajeSeleccionado.fecha || hoyStr} · ${viajeSeleccionado.horaSalida} hs` },
        { label: "Vehículo", valor: tr ? tr.tipo : "Vehículo asignado" },
      ],
      hrefPrincipal: "/mis-turnos",
      textoPrincipal: "Ver en Mis Turnos →",
      textoSecundario: "Entendido",
    });
    autocompletarDesdePerfil(usuarioGoogle);
    setEsParaFamiliar(false);
    setParentescoFamiliar("");
    setCoordRetiro(null);
    setArchivosImagenes([]);
    setLlevaAcompanante(false);
    setViajeSeleccionado(null);
    await cargarDatos();
  }

  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "28px 18px 48px" }}>
      <div style={{ marginBottom: 16 }}>
        <ModalEstadoSolicitud
          cargando={enviando || enviandoEspecial}
          textoCarga={
            enviandoEspecial
              ? "Enviando solicitud de traslado especial..."
              : "Enviando tu solicitud de traslado..."
          }
          subtextoCarga="Estamos procesando tu pedido y la documentación adjunta. Por favor esperá un momento."
          exito={modalExitoTraslado}
          onCerrarExito={() => setModalExitoTraslado(null)}
          accent="#1e7e45"
          deep="#184e2c"
        />
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "7px 14px",
            borderRadius: 999,
            background: "#F2F7FB",
            border: "1px solid #CDE0EE",
            color: "#163A4A",
            fontSize: 13.5,
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          <span style={{ color: "#3679A8", fontSize: 15, lineHeight: 1 }}>←</span>
          <span>Volver a todos los servicios</span>
        </Link>
      </div>

      {/* NUEVO HERO PANEL INTERACTIVO DE TRASLADOS (SIN CARRUSEL) */}
      {(() => {
        const viajesAbiertos72h = viajesActivos.filter(
          (v) => !esViajeDentroDe72h(v.fecha || hoyStr, v.horaSalida)
        );
        const proximaSalida = viajesAbiertos72h[0] || viajesActivos[0] || null;
        return (
          <section
            style={{
              position: "relative",
              overflow: "hidden",
              borderRadius: 24,
              background: "linear-gradient(135deg, #0f3620 0%, #184e2c 52%, #1f6b3d 100%)",
              color: "#ffffff",
              padding: "28px 26px",
              marginBottom: 24,
              boxShadow: "0 18px 42px -12px rgba(15, 54, 32, 0.35)",
              border: "1px solid rgba(212, 225, 55, 0.28)",
            }}
          >
            {/* Decoración sutil de rutas en el fondo */}
            <svg
              aria-hidden="true"
              viewBox="0 0 420 220"
              style={{
                position: "absolute",
                right: -20,
                top: -10,
                width: 360,
                height: 200,
                opacity: 0.12,
                pointerEvents: "none",
              }}
            >
              <path
                d="M20 180 C 110 160, 120 40, 220 70 S 330 170, 400 30"
                fill="none"
                stroke="#d4e137"
                strokeWidth="3"
                strokeDasharray="7 7"
              />
              <circle cx="20" cy="180" r="6" fill="#d4e137" />
              <circle cx="220" cy="70" r="6" fill="#ffffff" />
              <circle cx="400" cy="30" r="7" fill="#d4e137" />
            </svg>

            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
                gap: 22,
                alignItems: "center",
              }}
            >
              {/* Columna izquierda: título, flujo y accesos rápidos */}
              <div>
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "5px 12px",
                    borderRadius: 999,
                    background: "rgba(212, 225, 55, 0.16)",
                    border: "1px solid rgba(212, 225, 55, 0.45)",
                    color: "#e9f37c",
                    fontSize: 11.5,
                    fontWeight: 800,
                    letterSpacing: "0.45px",
                    marginBottom: 12,
                  }}
                >
                  <span>🚐</span>
                  <span>SERVICIOS SOCIALES · TRASLADO DE PACIENTES</span>
                </div>

                <h1
                  style={{
                    margin: "0 0 8px",
                    fontSize: "clamp(24px, 3.2vw, 33px)",
                    fontWeight: 900,
                    lineHeight: 1.15,
                    letterSpacing: "-0.4px",
                    color: "#ffffff",
                  }}
                >
                  Reservá tu traslado en minutos
                </h1>

                <p
                  style={{
                    margin: "0 0 18px",
                    fontSize: 14.5,
                    color: "rgba(236, 253, 245, 0.88)",
                    lineHeight: 1.55,
                    maxWidth: 520,
                  }}
                >
                  Consultá la programación de los próximos 15 días, revisá la ruta proyectada y solicitá lugar para vos o para un familiar.
                </p>

                {/* Pasos rápidos */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 18,
                  }}
                >
                  {[
                    { n: "1", t: "Filtrá destino y fecha" },
                    { n: "2", t: "Elegí horario y vehículo" },
                    { n: "3", t: "Confirmá para vos o familiar" },
                  ].map((step) => (
                    <span
                      key={step.n}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "5px 10px",
                        borderRadius: 10,
                        background: "rgba(255, 255, 255, 0.1)",
                        border: "1px solid rgba(255, 255, 255, 0.16)",
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#f0fdf4",
                      }}
                    >
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          background: "#d4e137",
                          color: "#184e2c",
                          fontSize: 11,
                          fontWeight: 900,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {step.n}
                      </span>
                      {step.t}
                    </span>
                  ))}
                </div>

                {/* Botones de acción rápida */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  <button
                    type="button"
                    onClick={abrirModalSolicitudEspecial}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "11px 18px",
                      borderRadius: 12,
                      border: "none",
                      background: "#d4e137",
                      color: "#143d23",
                      fontSize: 13.5,
                      fontWeight: 900,
                      cursor: "pointer",
                      boxShadow: "0 8px 20px rgba(0, 0, 0, 0.22)",
                    }}
                  >
                    <span>+</span>
                    <span>Solicitar traslado especial</span>
                  </button>

                  <Link
                    href="/mis-turnos"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                      padding: "11px 16px",
                      borderRadius: 12,
                      background: "rgba(255, 255, 255, 0.12)",
                      border: "1px solid rgba(255, 255, 255, 0.28)",
                      color: "#ffffff",
                      fontSize: 13.5,
                      fontWeight: 800,
                      textDecoration: "none",
                    }}
                  >
                    <span>Ver Mis Turnos</span>
                    <span>→</span>
                  </Link>
                </div>
              </div>

              {/* Columna derecha: Panel en vivo de disponibilidad y próxima salida */}
              <div
                style={{
                  background: "rgba(255, 255, 255, 0.09)",
                  backdropFilter: "blur(8px)",
                  borderRadius: 18,
                  border: "1px solid rgba(255, 255, 255, 0.18)",
                  padding: "16px 18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: 12,
                      background: "rgba(15, 23, 42, 0.24)",
                      border: "1px solid rgba(255, 255, 255, 0.12)",
                    }}
                  >
                    <div style={{ fontSize: 11, color: "rgba(236, 253, 245, 0.78)", fontWeight: 700 }}>
                      Programados
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: "#ffffff", marginTop: 2 }}>
                      {cargando ? "—" : viajesActivos.length}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: 12,
                      background: "rgba(15, 23, 42, 0.24)",
                      border: "1px solid rgba(212, 225, 55, 0.35)",
                    }}
                  >
                    <div style={{ fontSize: 11, color: "#e9f37c", fontWeight: 700 }}>
                      Abiertos (+72h)
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: "#d4e137", marginTop: 2 }}>
                      {cargando ? "—" : viajesAbiertos72h.length}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: 12,
                      background: "rgba(15, 23, 42, 0.24)",
                      border: "1px solid rgba(255, 255, 255, 0.12)",
                    }}
                  >
                    <div style={{ fontSize: 11, color: "rgba(236, 253, 245, 0.78)", fontWeight: 700 }}>
                      Destinos
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: "#ffffff", marginTop: 2 }}>
                      {cargando ? "—" : destinosUnicos.length}
                    </div>
                  </div>
                </div>

                {proximaSalida ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDestinoFiltro(proximaSalida.destino);
                      setFechaFiltro(proximaSalida.fecha || "");
                      const el = document.getElementById("seccion-viajes-disponibles");
                      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    style={{
                      textAlign: "left",
                      padding: "12px 14px",
                      borderRadius: 13,
                      background: "rgba(255, 255, 255, 0.95)",
                      color: "#0f2d1b",
                      border: "none",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                      boxShadow: "0 8px 18px rgba(0, 0, 0, 0.15)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        width: "100%",
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 900,
                          color: "#15803d",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                        }}
                      >
                        Próxima salida habilitada
                      </span>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 800,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background: "#dcfce7",
                          color: "#166534",
                        }}
                      >
                        {proximaSalida.horaSalida} hs
                      </span>
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: "#143d23" }}>
                      {proximaSalida.destino}
                    </div>
                    <div style={{ fontSize: 12, color: "#475569", fontWeight: 600 }}>
                      {formatearFechaViaje(proximaSalida.fecha || hoyStr)} · Desde {proximaSalida.partida}
                    </div>
                  </button>
                ) : (
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: 13,
                      background: "rgba(255, 255, 255, 0.12)",
                      fontSize: 12.5,
                      color: "#ecfdf5",
                      lineHeight: 1.45,
                    }}
                  >
                    Si no encontrás un recorrido publicado, podés pedir un <strong>traslado especial a demanda</strong> y Administración lo coordina.
                  </div>
                )}

                <div
                  style={{
                    fontSize: 11.5,
                    color: "rgba(236, 253, 245, 0.85)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontWeight: 600,
                  }}
                >
                  <span>⏱</span>
                  <span>Inscripción habilitada hasta 72 hs antes de cada salida programada.</span>
                </div>
              </div>
            </div>
          </section>
        );
      })()}

      {errorMsg && (
        <div
          id="alerta-error-viajes"
          style={{
            padding: "14px 18px",
            marginBottom: 20,
            borderRadius: 12,
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
            fontWeight: 600,
            fontSize: 14,
            scrollMarginTop: 90,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* MODAL PARA VER RUTA PROYECTADA */}
      {viajeMapaModal && (
        <div
          className="modal-backdrop"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2000,
            background: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            className="modal-content"
            style={{
              width: "100%",
              maxWidth: 740,
              background: "#ffffff",
              borderRadius: 20,
              border: "2px solid #76a035",
              padding: 22,
              boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 19, color: "#184e2c" }}>
                  Ruta Proyectada del Viaje
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: "#527961" }}>
                  <strong>Salida:</strong> {viajeMapaModal.partida} →{" "}
                  <strong>Destino:</strong> {viajeMapaModal.destino} ({viajeMapaModal.horaSalida} hs)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViajeMapaModal(null)}
                className="btn-close-red"
                aria-label="Cerrar ventana"
                title="Cerrar"
              >
                ✕
              </button>
            </div>

            <MapaGoogle
              partida={viajeMapaModal.partida}
              destino={viajeMapaModal.destino}
              horaSalida={viajeMapaModal.horaSalida}
              altura={390}
              partidaCoord={
                viajeMapaModal.partidaLat && viajeMapaModal.partidaLng
                  ? { lat: viajeMapaModal.partidaLat, lng: viajeMapaModal.partidaLng }
                  : undefined
              }
              destinoCoord={
                viajeMapaModal.destinoLat && viajeMapaModal.destinoLng
                  ? { lat: viajeMapaModal.destinoLat, lng: viajeMapaModal.destinoLng }
                  : undefined
              }
            />
          </div>
        </div>
      )}

      {/* MODAL: SOLICITAR TRASLADO ESPECIAL / A DEMANDA */}
      {modalSolicitudEspecial && (
        <div
          className="modal-backdrop"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2000,
            background: "rgba(15, 23, 42, 0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            className="modal-content"
            style={{
              width: "100%",
              maxWidth: 640,
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#ffffff",
              borderRadius: 20,
              border: "2px solid #76a035",
              padding: "24px 22px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                marginBottom: 16,
              }}
            >
              <div>
                <span
                  style={{
                    display: "inline-block",
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "#e8f3ec",
                    color: "#184e2c",
                    fontSize: 11,
                    fontWeight: 800,
                    marginBottom: 6,
                  }}
                >
                  SOLICITUD A DEMANDA
                </span>
                <h3 style={{ margin: 0, fontSize: 20, color: "#184e2c", fontWeight: 800 }}>
                  ¿No encontrás el viaje que necesitás?
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "#527961" }}>
                  Completá los datos del traslado que requerís para que la administración evalúe y asigne un remis o combi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalSolicitudEspecial(false)}
                className="btn-close-red"
                aria-label="Cerrar ventana"
                title="Cerrar"
              >
                ✕
              </button>
            </div>

            {!usuarioGoogle ? (
              <div
                style={{
                  padding: 24,
                  borderRadius: 16,
                  background: "#f0fdf4",
                  border: "1.5px solid #86efac",
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: "50%",
                    background: "#dcfce7",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 12px",
                  }}
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                  </svg>
                </div>
                <h4 style={{ margin: "0 0 8px", color: "#166534", fontSize: 17, fontWeight: 800 }}>
                  Registro e inicio de sesión obligatorio
                </h4>
                <p style={{ margin: "0 0 18px", color: "#374151", fontSize: 14 }}>
                  Para solicitar un traslado y recibir el seguimiento oficial de tu vehículo, ingresá con tu cuenta o con Google.
                </p>
                <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                  <Link
                    href="/login?from=/"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "10px 20px",
                      borderRadius: 10,
                      background: "#166534",
                      color: "#ffffff",
                      fontWeight: 700,
                      textDecoration: "none",
                      fontSize: 14,
                    }}
                  >
                    Iniciar sesión / Registrarse →
                  </Link>
                  <a
                    href="/api/auth/google?from=/"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "10px 18px",
                      borderRadius: 10,
                      background: "#ffffff",
                      border: "1.5px solid #cbd5e1",
                      color: "#0f172a",
                      fontWeight: 700,
                      textDecoration: "none",
                      fontSize: 14,
                    }}
                  >
                    Continuar con Google
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={enviarSolicitudEspecial} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {errorEspecial && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      color: "#991b1b",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {errorEspecial}
                  </div>
                )}

                <div className="form-field" style={{ margin: 0 }}>
                  <label className="form-label">Servicio o motivo del viaje</label>
                  <select
                    className="form-input"
                    value={servicioEspecial}
                    onChange={(e) => setServicioEspecial(e.target.value)}
                  >
                    {SERVICIOS_DISPONIBLES.map((srv) => (
                      <option key={srv} value={srv}>
                        {srv}
                      </option>
                    ))}
                    <option value="Tratamiento / Derivación médica">Tratamiento / Derivación médica</option>
                    <option value="Otro motivo social">Otro motivo social</option>
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label">¿Desde dónde salís? (Partida)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ej: Zárate Centro, Domicilio, etc."
                      value={partidaEspecial}
                      onChange={(e) => setPartidaEspecial(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field" style={{ margin: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
                      <label className="form-label" style={{ margin: 0 }}>
                        ¿Adónde tenés que ir? (Destino)
                      </label>
                      <span style={{ fontSize: 11, color: "#166534", fontWeight: 700 }}>
                        🏥 Seleccioná o escribí tu destino
                      </span>
                    </div>

                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ej: Hospital Garrahan, Virgen del Carmen, Posadas..."
                      value={destinoEspecial}
                      onChange={(e) => setDestinoEspecial(e.target.value)}
                      list="destinos-programados-sugerencias"
                      required
                      autoComplete="off"
                    />

                    <datalist id="destinos-programados-sugerencias">
                      {destinosUnicos.map((d) => (
                        <option key={`sug_${d}`} value={d} />
                      ))}
                      <option value="Hospital Virgen del Carmen, Zárate" />
                      <option value="Clínica Privada del Carmen, Zárate" />
                      <option value="Hospital Municipal San José, Campana" />
                      <option value="Hospital de Pediatría Garrahan" />
                      <option value="Hospital de Clínicas José de San Martín" />
                      <option value="Hospital Nacional Posadas" />
                      <option value="Instituto de Oncología Ángel H. Roffo" />
                    </datalist>

                    {/* Chips rápidos de destinos habituales de los viajes programados */}
                    {destinosUnicos.length > 0 && (
                      <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>
                          Destinos de viajes programados:
                        </span>
                        {destinosUnicos.slice(0, 5).map((d) => {
                          const activo = destinoEspecial.toLowerCase().trim() === d.toLowerCase().trim();
                          return (
                            <button
                              key={`chip_${d}`}
                              type="button"
                              onClick={() => setDestinoEspecial(d)}
                              style={{
                                padding: "3px 9px",
                                borderRadius: 999,
                                border: activo ? "1.5px solid #166534" : "1px solid #cbd5e1",
                                background: activo ? "#dcfce7" : "#f8fafc",
                                color: activo ? "#166534" : "#475569",
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: "pointer",
                                transition: "all 0.15s ease",
                              }}
                            >
                              🏥 {d.split(",")[0].trim()}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label">Fecha solicitada</label>
                    <input
                      type="date"
                      className="form-input"
                      value={fechaEspecial}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setFechaEspecial(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label">Horario preferido de salida</label>
                    <input
                      type="time"
                      className="form-input"
                      value={horaEspecial}
                      onChange={(e) => setHoraEspecial(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Selector Para mí / Para un familiar en Solicitud Especial */}
                <div
                  style={{
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: esParaFamiliarEspecial ? "#f5f3ff" : "#f8fafc",
                    border: esParaFamiliarEspecial ? "1.5px solid #a78bfa" : "1px solid #cbd5e1",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: esParaFamiliarEspecial ? "#5b21b6" : "#184e2c" }}>
                    ¿Para quién es este traslado?
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => cambiarTipoDestinatarioEspecial(false)}
                      style={{
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: !esParaFamiliarEspecial ? "2px solid #1e7e45" : "1px solid #cbd5e1",
                        background: !esParaFamiliarEspecial ? "#dcfce7" : "#ffffff",
                        color: !esParaFamiliarEspecial ? "#166534" : "#475569",
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      👤 Para mí
                    </button>
                    <button
                      type="button"
                      onClick={() => cambiarTipoDestinatarioEspecial(true)}
                      style={{
                        padding: "9px 12px",
                        borderRadius: 10,
                        border: esParaFamiliarEspecial ? "2px solid #7c3aed" : "1px solid #cbd5e1",
                        background: esParaFamiliarEspecial ? "#ede9fe" : "#ffffff",
                        color: esParaFamiliarEspecial ? "#5b21b6" : "#475569",
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      👨‍👩‍👧 Para un familiar
                    </button>
                  </div>

                  {esParaFamiliarEspecial && (
                    <>
                      <div
                        style={{
                          padding: "8px 11px",
                          borderRadius: 9,
                          background: "#ffffff",
                          border: "1px solid #ddd6fe",
                          color: "#4c1d95",
                          fontSize: 12,
                          lineHeight: 1.45,
                          fontWeight: 600,
                        }}
                      >
                        Completá los <strong>datos del familiar</strong> que viajará. El administrador verá que solicitaste este traslado desde tu cuenta para otra persona.
                      </div>
                      <div className="form-field" style={{ margin: 0 }}>
                        <label className="form-label" style={{ color: "#5b21b6" }}>
                          Parentesco / Vínculo *
                        </label>
                        <select
                          className="form-input"
                          value={parentescoEspecial}
                          onChange={(e) => setParentescoEspecial(e.target.value)}
                          required
                        >
                          <option value="">Seleccioná el vínculo...</option>
                          {PARENTESCOS_FAMILIAR.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label">
                      {esParaFamiliarEspecial ? "Nombre y apellido del familiar *" : "Nombre y apellido del pasajero"}
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={esParaFamiliarEspecial ? "Ej: María Gómez" : "Ej: Juan Pérez"}
                      value={nombreEspecial}
                      onChange={(e) => setNombreEspecial(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label">
                      {esParaFamiliarEspecial ? "DNI del familiar *" : "DNI del pasajero"}
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Sin puntos"
                      value={dniEspecial}
                      onChange={(e) => setDniEspecial(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label">
                      {esParaFamiliarEspecial ? "Teléfono del familiar / contacto *" : "Teléfono de contacto / WhatsApp"}
                    </label>
                    <input
                      type="tel"
                      className="form-input"
                      placeholder="Ej: 3487 123456"
                      value={telefonoEspecial}
                      onChange={(e) => setTelefonoEspecial(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label" style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>{esParaFamiliarEspecial ? "Nro. de Usuario / Socio del familiar" : "Nro. de Usuario / Socio"}</span>
                      {!esParaFamiliarEspecial && usuarioGoogle?.esGoogle ? (
                        <span style={{ fontSize: 11, color: "#b91c1c", fontWeight: 700 }}>* Requerido</span>
                      ) : (
                        <span style={{ fontSize: 11, color: "#64748b" }}>(Opcional)</span>
                      )}
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={!esParaFamiliarEspecial && usuarioGoogle?.esGoogle ? "Ej: 10425 (Obligatorio)" : "Ej: 10425"}
                      value={nroUsuarioEspecial}
                      onChange={(e) => setNroUsuarioEspecial(e.target.value)}
                      required={!esParaFamiliarEspecial && !!usuarioGoogle?.esGoogle}
                    />
                  </div>
                </div>

                {/* Checkbox acompañante */}
                <div
                  style={{
                    padding: "14px 16px",
                    borderRadius: 12,
                    background: llevaAcompananteEspecial ? "#f0fdf4" : "#f8fafc",
                    border: llevaAcompananteEspecial ? "2px solid #22c55e" : "1.5px solid #cbd5e1",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  onClick={() => setLlevaAcompananteEspecial(!llevaAcompananteEspecial)}
                >
                  <input
                    type="checkbox"
                    id="acompEspecialCheck"
                    checked={llevaAcompananteEspecial}
                    onChange={(e) => setLlevaAcompananteEspecial(e.target.checked)}
                    style={{ width: 19, height: 19, accentColor: "#15803d", marginTop: 2, cursor: "pointer" }}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <div style={{ flex: 1 }}>
                    <label
                      htmlFor="acompEspecialCheck"
                      style={{
                        display: "block",
                        fontWeight: 700,
                        fontSize: 14,
                        color: llevaAcompananteEspecial ? "#166534" : "#1e293b",
                        cursor: "pointer",
                      }}
                    >
                      ¿Viajás con acompañante? (ocupa 2 lugares)
                    </label>
                    <span style={{ fontSize: 12, color: "#64748b" }}>
                      {llevaAcompananteEspecial
                        ? "✓ Se solicitarán 2 asientos en el vehículo que asigne la administración."
                        : "Marcá esta casilla si necesitás viajar acompañado por otra persona."}
                    </span>
                  </div>
                </div>

                {/* Adjuntar comprobante / orden médica */}
                <div className="form-field" style={{ margin: 0 }}>
                  <label className="form-label">
                    Comprobante / Orden médica / Turno (Opcional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="form-input"
                    onChange={handleSubirArchivosEspecial}
                  />
                  {imagenesEspecial.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
                      {imagenesEspecial.map((img, i) => (
                        <div
                          key={i}
                          style={{
                            position: "relative",
                            width: 68,
                            height: 68,
                            borderRadius: 10,
                            overflow: "hidden",
                            border: "1px solid #cbd5e1",
                          }}
                        >
                          <img
                            src={img.dataUrl}
                            alt={img.nombre}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                          <button
                            type="button"
                            onClick={() => quitarImagenEspecial(i)}
                            style={{
                              position: "absolute",
                              top: 2,
                              right: 2,
                              width: 18,
                              height: 18,
                              borderRadius: "50%",
                              background: "#dc2626",
                              color: "#fff",
                              border: "none",
                              fontSize: 10,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 8 }}>
                  <button
                    type="button"
                    onClick={() => setModalSolicitudEspecial(false)}
                    style={{
                      padding: "11px 18px",
                      borderRadius: 12,
                      background: "#f1f5f9",
                      color: "#475569",
                      border: "1px solid #cbd5e1",
                      fontWeight: 700,
                      cursor: "pointer",
                      fontSize: 14,
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={enviandoEspecial}
                    style={{
                      padding: "11px 24px",
                      borderRadius: 12,
                      background: "#184e2c",
                      color: "#d4e137",
                      border: "none",
                      fontWeight: 800,
                      cursor: "pointer",
                      fontSize: 14,
                      boxShadow: "0 4px 12px rgba(24, 78, 44, 0.2)",
                    }}
                  >
                    {enviandoEspecial ? "Enviando solicitud..." : "Enviar Solicitud a Administración →"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ANIMACIÓN: TU SOLICITUD ESTÁ PENDIENTE */}
      {solicitudPendiente ? (
        <section
          id="estado-solicitud-pendiente"
          className="anim-card"
          style={{
            maxWidth: 640,
            margin: "0 auto",
            background: "#ffffff",
            borderRadius: 20,
            border: "2px solid #76a035",
            padding: "36px 28px",
            textAlign: "center",
            boxShadow: "0 14px 34px rgba(24, 78, 44, 0.10)",
            scrollMarginTop: 90,
          }}
        >
          <div className="pending-badge-ring">
            <div className="pending-spinner" />
          </div>

          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 14px",
              borderRadius: 999,
              background: "#fef9c3",
              color: "#854d0e",
              fontWeight: 800,
              fontSize: 13,
              marginBottom: 12,
            }}
          >
            ESTADO: PENDIENTE DE APROBACIÓN
          </span>

          <h2 style={{ margin: "0 0 8px", fontSize: 24, color: "#184e2c" }}>
            Tu solicitud está pendiente
            <span style={{ marginLeft: 6 }}>
              <span className="dot-1" />
              <span className="dot-2" />
              <span className="dot-3" />
            </span>
          </h2>

          <p style={{ margin: "0 auto 24px", maxWidth: 480, color: "#4d6b57", fontSize: 15, lineHeight: 1.5 }}>
            Recibimos tus datos y comprobantes correctamente. Un administrador revisará tu solicitud y confirmará tu lugar en el vehículo.
          </p>

          <div
            style={{
              maxWidth: 440,
              margin: "0 auto 26px",
              padding: "18px 20px",
              borderRadius: 14,
              background: "#f4f8f5",
              border: "1px solid #dce8df",
              textAlign: "left",
              fontSize: 14,
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#527961" }}>Nro. de Orden:</span>
              <strong style={{ color: "#184e2c" }}>#{solicitudPendiente.orden.id}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#527961" }}>Pasajero:</span>
              <strong style={{ color: "#184e2c" }}>{solicitudPendiente.orden.nombre}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#527961" }}>Vehículo:</span>
              <strong style={{ color: "#184e2c" }}>{solicitudPendiente.vehiculo}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#527961" }}>Servicio:</span>
              <strong>{solicitudPendiente.orden.motivo}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#527961" }}>Recorrido:</span>
              <strong>
                {solicitudPendiente.orden.partida} → {solicitudPendiente.orden.destino}
              </strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#527961" }}>Horario de Salida:</span>
              <strong>{solicitudPendiente.orden.horaSalida} hs</strong>
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              href="/mis-turnos"
              style={{
                padding: "12px 22px",
                borderRadius: 12,
                background: "#d4e137",
                color: "#184e2c",
                fontWeight: 800,
                textDecoration: "none",
              }}
            >
              Ver en Mis Turnos
            </Link>
            <button
              type="button"
              onClick={() => setSolicitudPendiente(null)}
              style={{
                padding: "12px 24px",
                borderRadius: 12,
                border: "none",
                background: "#184e2c",
                color: "#ffffff",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Realizar otra consulta
            </button>
          </div>
        </section>
      ) : cargando ? (
        <div
          style={{
            padding: 36,
            textAlign: "center",
            background: "#ffffff",
            borderRadius: 18,
            border: "1px solid #dce8df",
          }}
        >
          Cargando viajes disponibles...
        </div>
      ) : viajesDiarios.length === 0 ? (
        <div
          style={{
            maxWidth: 640,
            margin: "0 auto",
            padding: "40px 24px",
            borderRadius: 20,
            background: "#ffffff",
            border: "1.5px solid #dce8df",
            textAlign: "center",
            boxShadow: "0 8px 24px rgba(24, 78, 44, 0.05)",
          }}
        >
          <img
            src="/logo.jpg"
            alt="Logo"
            width={64}
            height={64}
            style={{ borderRadius: "50%", marginBottom: 12 }}
          />
          <h2 style={{ margin: "0 0 8px", fontSize: 21, color: "#184e2c" }}>
            El día de hoy no hay viajes registrados.
          </h2>
          <p style={{ margin: "0 0 20px", color: "#527961", fontSize: 15 }}>
            Todavía no hay salidas publicadas para hoy.
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={abrirModalSolicitudEspecial}
              className="btn-solicitar-traslado"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="16" />
                <line x1="8" y1="12" x2="16" y2="12" />
              </svg>
              <span>¿No encontrás tu viaje? Solicitar traslado</span>
              <span className="btn-solicitar-arrow">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </span>
            </button>
            <Link
              href="/admin"
              style={{
                display: "inline-block",
                padding: "12px 20px",
                borderRadius: 12,
                background: "#f1f5f9",
                color: "#334155",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: 14,
                border: "1px solid #cbd5e1",
              }}
            >
              Ir a /admin para crear viajes
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {/* PASO 1: BUSCADOR MODERNO COMPACTO CON CHIPS DE SERVICIO */}
          <section
            className="scroll-reveal"
            style={{
              width: "100%",
              background: "#ffffff",
              borderRadius: 22,
              border: "1px solid #d7e6dc",
              padding: "22px 22px 20px",
              boxShadow: "0 10px 28px rgba(24, 78, 44, 0.06)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 14,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: "#184e2c" }}>
                  1. Filtrá tu traslado
                </h2>
                <p style={{ margin: "2px 0 0", fontSize: 13, color: "#64748b" }}>
                  Elegí el motivo y filtrá por origen, destino, fecha u horario.
                </p>
              </div>

              {(servicioElegido || partidaFiltro || destinoFiltro || fechaFiltro || horarioFiltro || soloHabilitados72h) && (
                <button
                  type="button"
                  onClick={() => {
                    setServicioElegido("");
                    setPartidaFiltro("");
                    setDestinoFiltro("");
                    setFechaFiltro("");
                    setHorarioFiltro("");
                    setSoloHabilitados72h(false);
                  }}
                  style={{
                    padding: "7px 13px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    color: "#334155",
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ✕ Limpiar filtros
                </button>
              )}
            </div>

            {/* Chips rápidos de motivo / servicio */}
            <div style={{ marginBottom: 16 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  color: "#475569",
                  marginBottom: 8,
                  textTransform: "uppercase",
                  letterSpacing: "0.35px",
                }}
              >
                Motivo del viaje {servicioElegido ? `· ${servicioElegido}` : ""}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {SERVICIOS_DISPONIBLES.map((srv) => {
                  const activo = servicioElegido === srv;
                  return (
                    <button
                      key={srv}
                      type="button"
                      onClick={() => setServicioElegido(activo ? "" : srv)}
                      style={{
                        padding: "8px 14px",
                        borderRadius: 999,
                        border: activo ? "1.5px solid #184e2c" : "1px solid #cbd5e1",
                        background: activo ? "#184e2c" : "#f8fafc",
                        color: activo ? "#ffffff" : "#1e293b",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {activo ? "✓ " : ""}
                      {srv}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Grilla horizontal compacta de filtros */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: 12,
                alignItems: "end",
              }}
            >
              <div className="form-field" style={{ marginBottom: 0 }}>
                <label className="form-label">Partida</label>
                <select
                  className="form-input"
                  value={partidaFiltro}
                  onChange={(e) => setPartidaFiltro(e.target.value)}
                >
                  <option value="">Todas las salidas</option>
                  {partidasUnicas.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label className="form-label">Destino</label>
                <select
                  className="form-input"
                  value={destinoFiltro}
                  onChange={(e) => setDestinoFiltro(e.target.value)}
                >
                  <option value="">Todos los destinos</option>
                  {destinosUnicos.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label className="form-label">Fecha (próximos 15 días)</label>
                <select
                  className="form-input"
                  value={fechaFiltro}
                  onChange={(e) => setFechaFiltro(e.target.value)}
                >
                  <option value="">Todas las fechas ({fechasUnicas.length} días)</option>
                  {fechasUnicas.map((f) => {
                    const cantDia = viajesActivos.filter((v) => (v.fecha || hoyStr) === f).length;
                    const todosCerrados = viajesActivos
                      .filter((v) => (v.fecha || hoyStr) === f)
                      .every((v) => esViajeDentroDe72h(f, v.horaSalida));
                    return (
                      <option key={f} value={f}>
                        {formatearFechaViaje(f)} ({cantDia}
                        {todosCerrados ? " · <72h" : " · abierto"})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="form-field" style={{ marginBottom: 0 }}>
                <label className="form-label">Horario</label>
                <select
                  className="form-input"
                  value={horarioFiltro}
                  onChange={(e) => setHorarioFiltro(e.target.value)}
                >
                  <option value="">Todos los horarios</option>
                  {horariosUnicos.map((h) => (
                    <option key={h} value={h}>
                      {h} hs
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pie del buscador: filtro rápido 72h + botón ver resultados */}
            <div
              style={{
                marginTop: 14,
                paddingTop: 14,
                borderTop: "1px solid #eef2f6",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#184e2c",
                  cursor: "pointer",
                  userSelect: "none",
                }}
              >
                <input
                  type="checkbox"
                  checked={soloHabilitados72h}
                  onChange={(e) => setSoloHabilitados72h(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: "#184e2c" }}
                />
                <span>Mostrar solo viajes con inscripción abierta (+72 hs)</span>
              </label>

              <button
                type="button"
                className="btn-alive-primary"
                onClick={() => {
                  const el = document.getElementById("seccion-viajes-disponibles");
                  if (el) {
                    el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }
                }}
                style={{
                  padding: "10px 20px",
                  fontSize: 14,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                Ver viajes ({viajesFiltrados.length})
              </button>
            </div>
          </section>

          {/* PASO 2: VIAJES DISPONIBLES EN GRID CON INFORMACIÓN IMPORTANTE MUY CLARA Y BOTÓN "VER RUTA PROYECTADA" */}
          <section id="seccion-viajes-disponibles" style={{ scrollMarginTop: 90 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 20, color: "#184e2c" }}>
                  2. Viajes disponibles ({viajesFiltrados.length})
                </h2>
                <span style={{ fontSize: 12.5, color: "#64748b", fontWeight: 500 }}>
                  Mostrando programación de los próximos 15 días · Inscripción habilitada hasta 72 hs antes
                  {totalPaginas > 1 ? ` · Página ${paginaSegura} de ${totalPaginas}` : ""}
                </span>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <input
                  type="date"
                  min={hoyStr}
                  max={limite15DiasStr}
                  value={fechaFiltro}
                  onChange={(e) => setFechaFiltro(e.target.value)}
                  aria-label="Filtrar viajes por fecha"
                  style={{
                    padding: "7px 11px",
                    borderRadius: 10,
                    border: "1.5px solid #cbd5e1",
                    background: "#ffffff",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#0f172a",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setSoloHabilitados72h((prev) => !prev)}
                  style={{
                    padding: "8px 13px",
                    borderRadius: 10,
                    border: soloHabilitados72h ? "1.5px solid #166534" : "1.5px solid #cbd5e1",
                    background: soloHabilitados72h ? "#dcfce7" : "#ffffff",
                    color: soloHabilitados72h ? "#14532d" : "#334155",
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {soloHabilitados72h ? "✓ Solo inscripción abierta (+72 hs)" : "Solo inscripción abierta (+72 hs)"}
                </button>
                {(fechaFiltro || soloHabilitados72h || partidaFiltro || destinoFiltro || horarioFiltro) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFechaFiltro("");
                      setSoloHabilitados72h(false);
                      setPartidaFiltro("");
                      setDestinoFiltro("");
                      setHorarioFiltro("");
                    }}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 10,
                      border: "1px solid #cbd5e1",
                      background: "#f8fafc",
                      color: "#475569",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            </div>

            {!usuarioGoogle && (
              <div
                style={{
                  padding: "16px 20px",
                  borderRadius: 14,
                  background: "#f0fdf4",
                  border: "1.5px solid #86efac",
                  color: "#166534",
                  marginBottom: 20,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: "#dcfce7",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                  </div>
                  <div>
                    <strong style={{ display: "block", color: "#166534", fontSize: 14 }}>
                      Registro e inicio de sesión obligatorio
                    </strong>
                    <span style={{ fontSize: 13, color: "#374151" }}>
                      Para inscribirte a un viaje, asociar tu turno y recibir la confirmación de la combi, es necesario iniciar sesión o registrarte.
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <Link
                    href="/login?from=/"
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      background: "#166534",
                      color: "#ffffff",
                      fontWeight: 700,
                      fontSize: 13,
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Iniciar sesión / Registrarse
                  </Link>
                  <a
                    href="/api/auth/google?from=/"
                    style={{
                      padding: "8px 14px",
                      borderRadius: 10,
                      background: "#ffffff",
                      border: "1.5px solid #cbd5e1",
                      color: "#0f172a",
                      fontWeight: 700,
                      fontSize: 13,
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Google
                  </a>
                </div>
              </div>
            )}

            {viajesFiltrados.length === 0 ? (
              <div
                style={{
                  background: "#ffffff",
                  padding: "36px 24px",
                  borderRadius: 20,
                  border: "1.5px dashed #cbd5e1",
                  textAlign: "center",
                  boxShadow: "0 4px 18px rgba(0,0,0,0.02)",
                }}
              >
                <div style={{ fontSize: 36, marginBottom: 8 }}>🔍</div>
                <h3 style={{ margin: "0 0 6px", color: "#1e293b", fontSize: 18, fontWeight: 800 }}>
                  No hay viajes que coincidan con esos filtros
                </h3>
                <p style={{ margin: "0 auto 18px", maxWidth: 460, color: "#64748b", fontSize: 14 }}>
                  ¿No encontrás el viaje que necesitás? Podés enviarnos una solicitud de traslado personalizada para coordinarlo con la administración.
                </p>
                <button
                  type="button"
                  onClick={abrirModalSolicitudEspecial}
                  className="btn-solicitar-traslado"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="16" />
                    <line x1="8" y1="12" x2="16" y2="12" />
                  </svg>
                  <span>Solicitar traslado</span>
                  <span className="btn-solicitar-arrow">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </span>
                </button>
              </div>
            ) : (
              <>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                  gap: 22,
                  alignItems: "stretch",
                }}
              >
                {viajesPaginados.map((viaje) => {
                  const transporte = obtenerTransporte(viaje.transporteId);
                  const userEmail = usuarioGoogle?.gmail?.toLowerCase().trim();
                  const yaInscripto = Boolean(
                    misViajesInscriptos.includes(viaje.id) ||
                    (userEmail &&
                      ordenes.some(
                        (o) =>
                          o.viajeDiarioId === viaje.id &&
                          o.gmail?.toLowerCase().trim() === userEmail &&
                          o.estado !== "RECHAZADA"
                      ))
                  );
                  const ocupados = obtenerOrdenesDeViaje(viaje.id).reduce(
                    (acc, o) => acc + (o.acompanante ? 2 : 1),
                    0
                  );
                  const capacidadTotal = transporte ? transporte.lugaresDisp : 4;
                  const libres = Math.max(0, capacidadTotal - ocupados);
                  const estaCompleto = libres === 0;
                  const quedaUnLugar = libres === 1; // Rojo (1 asiento)
                  const quedanDosLugares = libres === 2; // Amarillo (2 asientos)
                  const seleccionado = viajeSeleccionado?.id === viaje.id;

                  // Regla de 72 horas: el viaje se sigue mostrando, pero si faltan menos de 72 hs ya no permite inscripción
                  const fechaViajeStr = (viaje.fecha || new Date().toISOString().slice(0, 10)).trim();
                  const matchHoraSalida = (viaje.horaSalida || "00:00").trim().match(/(\d{1,2}):(\d{2})/);
                  const hhViaje = matchHoraSalida ? matchHoraSalida[1].padStart(2, "0") : "00";
                  const mmViaje = matchHoraSalida ? matchHoraSalida[2].padStart(2, "0") : "00";
                  const tsSalidaViaje = Date.parse(`${fechaViajeStr}T${hhViaje}:${mmViaje}:00-03:00`);
                  const inscripcionCerrada72h =
                    !Number.isNaN(tsSalidaViaje) &&
                    tsSalidaViaje - Date.now() < 72 * 60 * 60 * 1000;
                  const deshabilitado = estaCompleto || inscripcionCerrada72h;

                  return (
                    <div
                      key={viaje.id}
                      className="interactive-card"
                      style={{
                        position: "relative",
                        overflow: "hidden",
                        borderRadius: 20,
                        border: estaCompleto || quedaUnLugar
                          ? "2px solid #ef4444"
                          : seleccionado
                          ? "2.5px solid #1e7e45"
                          : quedanDosLugares
                          ? "2px solid #eab308"
                          : "1.5px solid #dce8df",
                        background: estaCompleto || quedaUnLugar
                          ? "#fff5f5"
                          : seleccionado
                          ? "#f8fcf9"
                          : quedanDosLugares
                          ? "#fffef5"
                          : "#ffffff",
                        padding: 22,
                        boxShadow: "0 10px 26px rgba(24, 78, 44, 0.06)",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        gap: 16,
                      }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        {/* Ilustración 2D del vehículo + lugares disponibles */}
                        <VehiculoAsientos
                          tipo={transporte ? transporte.tipo : "Vehículo"}
                          lugaresDisp={capacidadTotal}
                          ocupados={ocupados}
                        />

                        {/* Bloque de información con colores diferenciales para Salida (A) y Llegada (B) */}
                        <div
                          style={{
                            borderRadius: 14,
                            overflow: "hidden",
                            border: "1px solid #dce8df",
                            display: "flex",
                            flexDirection: "column",
                            gap: 0,
                          }}
                        >
                          {/* Punto de Salida (A) - Estilo Verde Institucional Suave */}
                          <div
                            style={{
                              background: "#f0fdf4",
                              borderLeft: "5px solid #16a34a",
                              padding: "12px 14px",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                flexWrap: "wrap",
                                gap: 6,
                                marginBottom: 4,
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 6,
                                  fontSize: 11,
                                  fontWeight: 800,
                                  color: "#166534",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.5px",
                                }}
                              >
                                <span
                                  style={{
                                    display: "inline-block",
                                    width: 18,
                                    height: 18,
                                    borderRadius: "50%",
                                    background: "#16a34a",
                                    color: "#ffffff",
                                    textAlign: "center",
                                    lineHeight: "18px",
                                    fontSize: 10,
                                    fontWeight: 800,
                                  }}
                                >
                                  A
                                </span>
                                Punto de Salida
                              </span>

                              {esSalidaADomicilio(viaje.partida) && (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    color: "#64748b",
                                    fontSize: 11.5,
                                    fontWeight: 600,
                                  }}
                                  title="El chofer aguarda hasta 10 minutos en la puerta del domicilio"
                                >
                                  <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="10" />
                                    <polyline points="12 6 12 12 16 14" />
                                  </svg>
                                  <span>Tolerancia 10 min</span>
                                </span>
                              )}
                            </div>

                            <strong style={{ display: "block", fontSize: 16, color: "#14532d" }}>
                              {formatearPuntoPartida(viaje.partida)}
                            </strong>
                          </div>

                          {/* Punto de Llegada (B) - Estilo Azul / Cobalto Diferencial */}
                          <div
                            style={{
                              background: "#eff6ff",
                              borderLeft: "5px solid #2563eb",
                              borderTop: "1px solid #dbeafe",
                              padding: "12px 14px",
                            }}
                          >
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                fontSize: 11,
                                fontWeight: 800,
                                color: "#1e40af",
                                textTransform: "uppercase",
                                letterSpacing: "0.5px",
                                marginBottom: 3,
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-block",
                                  width: 18,
                                  height: 18,
                                  borderRadius: "50%",
                                  background: "#2563eb",
                                  color: "#ffffff",
                                  textAlign: "center",
                                  lineHeight: "18px",
                                  fontSize: 10,
                                  fontWeight: 800,
                                }}
                              >
                                B
                              </span>
                              Punto de Llegada / Destino
                            </span>
                            <strong style={{ display: "block", fontSize: 16, color: "#1e3a8a" }}>
                              {viaje.destino}
                            </strong>
                          </div>
                        </div>

                        {/* Fecha del viaje */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "6px 12px",
                            borderRadius: 10,
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            fontSize: 12,
                            fontWeight: 700,
                            color: "#475569",
                          }}
                        >
                          <span>📅 Fecha de viaje:</span>
                          <strong style={{ color: "#184e2c" }}>
                            {formatearFechaViaje(viaje.fecha || hoyStr)}
                          </strong>
                        </div>

                        {/* Horarios grandes y claros */}
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: 10,
                          }}
                        >
                          <div
                            style={{
                              background: "#e8f3ec",
                              borderRadius: 12,
                              padding: "10px 12px",
                              textAlign: "center",
                            }}
                          >
                            <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#2d5a3c" }}>
                              HORA SALIDA
                            </span>
                            <strong style={{ fontSize: 18, color: "#184e2c" }}>
                              {viaje.horaSalida} hs
                            </strong>
                          </div>
                          <div
                            style={{
                              background: "#f1f5f9",
                              borderRadius: 12,
                              padding: "10px 12px",
                              textAlign: "center",
                            }}
                          >
                            <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: "#475569" }}>
                              HORA REGRESO
                            </span>
                            <strong style={{ fontSize: 18, color: "#334155" }}>
                              {viaje.horaVuelta} hs
                            </strong>
                          </div>
                        </div>
                      </div>

                      {/* Botones de acción: Ver ruta proyectada + Seleccionar viaje */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => setViajeMapaModal(viaje)}
                          className="btn-alive-outline"
                          style={{
                            width: "100%",
                            padding: "9px 14px",
                            fontSize: 13,
                          }}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                            <line x1="8" y1="2" x2="8" y2="18" />
                            <line x1="16" y1="6" x2="16" y2="22" />
                          </svg>
                          <span>Ver ruta proyectada</span>
                        </button>

                        {yaInscripto ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <Link
                              href="/mis-turnos"
                              className="btn-alive-primary"
                              style={{
                                width: "100%",
                                padding: "13px 16px",
                                textAlign: "center",
                                fontSize: 14,
                              }}
                            >
                              ✓ Ya estás inscripto (Ver en Mis Turnos) →
                            </Link>
                            {!deshabilitado && (
                              <button
                                type="button"
                                onClick={() => {
                                  cambiarTipoDestinatarioTraslado(true);
                                  setViajeSeleccionado(viaje);
                                  setTimeout(() => {
                                    const el = document.getElementById("formulario-inscripcion");
                                    if (el) {
                                      el.scrollIntoView({ behavior: "smooth", block: "start" });
                                    }
                                  }, 50);
                                }}
                                style={{
                                  width: "100%",
                                  padding: "9px 14px",
                                  borderRadius: 10,
                                  border: "1.5px solid #a78bfa",
                                  background: "#f5f3ff",
                                  color: "#5b21b6",
                                  fontWeight: 800,
                                  fontSize: 13,
                                  cursor: "pointer",
                                }}
                              >
                                👨‍👩‍👧 Anotar a un familiar en este viaje
                              </button>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={deshabilitado}
                            className={deshabilitado ? "" : seleccionado ? "btn-alive-gold" : "btn-alive-primary"}
                            onClick={() => {
                              if (deshabilitado) return;
                              if (!usuarioGoogle) {
                                window.location.href = "/login?from=/";
                                return;
                              }
                              setEsParaFamiliar(false);
                              setParentescoFamiliar("");
                              autocompletarDesdePerfil(usuarioGoogle);
                              setViajeSeleccionado(viaje);
                              setTimeout(() => {
                                const el = document.getElementById("formulario-inscripcion");
                                if (el) {
                                  el.scrollIntoView({ behavior: "smooth", block: "start" });
                                }
                              }, 50);
                            }}
                            style={{
                              width: "100%",
                              padding: "13px 16px",
                              borderRadius: 12,
                              border: inscripcionCerrada72h && !estaCompleto ? "1.5px solid #cbd5e1" : "none",
                              background: inscripcionCerrada72h && !estaCompleto
                                ? "#f1f5f9"
                                : estaCompleto || quedaUnLugar
                                ? "#dc2626"
                                : !usuarioGoogle
                                ? "#166534"
                                : seleccionado
                                ? "#d4e137"
                                : quedanDosLugares
                                ? "#eab308"
                                : "#184e2c",
                              color: inscripcionCerrada72h && !estaCompleto
                                ? "#64748b"
                                : estaCompleto || quedaUnLugar
                                ? "#ffffff"
                                : !usuarioGoogle
                                ? "#ffffff"
                                : seleccionado
                                ? "#184e2c"
                                : quedanDosLugares
                                ? "#422006"
                                : "#ffffff",
                              fontWeight: 800,
                              fontSize: inscripcionCerrada72h && !estaCompleto ? 13 : 14,
                              opacity: estaCompleto ? 0.9 : 1,
                              cursor: deshabilitado ? "not-allowed" : "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 8,
                            }}
                          >
                            {estaCompleto
                              ? "Vehículo completo (Sin lugares)"
                              : inscripcionCerrada72h
                              ? "Ya pasó el tiempo límite de inscripción (72 hs antes)"
                              : !usuarioGoogle
                              ? "Iniciar sesión / Registrarse para elegir viaje"
                              : seleccionado
                              ? "✓ Viaje seleccionado (Completar formulario abajo)"
                              : quedaUnLugar
                              ? "Inscribirme (¡Queda solo 1 lugar!)"
                              : quedanDosLugares
                              ? "Inscribirme (Quedan 2 lugares)"
                              : "Inscribirme en este viaje"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {totalPaginas > 1 && (
                <div
                  style={{
                    marginTop: 24,
                    padding: "14px 18px",
                    borderRadius: 14,
                    background: "#ffffff",
                    border: "1px solid #d1e4d8",
                    boxShadow: "0 4px 14px rgba(24, 78, 44, 0.06)",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600, color: "#475569" }}>
                    Mostrando{" "}
                    <strong style={{ color: "#184e2c" }}>
                      {indiceInicioPagina + 1}–{Math.min(indiceInicioPagina + VIAJES_POR_PAGINA, viajesFiltrados.length)}
                    </strong>{" "}
                    de <strong style={{ color: "#184e2c" }}>{viajesFiltrados.length}</strong> viajes (máx. {VIAJES_POR_PAGINA} por página)
                  </span>

                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={paginaSegura <= 1}
                      onClick={() => irAPagina(paginaSegura - 1)}
                      style={{
                        padding: "7px 13px",
                        borderRadius: 9,
                        border: "1px solid #cbd5e1",
                        background: paginaSegura <= 1 ? "#f1f5f9" : "#ffffff",
                        color: paginaSegura <= 1 ? "#94a3b8" : "#184e2c",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: paginaSegura <= 1 ? "not-allowed" : "pointer",
                      }}
                    >
                      ← Anterior
                    </button>

                    {Array.from({ length: totalPaginas }, (_, idx) => idx + 1)
                      .filter((p) => p === 1 || p === totalPaginas || Math.abs(p - paginaSegura) <= 1)
                      .map((p, idx, arr) => {
                        const prev = arr[idx - 1];
                        const haySalto = prev && p - prev > 1;
                        return (
                          <span key={p} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            {haySalto && (
                              <span style={{ fontSize: 13, color: "#94a3b8", padding: "0 2px" }}>…</span>
                            )}
                            <button
                              type="button"
                              onClick={() => irAPagina(p)}
                              style={{
                                minWidth: 36,
                                height: 34,
                                padding: "0 10px",
                                borderRadius: 9,
                                border: p === paginaSegura ? "1.5px solid #166534" : "1px solid #cbd5e1",
                                background: p === paginaSegura ? "#166534" : "#ffffff",
                                color: p === paginaSegura ? "#ffffff" : "#334155",
                                fontSize: 13,
                                fontWeight: 800,
                                cursor: "pointer",
                              }}
                            >
                              {p}
                            </button>
                          </span>
                        );
                      })}

                    <button
                      type="button"
                      disabled={paginaSegura >= totalPaginas}
                      onClick={() => irAPagina(paginaSegura + 1)}
                      style={{
                        padding: "7px 13px",
                        borderRadius: 9,
                        border: "1px solid #cbd5e1",
                        background: paginaSegura >= totalPaginas ? "#f1f5f9" : "#ffffff",
                        color: paginaSegura >= totalPaginas ? "#94a3b8" : "#184e2c",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: paginaSegura >= totalPaginas ? "not-allowed" : "pointer",
                      }}
                    >
                      Siguiente →
                    </button>
                  </div>
                </div>
              )}
            </>
            )}
          </section>

          {/* PASO 3: FORMULARIO VERTICAL UNO ABAJO DEL OTRO CON NOMBRE Y MÚLTIPLES ARCHIVOS DE IMAGEN */}
          {viajeSeleccionado && usuarioGoogle && (
            <section
              id="formulario-inscripcion"
              className="anim-card"
              style={{
                maxWidth: 760,
                width: "100%",
                margin: "0 auto",
                background: "#ffffff",
                borderRadius: 20,
                border: "2px solid #1e7e45",
                padding: "24px 20px",
                boxShadow: "0 12px 30px rgba(24, 78, 44, 0.10)",
                scrollMarginTop: 90,
              }}
            >
              <div style={{ marginBottom: 18 }}>
                <h2 style={{ margin: 0, fontSize: 20, color: "#184e2c" }}>
                  3. Completá tus datos para enviar la solicitud
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: "#527961" }}>
                  Viaje seleccionado: <strong>{viajeSeleccionado.partida}</strong> →{" "}
                  <strong>{viajeSeleccionado.destino}</strong> ({viajeSeleccionado.horaSalida} hs)
                </p>
              </div>

              <form onSubmit={confirmarOrdenPasajero}>
                {usuarioGoogle ? (
                  <div
                    style={{
                      marginBottom: 16,
                      padding: "12px 16px",
                      borderRadius: 12,
                      background: "#f0fdf4",
                      border: "1px solid #86efac",
                      fontSize: 13,
                      color: "#166534",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {usuarioGoogle.foto ? (
                        <img
                          src={usuarioGoogle.foto}
                          alt={usuarioGoogle.nombre}
                          style={{ width: 34, height: 34, borderRadius: "50%", objectFit: "cover" }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: "50%",
                            background: "#dcfce7",
                            color: "#166534",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 800,
                            fontSize: 14,
                          }}
                        >
                          {(usuarioGoogle.nombre || "U").charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <span style={{ fontWeight: 700 }}>
                          {usuarioGoogle.nombre}
                        </span>
                        <span style={{ display: "block", fontSize: 12, color: "#15803d" }}>
                          {usuarioGoogle.gmail || `Usuario #${usuarioGoogle.nroUsuario || usuarioGoogle.id}`}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <Link
                        href="/perfil"
                        style={{ color: "#166534", fontWeight: 700, textDecoration: "underline", fontSize: 12 }}
                      >
                        Mi Perfil →
                      </Link>
                    </div>
                  </div>
                ) : null}

                {/* SELECTOR: PARA MÍ O PARA UN FAMILIAR */}
                <div
                  style={{
                    marginBottom: 18,
                    padding: "14px 16px",
                    borderRadius: 14,
                    background: esParaFamiliar ? "#f5f3ff" : "#f8fafc",
                    border: esParaFamiliar ? "1.5px solid #a78bfa" : "1px solid #cbd5e1",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 800, color: esParaFamiliar ? "#5b21b6" : "#184e2c" }}>
                    ¿Para quién es este traslado?
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <button
                      type="button"
                      onClick={() => cambiarTipoDestinatarioTraslado(false)}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 10,
                        border: !esParaFamiliar ? "2px solid #1e7e45" : "1px solid #cbd5e1",
                        background: !esParaFamiliar ? "#dcfce7" : "#ffffff",
                        color: !esParaFamiliar ? "#166534" : "#475569",
                        fontWeight: 800,
                        fontSize: 13.5,
                        cursor: "pointer",
                      }}
                    >
                      👤 Para mí
                    </button>
                    <button
                      type="button"
                      onClick={() => cambiarTipoDestinatarioTraslado(true)}
                      style={{
                        padding: "10px 14px",
                        borderRadius: 10,
                        border: esParaFamiliar ? "2px solid #7c3aed" : "1px solid #cbd5e1",
                        background: esParaFamiliar ? "#ede9fe" : "#ffffff",
                        color: esParaFamiliar ? "#5b21b6" : "#475569",
                        fontWeight: 800,
                        fontSize: 13.5,
                        cursor: "pointer",
                      }}
                    >
                      👨‍👩‍👧 Para un familiar
                    </button>
                  </div>
                  {esParaFamiliar && (
                    <>
                      <div
                        style={{
                          padding: "9px 12px",
                          borderRadius: 10,
                          background: "#ffffff",
                          border: "1px solid #ddd6fe",
                          color: "#4c1d95",
                          fontSize: 12.5,
                          lineHeight: 1.45,
                          fontWeight: 600,
                        }}
                      >
                        Completá abajo los <strong>datos del familiar</strong> que va a viajar. Al administrador se le informará que la solicitud fue hecha desde tu cuenta para otra persona.
                      </div>
                      <div className="form-field" style={{ margin: 0 }}>
                        <label className="form-label" style={{ color: "#5b21b6" }}>
                          Parentesco / Vínculo *
                        </label>
                        <select
                          required
                          className="form-input"
                          value={parentescoFamiliar}
                          onChange={(e) => setParentescoFamiliar(e.target.value)}
                        >
                          <option value="">Seleccioná el vínculo...</option>
                          {PARENTESCOS_FAMILIAR.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}
                </div>

                <div className="form-field">
                  <label className="form-label">
                    {esParaFamiliar ? "Nombre y Apellido del familiar *" : "Nombre y Apellido del cliente"}
                  </label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder={esParaFamiliar ? "Ej: María Gómez" : "Ej: Juan Pérez"}
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>{esParaFamiliar ? "Nro. de Usuario / Socio del familiar" : "Nro. de Usuario / Socio"}</span>
                    {!esParaFamiliar && usuarioGoogle?.esGoogle ? (
                      <span style={{ fontSize: 11, color: "#b91c1c", fontWeight: 700 }}>
                        * Obligatorio para cuentas Google
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                        (Opcional)
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    required={!esParaFamiliar && !!usuarioGoogle?.esGoogle}
                    className="form-input"
                    placeholder={!esParaFamiliar && usuarioGoogle?.esGoogle ? "Ej: 10425 (Obligatorio)" : "Ej: 10425"}
                    value={nroUsuario}
                    onChange={(e) => setNroUsuario(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">
                    {esParaFamiliar ? "Número de DNI del familiar *" : "Número de DNI"}
                  </label>
                  <input
                    type="text"
                    required
                    className="form-input"
                    placeholder={esParaFamiliar ? "Ingresá el DNI del familiar (ej: 40123456)" : "Ingresá tu DNI (ej: 40123456)"}
                    value={dni}
                    onChange={(e) => setDni(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label className="form-label">
                    {esParaFamiliar ? "Teléfono de contacto del familiar *" : "Teléfono de contacto"}
                  </label>
                  <input
                    type="tel"
                    required
                    className="form-input"
                    placeholder="Ej: 3487 12-3456"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                  />
                </div>

                {/* SI EL VIAJE ES CON SALIDA A DOMICILIO: BUSCADOR CON AUTOCOMPLETADO Y CONFIRMACIÓN EN MAPA */}
                {esSalidaADomicilio(viajeSeleccionado.partida) && (
                  <div className="form-field" style={{ marginBottom: 22 }}>
                    <label className="form-label" style={{ marginBottom: 8, color: "#14532d", fontWeight: 800, fontSize: 14 }}>
                      {esParaFamiliar
                        ? "Dirección de retiro a domicilio del familiar (Zárate)"
                        : "Dirección de retiro a domicilio (Zárate)"}
                    </label>

                    <MapaSelectorDomicilio
                      direccionInicial={direccionRetiro}
                      coordInicial={coordRetiro}
                      onSelect={(coord, texto) => {
                        setCoordRetiro(coord);
                        setDireccionRetiro(texto);
                        if (!esParaFamiliar) {
                          try {
                            localStorage.setItem(
                              "cez_domicilio_guardado",
                              JSON.stringify({ texto, coord })
                            );
                          } catch {}
                          // Sincronizar en segundo plano con el perfil del usuario en la base de datos
                          fetch("/api/perfil", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              direccion: texto,
                              latRetiro: coord.lat,
                              lngRetiro: coord.lng,
                            }),
                          }).catch(() => {});
                        }
                      }}
                      altura={440}
                      requerido={true}
                    />
                  </div>
                )}

                <div className="form-field">
                  <label className="form-label">Servicio / Motivo del traslado</label>
                  <select
                    required
                    className="form-input"
                    value={servicioElegido}
                    onChange={(e) => setServicioElegido(e.target.value)}
                  >
                    <option value="">Seleccioná un motivo...</option>
                    {SERVICIOS_DISPONIBLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                {/* CHECKBOX ACOMPAÑANTE (Descuenta 2 lugares) */}
                <div
                  style={{
                    marginBottom: 20,
                    padding: "14px 16px",
                    borderRadius: 14,
                    background: llevaAcompanante ? "#ecfdf5" : "#f8fafc",
                    border: llevaAcompanante ? "1.5px solid #10b981" : "1.5px solid #cbd5e1",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                    transition: "all 0.2s ease",
                  }}
                >
                  <input
                    type="checkbox"
                    id="checkboxAcompanante"
                    checked={llevaAcompanante}
                    onChange={(e) => setLlevaAcompanante(e.target.checked)}
                    style={{
                      width: 20,
                      height: 20,
                      marginTop: 2,
                      accentColor: "#16a34a",
                      cursor: "pointer",
                    }}
                  />
                  <label
                    htmlFor="checkboxAcompanante"
                    style={{ cursor: "pointer", fontSize: 14, color: "#0f172a", userSelect: "none", flex: 1 }}
                  >
                    <strong style={{ color: llevaAcompanante ? "#15803d" : "#0f172a" }}>
                      👥 ¿Viajás con acompañante?
                    </strong>
                    <span style={{ display: "block", fontSize: 13, color: "#475569", marginTop: 3 }}>
                      Al marcar esta casilla se reservarán <strong>2 lugares</strong> en el vehículo (1 para vos y 1 para tu acompañante).
                    </span>
                    {llevaAcompanante && (() => {
                      const tr = viajeSeleccionado ? obtenerTransporte(viajeSeleccionado.transporteId) : null;
                      const ocup = viajeSeleccionado
                        ? obtenerOrdenesDeViaje(viajeSeleccionado.id).reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0)
                        : 0;
                      const cap = tr ? tr.lugaresDisp : 4;
                      const lib = Math.max(0, cap - ocup);
                      if (lib === 1) {
                        return (
                          <span style={{ display: "block", marginTop: 6, fontSize: 12, color: "#dc2626", fontWeight: 700 }}>
                            ⚠️ Atención: Solo queda 1 lugar disponible en este viaje. No es posible viajar con acompañante.
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </label>
                </div>

                <div className="form-field" style={{ marginBottom: 22 }}>
                  <label className="form-label">
                    Imágenes de la Orden Médica / Derivación (podés subir varias a la vez)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleSubirArchivos}
                    className="form-input"
                    style={{ padding: 10 }}
                  />

                  {archivosImagenes.length > 0 && (
                    <div
                      style={{
                        marginTop: 10,
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
                        gap: 10,
                      }}
                    >
                      {archivosImagenes.map((img, i) => (
                        <div
                          key={i}
                          style={{
                            border: "1px solid #dce8df",
                            borderRadius: 10,
                            padding: 6,
                            background: "#f8fbf9",
                            textAlign: "center",
                            position: "relative",
                          }}
                        >
                          <img
                            src={img.dataUrl}
                            alt={img.nombre}
                            style={{
                              width: "100%",
                              height: 70,
                              objectFit: "cover",
                              borderRadius: 6,
                            }}
                          />
                          <span
                            style={{
                              display: "block",
                              fontSize: 10,
                              color: "#475569",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              marginTop: 4,
                            }}
                          >
                            {img.nombre}
                          </span>
                          <button
                            type="button"
                            onClick={() => quitarImagen(i)}
                            style={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              width: 20,
                              height: 20,
                              borderRadius: "50%",
                              border: "none",
                              background: "#dc2626",
                              color: "#ffffff",
                              fontSize: 11,
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {errorMsg && (
                  <div
                    style={{
                      marginBottom: 18,
                      padding: "14px 18px",
                      borderRadius: 14,
                      background: "#fef2f2",
                      border: "2px solid #ef4444",
                      color: "#991b1b",
                      fontSize: 14,
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 12,
                      boxShadow: "0 4px 14px rgba(239, 68, 68, 0.1)",
                    }}
                  >
                    <span style={{ fontSize: 22, lineHeight: 1 }}>⚠️</span>
                    <div style={{ flex: 1 }}>
                      <strong style={{ display: "block", fontSize: 15, marginBottom: 4 }}>
                        No se pudo registrar la solicitud:
                      </strong>
                      <p style={{ margin: "0 0 6px", lineHeight: 1.4 }}>
                        {errorMsg}
                      </p>
                      {errorMsg.toLowerCase().includes("ya contás con una solicitud") && (
                        <div style={{ marginTop: 8 }}>
                          <Link
                            href="/mis-turnos"
                            style={{
                              display: "inline-block",
                              padding: "7px 14px",
                              borderRadius: 8,
                              background: "#991b1b",
                              color: "#ffffff",
                              fontSize: 12,
                              fontWeight: 800,
                              textDecoration: "none",
                            }}
                          >
                            Ir a Mis Turnos para ver el detalle →
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Nota discreta de tolerancia de espera (sin cartel) */}
                <p
                  style={{
                    margin: "0 0 16px",
                    color: "#64748b",
                    fontSize: 12.5,
                    fontWeight: 500,
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    lineHeight: 1.45,
                  }}
                >
                  <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span>
                    Tolerancia de espera: <strong style={{ color: "#334155" }}>10 minutos</strong> en el punto fijado. Presentarse con puntualidad y DNI.
                  </span>
                </p>

                <button
                  type="submit"
                  disabled={enviando}
                  className="btn-primary"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    cursor: enviando ? "not-allowed" : "pointer",
                    transition: "all 0.25s ease",
                  }}
                >
                  {enviando ? (
                    <>
                      <span
                        style={{
                          display: "inline-block",
                          width: 14,
                          height: 14,
                          border: "2px solid #ffffff",
                          borderRightColor: "transparent",
                          borderRadius: "50%",
                          animation: "spinSlow 0.7s linear infinite",
                        }}
                      />
                      <span>En proceso... Registrando solicitud</span>
                    </>
                  ) : (
                    "Enviar Solicitud"
                  )}
                </button>
              </form>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
