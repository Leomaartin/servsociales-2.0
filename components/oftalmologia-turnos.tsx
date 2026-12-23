"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import LoaderEspera from "./loader-espera";
import ExpandableGallery from "./ui/gallery-animation";
import ModalEstadoSolicitud, { type SolicitudEnviadaInfo } from "./modal-estado-solicitud";

interface TurnoDisponibleItem {
  id: number;
  tipo: string;
  idMedico: number;
  dias: string;
  horarios: string;
}

interface FeriadoItem {
  id: number;
  fecha: string;
  motivo: string;
}

interface HorarioOcupadoItem {
  fecha: string;
  hora: string;
}

interface MedicoConTurnos {
  id: number;
  tipoMedico: string;
  nombre: string;
  horario: string;
  foto?: string;
  descripcion?: string;
  cuposPorTurno?: number;
  turnosDisponibles: TurnoDisponibleItem[];
  feriados: FeriadoItem[];
  horariosOcupados: HorarioOcupadoItem[];
}

export interface EspecialidadTurnosProps {
  tipoMedico?: string;
  tituloServicio?: string;
  accent?: string;
  deep?: string;
  soft?: string;
  border?: string;
  glow?: string;
}

const PARENTESCOS_FAMILIAR = [
  "Hijo/a",
  "Padre / Madre",
  "Cónyuge / Pareja",
  "Hermano/a",
  "Abuelo/a",
  "Nieto/a",
  "Otro familiar",
];

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const DIAS_SEMANA_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const NOMBRES_DIA_COMPLETOS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

function toIsoDate(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate()
  ).padStart(2, "0")}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(iso: string, days: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt);
}

function formatearFechaAmigable(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const dt = parseIsoDate(iso);
  return `${NOMBRES_DIA_COMPLETOS[dt.getDay()]} ${dt.getDate()} de ${MESES[dt.getMonth()]}`;
}

function parseHorarios(raw: string): string[] {
  return String(raw || "")
    .split(/[,;\n]+/)
    .map((h) => h.trim())
    .filter((h) => /^\d{1,2}:\d{2}$/.test(h))
    .sort();
}

function esHorarioDentroDe24h(fechaIso: string, horaStr: string): boolean {
  const f = String(fechaIso || "").trim();
  const m = String(horaStr || "").trim().match(/(\d{1,2}):(\d{2})/);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || !m) return true;
  const hh = m[1].padStart(2, "0");
  const mm = m[2].padStart(2, "0");
  const ts = Date.parse(`${f}T${hh}:${mm}:00-03:00`);
  if (Number.isNaN(ts)) return true;
  return ts - Date.now() < 24 * 60 * 60 * 1000;
}

export default function OftalmologiaTurnos({
  tipoMedico = "Oftalmologia",
  tituloServicio = "Oftalmología",
  accent = "#6F9AB8",
  deep = "#4C738F",
  soft = "#ECF2F7",
  border = "#CEE0EC",
  glow = "rgba(111, 154, 184, 0.42)",
}: EspecialidadTurnosProps = {}) {
  const hoy = useMemo(() => {
    const d = new Date();
    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      iso: toIsoDate(d),
    };
  }, []);

  const maxIso3Semanas = useMemo(() => addDays(hoy.iso, 20), [hoy.iso]);

  const [cargando, setCargando] = useState(true);
  const [medicos, setMedicos] = useState<MedicoConTurnos[]>([]);
  const [medicoSelId, setMedicoSelId] = useState<number | null>(null);
  const [areaInfo, setAreaInfo] = useState<{
    direccion: string;
    mapsUrl: string;
    fotos: string[];
  } | null>(null);

  const [mesVista, setMesVista] = useState<{ year: number; month: number }>({
    year: hoy.year,
    month: hoy.month,
  });
  const [esMovil, setEsMovil] = useState(false);
  const [vistaMovil, setVistaMovil] = useState<"mes" | "dia">("mes");
  const [diaDesplegado, setDiaDesplegado] = useState<string | null>(null);
  const [seleccion, setSeleccion] = useState<{ fecha: string; hora: string } | null>(null);
  const [esParaFamiliar, setEsParaFamiliar] = useState(false);
  const [parentescoFamiliar, setParentescoFamiliar] = useState("");
  const [nombrePaciente, setNombrePaciente] = useState("");
  const [nroUsuarioPaciente, setNroUsuarioPaciente] = useState("");
  const [dniPaciente, setDniPaciente] = useState("");
  const [telefonoPaciente, setTelefonoPaciente] = useState("");
  const [ordenMedica, setOrdenMedica] = useState<{ nombre: string; dataUrl: string } | null>(null);
  const perfilUsuarioRef = useRef<{
    nombre: string;
    nroUsuario: string;
    dni: string;
    telefono: string;
  }>({ nombre: "", nroUsuario: "", dni: "", telefono: "" });

  const [reservando, setReservando] = useState(false);
  const [solicitudEnviadaModal, setSolicitudEnviadaModal] = useState<SolicitudEnviadaInfo | null>(null);
  const [msgOk, setMsgOk] = useState<string | null>(null);
  const [msgErr, setMsgErr] = useState<string | null>(null);
  const [requiereLogin, setRequiereLogin] = useState(false);
  const [autenticado, setAutenticado] = useState<boolean | null>(null);
  const [perfilMedicoModal, setPerfilMedicoModal] = useState<MedicoConTurnos | null>(null);

  const horariosPanelRef = useRef<HTMLDivElement | null>(null);
  const pasoConfirmarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const actualizarViewport = () => setEsMovil(window.innerWidth <= 768);
    actualizarViewport();
    window.addEventListener("resize", actualizarViewport);
    return () => window.removeEventListener("resize", actualizarViewport);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const u = data?.usuario || data?.user || null;
        if (!u || !data?.authenticated) {
          setAutenticado(false);
          return;
        }
        setAutenticado(true);
        const perfil = {
          nombre: u.nombre || u.name ? String(u.nombre || u.name) : "",
          nroUsuario: u.nroUsuario ? String(u.nroUsuario) : "",
          dni: u.dni ? String(u.dni) : "",
          telefono: u.telefono ? String(u.telefono) : "",
        };
        perfilUsuarioRef.current = perfil;
        if (perfil.nombre) setNombrePaciente((prev) => prev || perfil.nombre);
        if (perfil.nroUsuario) setNroUsuarioPaciente((prev) => prev || perfil.nroUsuario);
        if (perfil.dni) setDniPaciente((prev) => prev || perfil.dni);
        if (perfil.telefono) setTelefonoPaciente((prev) => prev || perfil.telefono);
      })
      .catch(() => setAutenticado(false));
  }, []);

  async function cargarMedicos(mantenerSeleccionMedico = true) {
    setCargando(true);
    try {
      const res = await fetch(
        `/api/turnos-disponibles?tipo=${encodeURIComponent(tipoMedico)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      const lista: MedicoConTurnos[] = data.medicos || [];
      setMedicos(lista);
      if (lista.length > 0) {
        setMedicoSelId((prev) =>
          mantenerSeleccionMedico && prev && lista.some((m) => m.id === prev)
            ? prev
            : lista[0].id
        );
      }
    } catch {
      setMedicos([]);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarMedicos(false);
    fetch(`/api/areas-medicas?tipo=${encodeURIComponent(tipoMedico)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.area) {
          setAreaInfo({
            direccion: data.area.direccion || "",
            mapsUrl: data.area.mapsUrl || "",
            fotos: Array.isArray(data.area.fotos) ? data.area.fotos : [],
          });
        } else {
          setAreaInfo(null);
        }
      })
      .catch(() => setAreaInfo(null));
  }, [tipoMedico]);

  const medicoActivo = useMemo(
    () => medicos.find((m) => m.id === medicoSelId) || medicos[0] || null,
    [medicos, medicoSelId]
  );

  const mapaTurnos = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!medicoActivo) return map;
    for (const t of medicoActivo.turnosDisponibles) {
      const horas = parseHorarios(t.horarios);
      if (horas.length > 0) map.set(t.dias, horas);
    }
    return map;
  }, [medicoActivo]);

  const mapaFeriados = useMemo(() => {
    const map = new Map<string, FeriadoItem>();
    if (!medicoActivo) return map;
    for (const f of medicoActivo.feriados || []) {
      map.set(f.fecha, f);
    }
    return map;
  }, [medicoActivo]);

  const cupoPorTurno = useMemo(() => {
    const n = Number(medicoActivo?.cuposPorTurno);
    if (!Number.isNaN(n) && n >= 1 && n <= 3) return Math.floor(n);
    return tipoMedico === "Kinesiología" ? 3 : 1;
  }, [medicoActivo?.cuposPorTurno, tipoMedico]);

  const conteoOcupados = useMemo(() => {
    const map = new Map<string, number>();
    if (!medicoActivo) return map;
    for (const o of medicoActivo.horariosOcupados || []) {
      const k = `${o.fecha}_${o.hora}`;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return map;
  }, [medicoActivo]);

  useEffect(() => {
    if (!medicoActivo) return;
    const diasOrdenados = Array.from(mapaTurnos.keys())
      .filter((iso) => iso >= hoy.iso && iso <= maxIso3Semanas && !mapaFeriados.has(iso))
      .sort();

    if (diasOrdenados.length > 0) {
      const primero = diasOrdenados[0];
      const dt = parseIsoDate(primero);
      setMesVista({ year: dt.getFullYear(), month: dt.getMonth() });
    } else {
      setMesVista({ year: hoy.year, month: hoy.month });
    }
    setDiaDesplegado(null);
  }, [medicoActivo?.id]);

  const celdasCalendario = useMemo(() => {
    const primerDia = new Date(mesVista.year, mesVista.month, 1);
    const offsetInicio = (primerDia.getDay() + 6) % 7;
    const inicioGrilla = new Date(mesVista.year, mesVista.month, 1 - offsetInicio);

    const celdas: Array<{ iso: string; num: number; esMesActual: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const cur = new Date(
        inicioGrilla.getFullYear(),
        inicioGrilla.getMonth(),
        inicioGrilla.getDate() + i
      );
      celdas.push({
        iso: toIsoDate(cur),
        num: cur.getDate(),
        esMesActual: cur.getMonth() === mesVista.month,
      });
    }
    return celdas;
  }, [mesVista]);

  const fechaSidebarDt = useMemo(
    () => parseIsoDate(diaDesplegado || hoy.iso),
    [diaDesplegado, hoy.iso]
  );

  function handleSubirOrdenMedica(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMsgErr("Subí una imagen válida (JPG, PNG o WEBP) de tu orden médica.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setOrdenMedica({ nombre: file.name, dataUrl: reader.result });
        setMsgErr(null);
      }
    };
    reader.readAsDataURL(file);
  }

  function cambiarMes(delta: number) {
    setMesVista((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  }

  function elegirDiaEnCalendario(iso: string) {
    setSeleccion(null);
    setMsgOk(null);
    setMsgErr(null);
    setRequiereLogin(false);
    if (esMovil) {
      setDiaDesplegado(iso);
      const dt = parseIsoDate(iso);
      setMesVista({ year: dt.getFullYear(), month: dt.getMonth() });
      setVistaMovil("dia");
      return;
    }
    if (diaDesplegado === iso) {
      setDiaDesplegado(null);
      return;
    }
    setDiaDesplegado(iso);
    const dt = parseIsoDate(iso);
    setMesVista({ year: dt.getFullYear(), month: dt.getMonth() });
    setTimeout(() => {
      horariosPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  }

  function elegirHorario(fecha: string, hora: string) {
    setSeleccion({ fecha, hora });
    setMsgOk(null);
    setMsgErr(null);
    setRequiereLogin(false);
    setTimeout(() => {
      pasoConfirmarRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 80);
  }

  function cambiarTipoDestinatario(paraFamiliar: boolean) {
    setEsParaFamiliar(paraFamiliar);
    setMsgErr(null);
    if (paraFamiliar) {
      setParentescoFamiliar("");
      setNombrePaciente("");
      setNroUsuarioPaciente("");
      setDniPaciente("");
      setTelefonoPaciente("");
    } else {
      setParentescoFamiliar("");
      setNombrePaciente(perfilUsuarioRef.current.nombre);
      setNroUsuarioPaciente(perfilUsuarioRef.current.nroUsuario);
      setDniPaciente(perfilUsuarioRef.current.dni);
      setTelefonoPaciente(perfilUsuarioRef.current.telefono);
    }
  }

  async function confirmarReserva() {
    if (!medicoActivo || !seleccion) return;
    if (esParaFamiliar && !parentescoFamiliar.trim()) {
      setMsgErr("Seleccioná el parentesco del familiar para solicitar el turno.");
      return;
    }
    if (!nombrePaciente.trim()) {
      setMsgErr(
        esParaFamiliar
          ? "Ingresá el nombre y apellido del familiar para solicitar el turno."
          : "Ingresá tu nombre y apellido para solicitar el turno."
      );
      return;
    }
    if (!nroUsuarioPaciente.trim()) {
      setMsgErr(
        esParaFamiliar
          ? "Ingresá el número de usuario / socio del familiar para solicitar el turno."
          : "Ingresá tu número de usuario para solicitar el turno."
      );
      return;
    }
    if (!dniPaciente.trim()) {
      setMsgErr(
        esParaFamiliar
          ? "Ingresá el DNI del familiar para solicitar el turno."
          : "Ingresá tu DNI para solicitar el turno."
      );
      return;
    }
    if (!ordenMedica?.dataUrl) {
      setMsgErr(
        esParaFamiliar
          ? "Es obligatorio adjuntar la foto de la orden médica del familiar para confirmar el turno."
          : "Es obligatorio adjuntar la foto de tu orden médica para confirmar el turno."
      );
      return;
    }
    setReservando(true);
    setMsgOk(null);
    setMsgErr(null);
    setRequiereLogin(false);

    try {
      const res = await fetch("/api/turnos-disponibles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idMedico: medicoActivo.id,
          fecha: seleccion.fecha,
          hora: seleccion.hora,
          nombrePaciente: nombrePaciente.trim(),
          nroUsuarioPaciente: nroUsuarioPaciente.trim(),
          dniPaciente: dniPaciente.trim(),
          telefonoPaciente: telefonoPaciente.trim(),
          ordenMedica: ordenMedica.dataUrl,
          esParaFamiliar,
          parentescoFamiliar: esParaFamiliar ? parentescoFamiliar.trim() : "",
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setRequiereLogin(true);
        setMsgErr(data.error || "Tenés que iniciar sesión para reservar este turno.");
        return;
      }
      if (!res.ok) {
        setMsgErr(data.error || "No se pudo reservar el horario.");
        await cargarMedicos(true);
        return;
      }

      if (data?.reserva?.id) {
        try {
          const key = "cez_turnos_medicos_estado_v1";
          const prev = JSON.parse(localStorage.getItem(key) || "{}");
          prev[data.reserva.id] = data.reserva.estado || "EN_REVISION";
          localStorage.setItem(key, JSON.stringify(prev));
        } catch {}
      }

      const resumenEnviado: SolicitudEnviadaInfo = {
        titulo: "¡Solicitud enviada correctamente!",
        subtitulo:
          "Tu turno médico quedó en revisión por Administración. Te avisaremos por notificación y correo apenas sea aprobado o rechazado.",
        estadoBadge: "ESTADO: EN REVISIÓN",
        esParaFamiliar,
        familiarTexto: esParaFamiliar
          ? `Solicitado para tu familiar: ${nombrePaciente.trim()} (${parentescoFamiliar.trim()})`
          : undefined,
        detalles: [
          { label: "Especialidad", valor: tituloServicio },
          { label: "Profesional", valor: medicoActivo.nombre },
          { label: "Fecha y horario", valor: `${formatearFechaAmigable(seleccion.fecha)} · ${seleccion.hora} hs` },
          {
            label: esParaFamiliar ? "Paciente (Familiar)" : "Paciente",
            valor: `${nombrePaciente.trim()} · DNI ${dniPaciente.trim()}`,
          },
        ],
        hrefPrincipal: "/mis-turnos",
        textoPrincipal: "Ir a Mis Turnos →",
        textoSecundario: "Entendido",
      };
      setSolicitudEnviadaModal(resumenEnviado);

      setMsgOk(
        esParaFamiliar
          ? `¡Solicitud enviada para tu familiar (${nombrePaciente.trim()} · ${parentescoFamiliar})! El turno con ${medicoActivo.nombre} para el ${formatearFechaAmigable(
              seleccion.fecha
            )} a las ${seleccion.hora} hs quedó en revisión. Podés ver el estado en "Mis Turnos".`
          : `¡Solicitud enviada! Tu turno con ${medicoActivo.nombre} para el ${formatearFechaAmigable(
              seleccion.fecha
            )} a las ${seleccion.hora} hs quedó en revisión. Podés ver el estado en "Mis Turnos".`
      );
      setSeleccion(null);
      setOrdenMedica(null);
      if (esParaFamiliar) {
        cambiarTipoDestinatario(false);
      }
      await cargarMedicos(true);
    } catch {
      setMsgErr("Error de conexión al confirmar el turno.");
    } finally {
      setReservando(false);
    }
  }

  const themeVars = {
    "--cal-accent": accent,
    "--cal-accent-deep": deep,
    "--cal-accent-soft": soft,
    "--cal-accent-soft-border": border,
    "--cal-accent-glow": glow,
  } as React.CSSProperties;

  const feriadoActual = diaDesplegado ? mapaFeriados.get(diaDesplegado) : undefined;
  const esDiaPasado = diaDesplegado ? diaDesplegado < hoy.iso : false;
  const horasDelDia =
    diaDesplegado && !esDiaPasado && !feriadoActual ? mapaTurnos.get(diaDesplegado) || [] : [];
  const cantLibresDia = diaDesplegado
    ? horasDelDia.filter((h) => {
        if (esHorarioDentroDe24h(diaDesplegado, h)) return false;
        const usados = conteoOcupados.get(`${diaDesplegado}_${h}`) || 0;
        return usados < cupoPorTurno;
      }).length
    : 0;

  const formularioCompleto =
    Boolean(ordenMedica) &&
    Boolean(nombrePaciente.trim()) &&
    Boolean(nroUsuarioPaciente.trim()) &&
    Boolean(dniPaciente.trim()) &&
    (!esParaFamiliar || Boolean(parentescoFamiliar.trim()));

  if (cargando) {
    return (
      <div
        style={{
          background: "#ffffff",
          borderRadius: 22,
          border: `1px solid ${border}`,
        }}
      >
        <LoaderEspera texto={`Cargando profesionales y calendario de ${tituloServicio}...`} compacto />
      </div>
    );
  }

  if (medicos.length === 0) {
    return (
      <div
        style={{
          background: "#ffffff",
          borderRadius: 22,
          border: `1px solid ${border}`,
          padding: "32px 26px",
        }}
      >
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 800, color: deep }}>
          Aún no hay horarios publicados para {tituloServicio}
        </h2>
        <p style={{ margin: 0, fontSize: 14.5, color: "#475569", lineHeight: 1.6 }}>
          Cuando un profesional configure su agenda en <strong>{tituloServicio}</strong>, sus
          días y horarios aparecerán automáticamente acá.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="cal-app-shell" style={themeVars}>
      {/* BARRA LATERAL BLANCA (COMO ANTES, CON "ELEGÍ EL PROFESIONAL") */}
      <aside className="cal-sidebar">
        <div className="cal-big-date-box">
          <p className="cal-big-day">{String(fechaSidebarDt.getDate()).padStart(2, "0")}</p>
          <p className="cal-big-month">
            {MESES[fechaSidebarDt.getMonth()]} {fechaSidebarDt.getFullYear()}
          </p>
        </div>

        <div>
          <div
            style={{
              fontSize: 11,
              fontWeight: 800,
              color: "#64748b",
              textTransform: "uppercase",
              letterSpacing: "0.7px",
              marginBottom: 8,
              paddingLeft: 8,
            }}
          >
            Elegí el profesional
          </div>
          <div className="cal-sidebar-nav">
            {medicos.map((med) => {
              const activo = medicoActivo?.id === med.id;
              return (
                <button
                  key={med.id}
                  type="button"
                  onClick={() => {
                    setMedicoSelId(med.id);
                    setDiaDesplegado(null);
                    setVistaMovil("mes");
                    setSeleccion(null);
                    setMsgOk(null);
                    setMsgErr(null);
                  }}
                  className={`cal-nav-item ${activo ? "active" : ""}`}
                >
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: "50%",
                      overflow: "hidden",
                      background: activo ? "rgba(255,255,255,0.22)" : soft,
                      border: activo
                        ? "1.5px solid rgba(255,255,255,0.5)"
                        : `1px solid ${border}`,
                      color: activo ? "#ffffff" : deep,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: 13.5,
                      flexShrink: 0,
                    }}
                  >
                    {med.foto ? (
                      <img
                        src={med.foto}
                        alt={med.nombre}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      med.nombre.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {med.nombre}
                    </div>
                    {med.horario && (
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          opacity: activo ? 0.9 : 0.72,
                          marginTop: 1,
                        }}
                      >
                        {med.horario}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {medicoActivo && (
            <button
              type="button"
              onClick={() => setPerfilMedicoModal(medicoActivo)}
              style={{
                marginTop: 10,
                width: "100%",
                padding: "9px 12px",
                borderRadius: 12,
                border: `1.5px solid ${border}`,
                background: soft,
                color: deep,
                fontSize: 12.5,
                fontWeight: 800,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                transition: "all 0.16s ease",
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Ver perfil del profesional</span>
            </button>
          )}
        </div>

        {/* LEYENDA */}
        <div
          style={{
            marginTop: "auto",
            paddingTop: 14,
            borderTop: "1px solid #eef2f6",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            fontSize: 12.5,
            color: "#64748b",
            fontWeight: 600,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: accent }} />
            Disponible
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#dc2626" }} />
            Ocupado
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: "#f5c36c" }} />
            Feriado
          </span>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL DERECHA */}
      <div className="cal-main">
        {/* TOPBAR: EN COMPU SIMPLE, EN CELULAR CON MES / DÍA COMO ANTES */}
        <div className="cal-topbar">
          {esMovil ? (
            <div className="cal-segment">
              <button
                type="button"
                onClick={() => setVistaMovil("mes")}
                className={`cal-segment-btn ${vistaMovil === "mes" ? "active" : ""}`}
              >
                Mes
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!diaDesplegado) setDiaDesplegado(hoy.iso);
                  setVistaMovil("dia");
                }}
                className={`cal-segment-btn ${vistaMovil === "dia" ? "active" : ""}`}
              >
                Día
              </button>
            </div>
          ) : (
            <div style={{ fontSize: 15, fontWeight: 800, color: "#1e293b" }}>
              Tocá un día disponible para ver sus horarios
            </div>
          )}

          <div className="cal-month-controls">
            {esMovil && vistaMovil === "dia" ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const actual = diaDesplegado || hoy.iso;
                    const prev = addDays(actual, -1);
                    elegirDiaEnCalendario(prev < hoy.iso ? hoy.iso : prev);
                  }}
                  disabled={(diaDesplegado || hoy.iso) <= hoy.iso}
                  className="cal-pill-control"
                >
                  ‹ Día ant.
                </button>
                <span className="cal-pill-control" style={{ cursor: "default" }}>
                  {formatearFechaAmigable(diaDesplegado || hoy.iso)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const actual = diaDesplegado || hoy.iso;
                    const next = addDays(actual, 1);
                    elegirDiaEnCalendario(next > maxIso3Semanas ? maxIso3Semanas : next);
                  }}
                  disabled={(diaDesplegado || hoy.iso) >= maxIso3Semanas}
                  className="cal-pill-control"
                >
                  Día sig. ›
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => cambiarMes(-1)}
                  className="cal-pill-control"
                  aria-label="Mes anterior"
                >
                  ‹
                </button>
                <span className="cal-pill-control" style={{ cursor: "default" }}>
                  {MESES[mesVista.month]} {mesVista.year}
                </span>
                <button
                  type="button"
                  onClick={() => cambiarMes(1)}
                  className="cal-pill-control"
                  aria-label="Mes siguiente"
                >
                  ›
                </button>
              </>
            )}

            {esMovil && (
              <button
                type="button"
                onClick={() => medicoActivo && setPerfilMedicoModal(medicoActivo)}
                className="cal-avatar-circle"
                title={`Ver perfil de ${medicoActivo?.nombre || tituloServicio}`}
                style={{ overflow: "hidden", border: "none", padding: 0, cursor: "pointer" }}
              >
                {medicoActivo?.foto ? (
                  <img
                    src={medicoActivo.foto}
                    alt={medicoActivo.nombre}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  (medicoActivo?.nombre || tituloServicio).charAt(0).toUpperCase()
                )}
              </button>
            )}
          </div>
        </div>

        {/* EN CELULAR: MENSAJE CLARO PARA ELEGIR DÍA; EN COMPU: PRESENTACIÓN DEL PROFESIONAL */}
        {esMovil ? (
          vistaMovil === "mes" && (
            <div
              style={{
                background: "#ffffff",
                padding: "12px 16px",
                borderBottom: "1px solid #eef2f6",
                textAlign: "center",
                fontSize: 14,
                fontWeight: 700,
                color: deep,
              }}
            >
              Por favor, elegí un día para ver los horarios
            </div>
          )
        ) : (
          medicoActivo &&
          (medicoActivo.foto || medicoActivo.descripcion || medicoActivo.horario) && (
            <div
              style={{
                background: "#ffffff",
                padding: "14px 24px",
                borderBottom: "1px solid #eef2f6",
                display: "flex",
                alignItems: "center",
                gap: 14,
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  width: 54,
                  height: 54,
                  borderRadius: "50%",
                  overflow: "hidden",
                  background: soft,
                  border: `2px solid ${border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize: 20,
                  color: deep,
                  flexShrink: 0,
                }}
              >
                {medicoActivo.foto ? (
                  <img
                    src={medicoActivo.foto}
                    alt={medicoActivo.nombre}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  medicoActivo.nombre.charAt(0).toUpperCase()
                )}
              </div>

              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 15.5, color: "#1e293b" }}>{medicoActivo.nombre}</strong>
                  {medicoActivo.horario && (
                    <span
                      style={{
                        padding: "2px 9px",
                        borderRadius: 999,
                        background: soft,
                        color: deep,
                        fontSize: 11.5,
                        fontWeight: 800,
                      }}
                    >
                      {medicoActivo.horario}
                    </span>
                  )}
                </div>
                {medicoActivo.descripcion && (
                  <p
                    style={{
                      margin: "4px 0 0",
                      fontSize: 13.5,
                      color: "#475569",
                      lineHeight: 1.48,
                    }}
                  >
                    {medicoActivo.descripcion}
                  </p>
                )}
              </div>
            </div>
          )
        )}

        {/* CALENDARIO + DESPLEGABLE (COMPU) O VISTA DE DÍA ÚNICO (CELULAR) */}
        <div className="cal-canvas">
          {esMovil && vistaMovil === "dia" ? (
            <div
              key={`movil-dia-${diaDesplegado || hoy.iso}`}
              className="cal-week-grid cal-view-fade"
              style={{ gridTemplateColumns: "1fr" }}
            >
              {(() => {
                const isoDia = diaDesplegado || hoy.iso;
                const esPasado = isoDia < hoy.iso;
                const feriado = mapaFeriados.get(isoDia);
                const horas = !esPasado && !feriado ? mapaTurnos.get(isoDia) || [] : [];
                return (
                  <div
                    className={`cal-week-col is-selected ${feriado ? "is-holiday" : ""}`}
                  >
                    <div
                      style={{
                        textAlign: "center",
                        paddingBottom: 8,
                        borderBottom: "1px solid #eef2f6",
                      }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 800, color: "#1e293b" }}>
                        {formatearFechaAmigable(isoDia)}
                      </div>
                    </div>

                    {feriado ? (
                      <div
                        style={{
                          margin: "auto 0",
                          padding: "12px 8px",
                          borderRadius: 10,
                          background: "#FEF3C7",
                          color: "#92400E",
                          textAlign: "center",
                          fontSize: 13,
                          fontWeight: 800,
                        }}
                      >
                        Feriado
                        <div style={{ fontSize: 11.5, fontWeight: 600, marginTop: 2 }}>
                          {feriado.motivo}
                        </div>
                      </div>
                    ) : esPasado || horas.length === 0 ? (
                      <div
                        style={{
                          margin: "auto 0",
                          textAlign: "center",
                          fontSize: 13,
                          color: "#94a3b8",
                          fontWeight: 600,
                          padding: "16px 0",
                        }}
                      >
                        Sin atención
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                        {horas.map((h, idx) => {
                          const usados = conteoOcupados.get(`${isoDia}_${h}`) || 0;
                          const lleno = usados >= cupoPorTurno;
                          const menosDe24h = esHorarioDentroDe24h(isoDia, h);
                          const bloqueado = lleno || menosDe24h;
                          const libresSlot = Math.max(0, cupoPorTurno - usados);
                          const activo =
                            seleccion?.fecha === isoDia && seleccion?.hora === h;
                          return (
                            <button
                              key={h}
                              type="button"
                              disabled={bloqueado}
                              title={
                                menosDe24h
                                  ? "Requiere reservar con al menos 24 hs de anticipación"
                                  : lleno
                                    ? "Horario completo"
                                    : undefined
                              }
                              onClick={() => elegirHorario(isoDia, h)}
                              className="cal-slot-btn"
                              style={{
                                width: "100%",
                                padding: "9px 8px",
                                borderRadius: 10,
                                border: lleno
                                  ? "1px solid #fca5a5"
                                  : menosDe24h
                                    ? "1px solid #e2e8f0"
                                    : activo
                                      ? `2px solid ${deep}`
                                      : `1px solid ${border}`,
                                background: lleno
                                  ? "#fee2e2"
                                  : menosDe24h
                                    ? "#f1f5f9"
                                    : activo
                                      ? accent
                                      : soft,
                                color: lleno
                                  ? "#dc2626"
                                  : menosDe24h
                                    ? "#94a3b8"
                                    : activo
                                      ? "#ffffff"
                                      : deep,
                                fontSize: 13.5,
                                fontWeight: 800,
                                cursor: bloqueado ? "not-allowed" : "pointer",
                                textDecoration: lleno ? "line-through" : "none",
                                animationDelay: `${Math.min(idx, 12) * 22}ms`,
                              }}
                            >
                              {h} hs
                              {menosDe24h && !lleno ? " · <24h" : ""}
                              {!bloqueado && cupoPorTurno > 1 ? ` · ${libresSlot}/${cupoPorTurno}` : ""}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : (
            <div key={`mes-${mesVista.year}-${mesVista.month}`} className="cal-view-fade">
              <div className="cal-weekdays-row">
                {DIAS_SEMANA_CORTOS.map((d) => (
                  <div key={d} className="cal-weekday-pill">
                    {d}
                  </div>
                ))}
              </div>

              <div className="cal-days-grid">
                {celdasCalendario.map((c) => {
                  const esPasado = c.iso < hoy.iso;
                  const fueraDeRango = c.iso > maxIso3Semanas;
                  const feriado = mapaFeriados.get(c.iso);
                  const horasDelCelda = mapaTurnos.get(c.iso) || [];
                  const tieneAlgunTurnoCon24h = horasDelCelda.some(
                    (h) => !esHorarioDentroDe24h(c.iso, h)
                  );
                  const tieneTurnos = !esPasado && !feriado && tieneAlgunTurnoCon24h;
                  const esSel = c.iso === diaDesplegado;
                  const deshabilitado =
                    !c.esMesActual || esPasado || fueraDeRango || (!tieneTurnos && !feriado);

                  const classes = [
                    "cal-day-tile",
                    !c.esMesActual ? "is-other-month" : "",
                    deshabilitado && c.esMesActual ? "is-disabled" : "",
                    c.esMesActual && feriado && !esPasado ? "is-holiday" : "",
                    c.esMesActual && tieneTurnos ? "has-slots" : "",
                    c.esMesActual && esSel ? "is-selected" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <button
                      key={c.iso}
                      type="button"
                      disabled={deshabilitado}
                      title={
                        esPasado
                          ? "Fecha pasada"
                          : !tieneAlgunTurnoCon24h && horasDelCelda.length > 0
                            ? "Requiere reservar con al menos 24 hs de anticipación"
                            : undefined
                      }
                      onClick={() => elegirDiaEnCalendario(c.iso)}
                      className={classes}
                      style={
                        c.esMesActual && esPasado
                          ? { background: "#f1f5f9", borderColor: "#e2e8f0", color: "#94a3b8", opacity: 0.72 }
                          : c.esMesActual && tieneTurnos && !esSel
                            ? { background: soft, borderColor: accent, color: "#0f172a" }
                            : undefined
                      }
                    >
                      <span>{String(c.num).padStart(2, "0")}</span>
                      {c.esMesActual && feriado && !esPasado ? (
                        <span style={{ fontSize: 9, fontWeight: 900 }}>FER</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* PANEL DESPLEGABLE DE HORARIOS DEL DÍA ELEGIDO (SOLO EN COMPU) */}
              {!esMovil && diaDesplegado && (
                <div
                  key={`dropdown-${diaDesplegado}`}
                  ref={horariosPanelRef}
                  className="cal-dropdown-panel"
                  style={{
                    marginTop: 16,
                    padding: "16px 18px",
                    borderRadius: 16,
                    background: "#ffffff",
                    border: `1.5px solid ${accent}`,
                    boxShadow: "0 6px 18px rgba(15, 23, 42, 0.06)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: 15.5, color: "#0f172a" }}>
                        Horarios del {formatearFechaAmigable(diaDesplegado)}
                      </strong>
                      {!feriadoActual && horasDelDia.length > 0 && (
                        <span
                          style={{
                            padding: "2px 9px",
                            borderRadius: 999,
                            background: soft,
                            border: `1px solid ${border}`,
                            fontSize: 12,
                            fontWeight: 800,
                            color: deep,
                          }}
                        >
                          {cantLibresDia === 1
                            ? "1 libre"
                            : `${cantLibresDia} libres`}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDiaDesplegado(null);
                        setSeleccion(null);
                      }}
                      style={{
                        padding: "5px 11px",
                        borderRadius: 999,
                        border: `1px solid ${border}`,
                        background: "#f8fafc",
                        color: "#475569",
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      Ocultar ▲
                    </button>
                  </div>

                  {feriadoActual ? (
                    <div
                      style={{
                        padding: "14px 16px",
                        borderRadius: 12,
                        background: "#FEF3C7",
                        border: "1px solid #F5C36C",
                        color: "#92400E",
                        textAlign: "center",
                        fontSize: 14,
                        fontWeight: 700,
                      }}
                    >
                      Este día es feriado ({feriadoActual.motivo}) y no hay atención.
                    </div>
                  ) : horasDelDia.length === 0 ? (
                    <div
                      style={{
                        padding: "14px 16px",
                        borderRadius: 12,
                        background: "#f8fafc",
                        border: "1px dashed #cbd5e1",
                        color: "#475569",
                        textAlign: "center",
                        fontSize: 14,
                        fontWeight: 600,
                      }}
                    >
                      No hay horarios disponibles para este día.
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {horasDelDia.map((h, idx) => {
                        const usados = conteoOcupados.get(`${diaDesplegado}_${h}`) || 0;
                        const lleno = usados >= cupoPorTurno;
                        const menosDe24h = esHorarioDentroDe24h(diaDesplegado, h);
                        const bloqueado = lleno || menosDe24h;
                        const libresSlot = Math.max(0, cupoPorTurno - usados);
                        const activo =
                          seleccion?.fecha === diaDesplegado && seleccion?.hora === h;

                        return (
                          <button
                            key={h}
                            type="button"
                            disabled={bloqueado}
                            title={
                              menosDe24h
                                ? "Requiere reservar con al menos 24 hs de anticipación"
                                : lleno
                                  ? "Horario completo"
                                  : undefined
                            }
                            onClick={() => elegirHorario(diaDesplegado, h)}
                            className="cal-slot-btn"
                            style={{
                              padding: "8px 14px",
                              borderRadius: 10,
                              border: lleno
                                ? "1px solid #fca5a5"
                                : menosDe24h
                                  ? "1px solid #e2e8f0"
                                  : activo
                                    ? `2px solid ${deep}`
                                    : `1px solid ${border}`,
                              background: lleno
                                ? "#fee2e2"
                                : menosDe24h
                                  ? "#f1f5f9"
                                  : activo
                                    ? deep
                                    : soft,
                              color: lleno
                                ? "#dc2626"
                                : menosDe24h
                                  ? "#94a3b8"
                                  : activo
                                    ? "#ffffff"
                                    : deep,
                              fontSize: 13.5,
                              fontWeight: 800,
                              cursor: bloqueado ? "not-allowed" : "pointer",
                              textDecoration: lleno ? "line-through" : "none",
                              whiteSpace: "nowrap",
                              animationDelay: `${Math.min(idx, 14) * 20}ms`,
                            }}
                          >
                            {activo ? `✓ ${h} hs` : `${h} hs`}
                            {menosDe24h && !lleno ? " (<24h)" : ""}
                            {!bloqueado && cupoPorTurno > 1 ? ` · ${libresSlot}/${cupoPorTurno} libres` : ""}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {msgErr && (
            <div
              style={{
                marginTop: 14,
                padding: "12px 14px",
                borderRadius: 12,
                background: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#991b1b",
                fontSize: 13.5,
                fontWeight: 600,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <span>{msgErr}</span>
              {requiereLogin && (
                <Link
                  href="/login"
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    background: deep,
                    color: "#ffffff",
                    textDecoration: "none",
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  Iniciar sesión
                </Link>
              )}
            </div>
          )}

          {msgOk && (
            <div
              style={{
                marginTop: 14,
                padding: "12px 14px",
                borderRadius: 12,
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#166534",
                fontSize: 13.5,
                fontWeight: 700,
              }}
            >
              {msgOk}
            </div>
          )}

          {seleccion && medicoActivo && (
            autenticado === false ? (
              <div
                ref={pasoConfirmarRef}
                className="cal-confirm-panel"
                style={{
                  marginTop: 14,
                  padding: "18px 20px",
                  borderRadius: 16,
                  background: "#ffffff",
                  border: `1.5px solid ${accent}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 14,
                  flexWrap: "wrap",
                  boxShadow: "0 8px 20px rgba(35, 62, 82, 0.08)",
                }}
              >
                <div style={{ fontSize: 14.5, color: "#1e293b", fontWeight: 700 }}>
                  Tenés que iniciar sesión para solicitar un turno.
                </div>
                <Link
                  href="/login"
                  style={{
                    padding: "10px 18px",
                    borderRadius: 10,
                    background: deep,
                    color: "#ffffff",
                    textDecoration: "none",
                    fontSize: 13.5,
                    fontWeight: 800,
                  }}
                >
                  Iniciar sesión
                </Link>
              </div>
            ) : (
            <div
              key={`confirm-${seleccion.fecha}-${seleccion.hora}`}
              ref={pasoConfirmarRef}
              className="cal-confirm-panel"
              style={{
                marginTop: 14,
                padding: "16px 18px",
                borderRadius: 16,
                background: "#ffffff",
                border: `1.5px solid ${accent}`,
                display: "flex",
                flexDirection: "column",
                gap: 14,
                boxShadow: "0 8px 20px rgba(35, 62, 82, 0.08)",
              }}
            >
              <div style={{ fontSize: 14.5, color: "#233E52" }}>
                Turno seleccionado:{" "}
                <strong>{formatearFechaAmigable(seleccion.fecha)}</strong> a las{" "}
                <strong>{seleccion.hora} hs</strong> con{" "}
                <strong>{medicoActivo.nombre}</strong>
              </div>

              {/* SELECTOR: PARA MÍ O PARA UN FAMILIAR */}
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: esParaFamiliar ? "#f5f3ff" : "#f8fafc",
                  border: esParaFamiliar ? "1.5px solid #a78bfa" : `1px solid ${border}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 800, color: esParaFamiliar ? "#5b21b6" : deep }}>
                  ¿Para quién es este turno?
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => cambiarTipoDestinatario(false)}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: !esParaFamiliar ? `2px solid ${deep}` : "1px solid #cbd5e1",
                      background: !esParaFamiliar ? soft : "#ffffff",
                      color: !esParaFamiliar ? deep : "#475569",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    👤 Para mí
                  </button>
                  <button
                    type="button"
                    onClick={() => cambiarTipoDestinatario(true)}
                    style={{
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: esParaFamiliar ? "2px solid #7c3aed" : "1px solid #cbd5e1",
                      background: esParaFamiliar ? "#ede9fe" : "#ffffff",
                      color: esParaFamiliar ? "#5b21b6" : "#475569",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    👨‍👩‍👧 Para un familiar
                  </button>
                </div>

                {esParaFamiliar && (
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
                    Completá abajo los <strong>datos del familiar</strong> que asistirá al turno. Al administrador se le informará que la solicitud fue hecha desde tu cuenta para otra persona.
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 10,
                }}
              >
                {esParaFamiliar && (
                  <div>
                    <label
                      htmlFor="select-parentesco-familiar"
                      style={{
                        display: "block",
                        fontSize: 12.5,
                        fontWeight: 800,
                        color: "#5b21b6",
                        marginBottom: 4,
                      }}
                    >
                      Parentesco / Vínculo *
                    </label>
                    <select
                      id="select-parentesco-familiar"
                      required
                      value={parentescoFamiliar}
                      onChange={(e) => setParentescoFamiliar(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "9px 11px",
                        borderRadius: 10,
                        border: "1.5px solid #c4b5fd",
                        background: "#ffffff",
                        color: "#1e293b",
                        fontSize: 13.5,
                        outline: "none",
                      }}
                    >
                      <option value="">Seleccioná el vínculo...</option>
                      {PARENTESCOS_FAMILIAR.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="input-nombre-paciente"
                    style={{
                      display: "block",
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: esParaFamiliar ? "#5b21b6" : deep,
                      marginBottom: 4,
                    }}
                  >
                    {esParaFamiliar ? "Nombre y apellido del familiar *" : "Nombre y apellido *"}
                  </label>
                  <input
                    id="input-nombre-paciente"
                    type="text"
                    required
                    value={nombrePaciente}
                    onChange={(e) => setNombrePaciente(e.target.value)}
                    placeholder={esParaFamiliar ? "Ej. María Gómez" : "Ej. Juan Pérez"}
                    style={{
                      width: "100%",
                      padding: "9px 11px",
                      borderRadius: 10,
                      border: `1px solid ${esParaFamiliar ? "#c4b5fd" : border}`,
                      background: "#ffffff",
                      color: "#1e293b",
                      fontSize: 13.5,
                      outline: "none",
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="input-nro-usuario-paciente"
                    style={{
                      display: "block",
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: esParaFamiliar ? "#5b21b6" : deep,
                      marginBottom: 4,
                    }}
                  >
                    {esParaFamiliar ? "N° de usuario / socio del familiar *" : "N° de usuario *"}
                  </label>
                  <input
                    id="input-nro-usuario-paciente"
                    type="text"
                    required
                    value={nroUsuarioPaciente}
                    onChange={(e) => setNroUsuarioPaciente(e.target.value)}
                    placeholder="Ej. 12345"
                    style={{
                      width: "100%",
                      padding: "9px 11px",
                      borderRadius: 10,
                      border: `1px solid ${esParaFamiliar ? "#c4b5fd" : border}`,
                      background: "#ffffff",
                      color: "#1e293b",
                      fontSize: 13.5,
                      outline: "none",
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="input-dni-paciente"
                    style={{
                      display: "block",
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: esParaFamiliar ? "#5b21b6" : deep,
                      marginBottom: 4,
                    }}
                  >
                    {esParaFamiliar ? "DNI del familiar *" : "DNI *"}
                  </label>
                  <input
                    id="input-dni-paciente"
                    type="text"
                    required
                    value={dniPaciente}
                    onChange={(e) => setDniPaciente(e.target.value)}
                    placeholder="Ej. 38123456"
                    style={{
                      width: "100%",
                      padding: "9px 11px",
                      borderRadius: 10,
                      border: `1px solid ${esParaFamiliar ? "#c4b5fd" : border}`,
                      background: "#ffffff",
                      color: "#1e293b",
                      fontSize: 13.5,
                      outline: "none",
                    }}
                  />
                </div>

                {esParaFamiliar && (
                  <div>
                    <label
                      htmlFor="input-telefono-paciente"
                      style={{
                        display: "block",
                        fontSize: 12.5,
                        fontWeight: 800,
                        color: "#5b21b6",
                        marginBottom: 4,
                      }}
                    >
                      Teléfono del familiar (opcional)
                    </label>
                    <input
                      id="input-telefono-paciente"
                      type="tel"
                      value={telefonoPaciente}
                      onChange={(e) => setTelefonoPaciente(e.target.value)}
                      placeholder="Ej. 3487 123456"
                      style={{
                        width: "100%",
                        padding: "9px 11px",
                        borderRadius: 10,
                        border: "1px solid #c4b5fd",
                        background: "#ffffff",
                        color: "#1e293b",
                        fontSize: 13.5,
                        outline: "none",
                      }}
                    />
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: soft,
                  border: `1px dashed ${accent}`,
                }}
              >
                <label
                  htmlFor="input-orden-medica-turno"
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 800,
                    color: deep,
                    marginBottom: 6,
                  }}
                >
                  {esParaFamiliar
                    ? "Orden médica del familiar (obligatoria) *"
                    : "Orden médica (obligatoria) *"}
                </label>
                <input
                  id="input-orden-medica-turno"
                  type="file"
                  accept="image/*"
                  onChange={handleSubirOrdenMedica}
                  style={{ fontSize: 13, color: "#334155", width: "100%" }}
                />

                {ordenMedica && (
                  <div
                    style={{
                      marginTop: 10,
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <img
                      src={ordenMedica.dataUrl}
                      alt="Vista previa de orden médica"
                      style={{
                        width: 68,
                        height: 68,
                        objectFit: "cover",
                        borderRadius: 10,
                        border: `1px solid ${accent}`,
                      }}
                    />
                    <div style={{ fontSize: 12.5, color: "#233E52", fontWeight: 700 }}>
                      {ordenMedica.nombre}
                    </div>
                    <button
                      type="button"
                      onClick={() => setOrdenMedica(null)}
                      style={{
                        padding: "5px 10px",
                        borderRadius: 8,
                        border: "1px solid #fecaca",
                        background: "#fef2f2",
                        color: "#b91c1c",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Quitar
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  disabled={reservando || !formularioCompleto}
                  onClick={confirmarReserva}
                  style={{
                    padding: "10px 20px",
                    borderRadius: 10,
                    border: "none",
                    background: !formularioCompleto ? "#cbd5e1" : deep,
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: 13.5,
                    cursor: reservando || !formularioCompleto ? "not-allowed" : "pointer",
                  }}
                >
                  {reservando ? "Enviando solicitud..." : "Enviar solicitud a revisión"}
                </button>
              </div>
            </div>
            )
          )}
        </div>
      </div>

      {/* MODAL VER PERFIL DEL PROFESIONAL */}
      {perfilMedicoModal && (
        <div
          onClick={() => setPerfilMedicoModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2100,
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cal-dropdown-panel"
            style={{
              background: "#ffffff",
              borderRadius: 22,
              padding: "26px 24px 22px",
              maxWidth: 460,
              width: "100%",
              boxShadow: "0 24px 54px rgba(15, 23, 42, 0.28)",
              border: `1.5px solid ${border}`,
              position: "relative",
              textAlign: "center",
            }}
          >
            <button
              type="button"
              onClick={() => setPerfilMedicoModal(null)}
              aria-label="Cerrar perfil"
              style={{
                position: "absolute",
                top: 14,
                right: 14,
                width: 34,
                height: 34,
                borderRadius: "50%",
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
                color: "#334155",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              ✕
            </button>

            <div
              style={{
                width: 108,
                height: 108,
                borderRadius: "50%",
                margin: "0 auto 14px",
                overflow: "hidden",
                background: soft,
                border: `3px solid ${accent}`,
                boxShadow: `0 12px 24px -8px ${glow}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 38,
                fontWeight: 900,
                color: deep,
              }}
            >
              {perfilMedicoModal.foto ? (
                <img
                  src={perfilMedicoModal.foto}
                  alt={perfilMedicoModal.nombre}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                perfilMedicoModal.nombre.charAt(0).toUpperCase()
              )}
            </div>

            <span
              style={{
                display: "inline-block",
                padding: "4px 12px",
                borderRadius: 999,
                background: soft,
                border: `1px solid ${border}`,
                color: deep,
                fontSize: 12,
                fontWeight: 800,
                marginBottom: 8,
              }}
            >
              {tituloServicio}
            </span>

            <h3 style={{ margin: "0 0 8px", fontSize: 21, fontWeight: 900, color: "#0f172a" }}>
              {perfilMedicoModal.nombre}
            </h3>

            {perfilMedicoModal.horario && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  borderRadius: 10,
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: "#334155",
                  marginBottom: 14,
                }}
              >
                <span>Horarios:</span>
                <span style={{ color: deep }}>{perfilMedicoModal.horario}</span>
              </div>
            )}

            <div
              style={{
                textAlign: "left",
                padding: "14px 16px",
                borderRadius: 14,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontSize: 14,
                color: "#334155",
                lineHeight: 1.6,
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  color: "#64748b",
                  textTransform: "uppercase",
                  letterSpacing: "0.6px",
                  marginBottom: 5,
                }}
              >
                Presentación profesional
              </div>
              {perfilMedicoModal.descripcion ? (
                <p style={{ margin: 0, whiteSpace: "pre-line" }}>{perfilMedicoModal.descripcion}</p>
              ) : (
                <p style={{ margin: 0, color: "#64748b", fontStyle: "italic" }}>
                  Este profesional aún no cargó una descripción adicional.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPerfilMedicoModal(null)}
              style={{
                width: "100%",
                padding: "11px 18px",
                borderRadius: 12,
                border: "none",
                background: deep,
                color: "#ffffff",
                fontSize: 14,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
      </div>

      {/* UBICACIÓN Y CARRUSEL COMPACTO DE FOTOS DEL LUGAR (CARGADO POR ADMIN) */}
      {areaInfo && (areaInfo.direccion || areaInfo.mapsUrl || areaInfo.fotos.length > 0) && (
        <section
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: `1.5px solid ${border}`,
            padding: "18px 20px",
            boxShadow: "0 8px 22px rgba(15, 45, 58, 0.05)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 11,
                  background: soft,
                  border: `1px solid ${border}`,
                  color: deep,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </span>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Sede de atención · {tituloServicio}
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>
                  {areaInfo.direccion || "Consultorios de Servicios Sociales"}
                </div>
              </div>
            </div>

            {areaInfo.mapsUrl && (
              <a
                href={areaInfo.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: "7px 13px",
                  borderRadius: 999,
                  background: soft,
                  border: `1px solid ${border}`,
                  color: deep,
                  fontSize: 12.5,
                  fontWeight: 800,
                  textDecoration: "none",
                }}
              >
                Ver en Maps ↗
              </a>
            )}
          </div>

          {areaInfo.fotos.length > 0 && (
            <ExpandableGallery
              images={areaInfo.fotos.map((src, i) => ({
                src,
                alt: `${tituloServicio} — Foto ${i + 1}`,
              }))}
              compacto
            />
          )}
        </section>
      )}
      <ModalEstadoSolicitud
        cargando={reservando}
        textoCarga="Enviando solicitud de turno médico..."
        subtextoCarga="Estamos registrando tu turno y la orden médica adjunta. Por favor esperá un momento."
        exito={solicitudEnviadaModal}
        onCerrarExito={() => setSolicitudEnviadaModal(null)}
        accent={accent}
        deep={deep}
      />
    </div>
  );
}
