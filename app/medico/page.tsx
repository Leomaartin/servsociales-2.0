"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import LoaderEspera from "../../components/loader-espera";

const TIPOS_MEDICO = [
  "Enfermeria",
  "Oftalmologia",
  "Nutricion",
  "Kinesiología",
  "Psicologia",
  "Fonoaudiología",
  "Odontología",
] as const;

type TipoMedico = (typeof TIPOS_MEDICO)[number];

const PALETA_POR_TIPO: Record<
  TipoMedico,
  { accent: string; deep: string; soft: string; border: string; glow: string }
> = {
  Enfermeria: {
    accent: "#6FA395",
    deep: "#4B7A6E",
    soft: "#EAF3F0",
    border: "#B7D6CD",
    glow: "rgba(111, 163, 149, 0.42)",
  },
  Oftalmologia: {
    accent: "#6F9AB8",
    deep: "#4C738F",
    soft: "#ECF2F7",
    border: "#B8D2E4",
    glow: "rgba(111, 154, 184, 0.42)",
  },
  Nutricion: {
    accent: "#8FA86C",
    deep: "#657B48",
    soft: "#F1F5EA",
    border: "#C7D8AF",
    glow: "rgba(143, 168, 108, 0.42)",
  },
  "Kinesiología": {
    accent: "#6BA3A1",
    deep: "#487B79",
    soft: "#EAF4F4",
    border: "#B4D6D5",
    glow: "rgba(107, 163, 161, 0.42)",
  },
  Psicologia: {
    accent: "#9B83AE",
    deep: "#725C85",
    soft: "#F3EFF7",
    border: "#CDBDDD",
    glow: "rgba(155, 131, 174, 0.42)",
  },
  "Fonoaudiología": {
    accent: "#C7986E",
    deep: "#9C714A",
    soft: "#F8F2EB",
    border: "#E2C7AC",
    glow: "rgba(199, 152, 110, 0.42)",
  },
  "Odontología": {
    accent: "#74A4C0",
    deep: "#4E7C98",
    soft: "#EDF4F8",
    border: "#BBD6E7",
    glow: "rgba(116, 164, 192, 0.42)",
  },
};

const SLUG_POR_TIPO: Record<TipoMedico, string> = {
  Enfermeria: "enfermeria",
  Oftalmologia: "oftalmologia",
  Nutricion: "nutricion",
  "Kinesiología": "kinesiologia",
  Psicologia: "psicologia",
  "Fonoaudiología": "fonoaudiologia",
  "Odontología": "guardia-odontologica",
};

interface MedicoItem {
  id: number;
  usuarioId?: number | null;
  tipoMedico: TipoMedico;
  nombre: string;
  horario: string;
  foto?: string;
  descripcion?: string;
  cuposPorTurno?: number;
}

interface TurnoDisponibleItem {
  id: number;
  tipo: TipoMedico;
  idMedico: number;
  dias: string;
  horarios: string;
}

interface AgendaFijaItem {
  idMedico: number;
  diasSemana: number[];
  horaInicio: string;
  horaFin: string;
  duracionMin: number;
  activo: boolean;
}

interface FeriadoItem {
  id: number;
  idMedico: number;
  fecha: string;
  motivo: string;
}

interface ReservaItem {
  id: number;
  tipo?: string;
  fecha: string;
  hora: string;
  nombrePaciente: string;
  nroUsuarioPaciente?: string;
  dniPaciente?: string;
  telefonoPaciente?: string;
  ordenMedica?: string;
  estado?: string;
  esParaFamiliar?: boolean;
  parentescoFamiliar?: string;
  solicitanteNombre?: string;
  solicitanteDni?: string;
  solicitanteNroUsuario?: string;
  createdAt?: string;
}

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

const DIAS_SEMANA_CAL = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DIAS_SEMANA_OPCIONES = [
  { num: 1, label: "Lun" },
  { num: 2, label: "Mar" },
  { num: 3, label: "Mié" },
  { num: 4, label: "Jue" },
  { num: 5, label: "Vie" },
  { num: 6, label: "Sáb" },
  { num: 0, label: "Dom" },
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

function parseHorarios(raw: string): string[] {
  return String(raw || "")
    .split(/[,;\n]+/)
    .map((h) => h.trim())
    .filter((h) => /^\d{1,2}:\d{2}$/.test(h))
    .sort();
}

function formatearFechaCorta(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  return `${dias[dt.getDay()]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

export default function PanelMedicoPage() {
  const hoy = useMemo(() => {
    const d = new Date();
    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      iso: toIsoDate(d),
    };
  }, []);

  const [cargando, setCargando] = useState(true);
  const [sinAcceso, setSinAcceso] = useState<string | null>(null);
  const [tabActiva, setTabActiva] = useState<"calendario" | "fijo" | "perfil">("calendario");

  const [medico, setMedico] = useState<MedicoItem | null>(null);
  const [turnos, setTurnos] = useState<TurnoDisponibleItem[]>([]);
  const [feriados, setFeriados] = useState<FeriadoItem[]>([]);
  const [reservas, setReservas] = useState<ReservaItem[]>([]);

  // Perfil profesional
  const [nombre, setNombre] = useState("");
  const [tipoMedico, setTipoMedico] = useState<TipoMedico>("Oftalmologia");
  const [horarioGeneral, setHorarioGeneral] = useState("");
  const [fotoPerfil, setFotoPerfil] = useState("");
  const [descripcionPerfil, setDescripcionPerfil] = useState("");
  const [cuposPorTurno, setCuposPorTurno] = useState<number>(1);
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);

  // Horario fijo 3 semanas
  const [fijoDias, setFijoDias] = useState<number[]>([1, 2, 3, 4, 5]);
  const [fijoDesde, setFijoDesde] = useState("09:00");
  const [fijoHasta, setFijoHasta] = useState("15:00");
  const [fijoDuracion, setFijoDuracion] = useState(30);
  const [fijoActivo, setFijoActivo] = useState(false);
  const [guardandoFijo, setGuardandoFijo] = useState(false);

  // Calendario y día seleccionado
  const [mesVista, setMesVista] = useState<{ year: number; month: number }>({
    year: hoy.year,
    month: hoy.month,
  });
  const [diaSeleccionado, setDiaSeleccionado] = useState<string>(hoy.iso);
  const [horariosDia, setHorariosDia] = useState<string[]>([]);
  const [horaManual, setHoraManual] = useState("09:00");
  const [motivoFeriado, setMotivoFeriado] = useState("Feriado");
  const [guardandoDia, setGuardandoDia] = useState(false);

  const [mensajeOk, setMensajeOk] = useState<string | null>(null);
  const [mensajeErr, setMensajeErr] = useState<string | null>(null);
  const [toastKey, setToastKey] = useState(0);
  const [reservaModal, setReservaModal] = useState<ReservaItem | null>(null);

  useEffect(() => {
    if (!mensajeOk && !mensajeErr) return;
    setToastKey((k) => k + 1);
    const timer = setTimeout(() => {
      setMensajeOk(null);
      setMensajeErr(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [mensajeOk, mensajeErr]);

  function aplicarEstadoServidor(data: any) {
    const med: MedicoItem | null = data.medico || null;
    const listaTurnos: TurnoDisponibleItem[] = data.turnosDisponibles || [];
    const agendaFija: AgendaFijaItem | null = data.agendaFija || null;
    const listaFeriados: FeriadoItem[] = data.feriados || [];
    const listaReservas: ReservaItem[] = data.reservas || [];

    setMedico(med);
    setTurnos(listaTurnos);
    setFeriados(listaFeriados);
    setReservas(listaReservas);

    if (med) {
      setNombre(med.nombre || data.usuario?.nombre || "");
      setTipoMedico(med.tipoMedico || "Oftalmologia");
      setHorarioGeneral(med.horario || "");
      setFotoPerfil(med.foto || "");
      setDescripcionPerfil(med.descripcion || "");
      const cupoSrv = Number(med.cuposPorTurno);
      setCuposPorTurno(
        !Number.isNaN(cupoSrv) && cupoSrv >= 1 && cupoSrv <= 3
          ? Math.floor(cupoSrv)
          : med.tipoMedico === "Kinesiología"
            ? 3
            : 1
      );
    } else {
      if (data.usuario?.nombre) setNombre(data.usuario.nombre);
      setTabActiva("perfil");
    }

    if (agendaFija) {
      setFijoDias(agendaFija.diasSemana.length > 0 ? agendaFija.diasSemana : [1, 2, 3, 4, 5]);
      setFijoDesde(agendaFija.horaInicio || "09:00");
      setFijoHasta(agendaFija.horaFin || "15:00");
      setFijoDuracion(agendaFija.duracionMin || 30);
      setFijoActivo(Boolean(agendaFija.activo));
    }
  }

  async function cargarDatos() {
    setCargando(true);
    setSinAcceso(null);
    try {
      const res = await fetch("/api/medico/perfil", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSinAcceso(
          data.error ||
            "Esta sección es exclusiva para usuarios con el rol Médico asignado desde el panel de Roles."
        );
        return;
      }
      aplicarEstadoServidor(data);
    } catch {
      setSinAcceso("No se pudo conectar con el servidor.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  useEffect(() => {
    const encontrado = turnos.find((t) => t.dias === diaSeleccionado);
    setHorariosDia(encontrado ? parseHorarios(encontrado.horarios) : []);
  }, [diaSeleccionado, turnos]);

  const mapaTurnosPorDia = useMemo(() => {
    const map = new Map<string, TurnoDisponibleItem>();
    for (const t of turnos) map.set(t.dias, t);
    return map;
  }, [turnos]);

  const mapaFeriadosPorDia = useMemo(() => {
    const map = new Map<string, FeriadoItem>();
    for (const f of feriados) map.set(f.fecha, f);
    return map;
  }, [feriados]);

  const reservasDelDia = useMemo(
    () => reservas.filter((r) => r.fecha === diaSeleccionado),
    [reservas, diaSeleccionado]
  );

  // Grilla completa de 42 celdas (con días anteriores/posteriores tenues)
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

  const fechaSidebarDt = useMemo(() => parseIsoDate(diaSeleccionado), [diaSeleccionado]);
  const paleta = PALETA_POR_TIPO[tipoMedico] || PALETA_POR_TIPO.Oftalmologia;

  const themeVars = {
    "--cal-accent": paleta.accent,
    "--cal-accent-deep": paleta.deep,
    "--cal-accent-soft": paleta.soft,
    "--cal-accent-soft-border": paleta.border,
    "--cal-accent-glow": paleta.glow,
  } as React.CSSProperties;

  function cambiarMes(delta: number) {
    setMesVista((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  }

  function toggleDiaFijo(diaNum: number) {
    setFijoDias((prev) =>
      prev.includes(diaNum) ? prev.filter((d) => d !== diaNum) : [...prev, diaNum]
    );
  }

  function handleSubirFotoPerfil(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMensajeErr("Seleccioná una imagen válida (JPG, PNG o WEBP) para tu foto de perfil.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 400;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setFotoPerfil(canvas.toDataURL("image/jpeg", 0.82));
        } else {
          setFotoPerfil(reader.result as string);
        }
        setMensajeErr(null);
      };
      img.onerror = () => {
        setFotoPerfil(reader.result as string);
        setMensajeErr(null);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  async function handleGuardarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setMensajeOk(null);
    setMensajeErr(null);
    setGuardandoPerfil(true);
    try {
      const res = await fetch("/api/medico/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "guardar_perfil",
          nombre: nombre.trim(),
          tipoMedico,
          horario: horarioGeneral.trim(),
          foto: fotoPerfil,
          descripcion: descripcionPerfil.trim(),
          cuposPorTurno,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensajeErr(data.error || "No se pudo guardar el perfil médico.");
        return;
      }
      aplicarEstadoServidor(data);
      setMensajeOk("Perfil médico y especialización guardados correctamente.");
    } catch {
      setMensajeErr("Error de conexión al guardar el perfil.");
    } finally {
      setGuardandoPerfil(false);
    }
  }

  async function handleGuardarHorarioFijo(e: React.FormEvent) {
    e.preventDefault();
    if (!medico) {
      setMensajeErr("Primero guardá tu perfil médico en la pestaña Mi Perfil.");
      return;
    }
    setMensajeOk(null);
    setMensajeErr(null);
    setGuardandoFijo(true);
    try {
      const res = await fetch("/api/medico/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "guardar_agenda_fija",
          diasSemana: fijoDias,
          horaInicio: fijoDesde,
          horaFin: fijoHasta,
          duracionMin: fijoDuracion,
          activo: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensajeErr(data.error || "No se pudo guardar el horario fijo.");
        return;
      }
      aplicarEstadoServidor(data);
      setMensajeOk(
        `Horario fijo activado (${fijoDesde} a ${fijoHasta} cada ${fijoDuracion} min) para las próximas 3 semanas.`
      );
      setTabActiva("calendario");
    } catch {
      setMensajeErr("Error de conexión al guardar el horario fijo.");
    } finally {
      setGuardandoFijo(false);
    }
  }

  async function handleMarcarFeriado() {
    if (!medico) return;
    setMensajeOk(null);
    setMensajeErr(null);
    setGuardandoDia(true);
    try {
      const res = await fetch("/api/medico/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "marcar_feriado",
          fecha: diaSeleccionado,
          motivo: motivoFeriado.trim() || "Feriado",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensajeErr(data.error || "No se pudo marcar el feriado.");
        return;
      }
      aplicarEstadoServidor(data);
      setMensajeOk(`El ${formatearFechaCorta(diaSeleccionado)} quedó marcado como Feriado.`);
    } catch {
      setMensajeErr("Error de conexión al marcar feriado.");
    } finally {
      setGuardandoDia(false);
    }
  }

  async function handleQuitarFeriado(fechaIso: string) {
    if (!medico) return;
    setMensajeOk(null);
    setMensajeErr(null);
    setGuardandoDia(true);
    try {
      const res = await fetch("/api/medico/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "quitar_feriado", fecha: fechaIso }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensajeErr(data.error || "No se pudo quitar el feriado.");
        return;
      }
      aplicarEstadoServidor(data);
      setMensajeOk(`Se quitó el feriado del ${formatearFechaCorta(fechaIso)}.`);
    } catch {
      setMensajeErr("Error de conexión al quitar feriado.");
    } finally {
      setGuardandoDia(false);
    }
  }

  function agregarHoraManual() {
    if (!/^\d{2}:\d{2}$/.test(horaManual)) return;
    setHorariosDia((prev) => Array.from(new Set([...prev, horaManual])).sort());
  }

  function quitarHora(hora: string) {
    setHorariosDia((prev) => prev.filter((h) => h !== hora));
  }

  async function handleGuardarDia() {
    if (!medico || horariosDia.length === 0) return;
    setMensajeOk(null);
    setMensajeErr(null);
    setGuardandoDia(true);
    try {
      const res = await fetch("/api/medico/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "guardar_turno",
          dias: diaSeleccionado,
          horarios: horariosDia,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensajeErr(data.error || "No se pudieron guardar los horarios.");
        return;
      }
      aplicarEstadoServidor(data);
      setMensajeOk(`Horarios guardados para el ${formatearFechaCorta(diaSeleccionado)}.`);
    } catch {
      setMensajeErr("Error de conexión al guardar horarios.");
    } finally {
      setGuardandoDia(false);
    }
  }

  async function handleEliminarDia(turnoId: number) {
    setMensajeOk(null);
    setMensajeErr(null);
    try {
      const res = await fetch("/api/medico/perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "eliminar_turno", id: turnoId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensajeErr(data.error || "No se pudo vaciar el día.");
        return;
      }
      aplicarEstadoServidor(data);
      setMensajeOk("Horarios eliminados para ese día.");
    } catch {
      setMensajeErr("Error de conexión al eliminar horarios.");
    }
  }

  if (cargando) {
    return (
      <main style={{ maxWidth: 960, margin: "0 auto", padding: "36px 18px" }}>
        <LoaderEspera texto="Cargando panel médico..." />
      </main>
    );
  }

  if (sinAcceso) {
    return (
      <main style={{ maxWidth: 640, margin: "0 auto", padding: "56px 18px" }}>
        <div
          style={{
            background: "#ffffff",
            borderRadius: 22,
            border: "1px solid #d5e2ea",
            padding: "32px 26px",
            textAlign: "center",
            boxShadow: "0 12px 30px rgba(15, 45, 58, 0.06)",
          }}
        >
          <span
            style={{
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: 999,
              background: "#ecf2f7",
              color: "#4C738F",
              fontSize: 11.5,
              fontWeight: 800,
              textTransform: "uppercase",
              marginBottom: 12,
            }}
          >
            Acceso Exclusivo · Rol Médico
          </span>
          <h1 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 800, color: "#163024" }}>
            Panel reservado para profesionales médicos
          </h1>
          <p style={{ margin: "0 0 22px", fontSize: 14.5, color: "#475569", lineHeight: 1.6 }}>
            {sinAcceso}
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
            <Link
              href="/login"
              style={{
                padding: "10px 18px",
                borderRadius: 12,
                background: "#166534",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              Iniciar sesión
            </Link>
            <Link
              href="/"
              style={{
                padding: "10px 18px",
                borderRadius: 12,
                background: "#f1f5f9",
                color: "#163024",
                fontWeight: 700,
                fontSize: 14,
                textDecoration: "none",
              }}
            >
              Volver al inicio
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const turnoActualDia = mapaTurnosPorDia.get(diaSeleccionado);
  const feriadoActualDia = mapaFeriadosPorDia.get(diaSeleccionado);
  const horasOcupadasDia = useMemo(() => {
    const map = new Map<string, ReservaItem[]>();
    for (const r of reservasDelDia) {
      const lista = map.get(r.hora) || [];
      lista.push(r);
      map.set(r.hora, lista);
    }
    return map;
  }, [reservasDelDia]);

  return (
    <main
      className="cal-page-full-mobile"
      style={{ maxWidth: 1140, margin: "0 auto", padding: "28px 18px 64px" }}
    >
      {/* CARTEL FLOTANTE ANIMADO DE GUARDADO / ERROR */}
      {(mensajeOk || mensajeErr) && (
        <div
          key={toastKey}
          role="status"
          aria-live="polite"
          className={`med-toast ${mensajeOk ? "med-toast-ok" : "med-toast-err"}`}
        >
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: mensajeOk ? "#dcfce7" : "#fee2e2",
              color: mensajeOk ? "#15803d" : "#dc2626",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 900,
              fontSize: 16,
              flexShrink: 0,
            }}
          >
            {mensajeOk ? "✓" : "!"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 900, marginBottom: 2 }}>
              {mensajeOk ? "Guardado correctamente" : "Atención"}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.4, opacity: 0.92 }}>
              {mensajeOk || mensajeErr}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setMensajeOk(null);
              setMensajeErr(null);
            }}
            aria-label="Cerrar aviso"
            style={{
              border: "none",
              background: "transparent",
              color: "inherit",
              opacity: 0.65,
              fontWeight: 800,
              fontSize: 15,
              cursor: "pointer",
              padding: "2px 4px",
            }}
          >
            ✕
          </button>
          <div
            className="med-toast-progress"
            style={{ background: mensajeOk ? "#22c55e" : "#ef4444" }}
          />
        </div>
      )}

      <div className="cal-app-shell" style={themeVars}>
        {/* BARRA LATERAL BLANCA */}
        <aside className="cal-sidebar">
          <div className="cal-big-date-box">
            <p key={diaSeleccionado} className="cal-big-day med-big-day-pop">
              {String(fechaSidebarDt.getDate()).padStart(2, "0")}
            </p>
            <p className="cal-big-month">
              {MESES[fechaSidebarDt.getMonth()]} {fechaSidebarDt.getFullYear()}
            </p>
            <span
              style={{
                display: "inline-block",
                marginTop: 8,
                padding: "3px 10px",
                borderRadius: 999,
                background: paleta.soft,
                color: paleta.deep,
                fontSize: 11.5,
                fontWeight: 800,
              }}
            >
              {tipoMedico}
            </span>
          </div>

          <nav className="cal-sidebar-nav" aria-label="Menú del panel médico">
            <button
              type="button"
              onClick={() => setTabActiva("calendario")}
              className={`cal-nav-item ${tabActiva === "calendario" ? "active" : ""}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>Calendario y Feriados</span>
            </button>

            <button
              type="button"
              onClick={() => setTabActiva("fijo")}
              className={`cal-nav-item ${tabActiva === "fijo" ? "active" : ""}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15 15" />
              </svg>
              <span>Horario Fijo (3 sem.)</span>
            </button>

            <button
              type="button"
              onClick={() => setTabActiva("perfil")}
              className={`cal-nav-item ${tabActiva === "perfil" ? "active" : ""}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Mi Perfil Médico</span>
            </button>
          </nav>

          <div
            style={{
              marginTop: "auto",
              paddingTop: 14,
              borderTop: "1px solid #eef2f6",
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}>
              {fijoActivo ? "✓ Horario fijo activo (3 semanas)" : "Horario fijo sin activar"}
            </div>
            <Link
              href={`/turnos/${SLUG_POR_TIPO[tipoMedico] || "oftalmologia"}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                padding: "9px 12px",
                borderRadius: 12,
                background: paleta.soft,
                color: paleta.deep,
                fontSize: 12.5,
                fontWeight: 800,
                textDecoration: "none",
              }}
            >
              Ver vista de pacientes →
            </Link>
          </div>
        </aside>

        {/* ÁREA PRINCIPAL DERECHA */}
        <div className="cal-main">
          <div className="cal-topbar" style={{ justifyContent: "flex-end" }}>
            <div className="cal-month-controls">
              {tabActiva === "calendario" && (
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

              <div className="cal-avatar-circle" title={nombre || "Médico"} style={{ overflow: "hidden" }}>
                {fotoPerfil ? (
                  <img
                    src={fotoPerfil}
                    alt={nombre || "Médico"}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  (nombre || "M").charAt(0).toUpperCase()
                )}
              </div>
            </div>
          </div>

          <div className="cal-canvas">
            {/* TAB 1: CALENDARIO + EDITOR DEL DÍA SELECCIONADO */}
            {tabActiva === "calendario" && (
              <div key={`cal-tab-${mesVista.year}-${mesVista.month}`} className="cal-view-fade">
                <div className="cal-weekdays-row">
                  {DIAS_SEMANA_CAL.map((d) => (
                    <div key={d} className="cal-weekday-pill">
                      {d}
                    </div>
                  ))}
                </div>

                <div className="cal-days-grid">
                  {celdasCalendario.map((c) => {
                    const esPasado = c.iso < hoy.iso;
                    const esSel = c.iso === diaSeleccionado;
                    const esFeriado = mapaFeriadosPorDia.has(c.iso);
                    const tieneTurnos = !esPasado && !esFeriado && mapaTurnosPorDia.has(c.iso);
                    const deshabilitado = !c.esMesActual || esPasado;

                    const classes = [
                      "cal-day-tile",
                      !c.esMesActual ? "is-other-month" : "",
                      deshabilitado && c.esMesActual ? "is-disabled" : "",
                      c.esMesActual && esFeriado && !esPasado ? "is-holiday" : "",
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
                        onClick={() => setDiaSeleccionado(c.iso)}
                        className={classes}
                        style={
                          c.esMesActual && esPasado
                            ? {
                                background: "#f1f5f9",
                                borderColor: "#e2e8f0",
                                color: "#94a3b8",
                                opacity: 0.72,
                                cursor: "not-allowed",
                              }
                            : undefined
                        }
                      >
                        <span>{String(c.num).padStart(2, "0")}</span>
                        {c.esMesActual && esFeriado ? (
                          <span style={{ fontSize: 9, fontWeight: 900 }}>FER</span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {/* TARJETA BLANCA DE EDICIÓN DEL DÍA SELECCIONADO */}
                <div
                  key={`editor-${diaSeleccionado}`}
                  className="cal-dropdown-panel"
                  style={{
                    marginTop: 18,
                    background: "#ffffff",
                    borderRadius: 18,
                    padding: "20px",
                    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.05)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <div>
                      <span style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase" }}>
                        Día seleccionado
                      </span>
                      <h3 style={{ margin: "2px 0 0", fontSize: 17, fontWeight: 800, color: "#1e293b" }}>
                        {formatearFechaCorta(diaSeleccionado)}
                      </h3>
                    </div>

                    {feriadoActualDia ? (
                      <button
                        type="button"
                        disabled={guardandoDia}
                        onClick={() => handleQuitarFeriado(diaSeleccionado)}
                        style={{
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: "1px solid #d97706",
                          background: "#fef6e7",
                          color: "#9a5b13",
                          fontSize: 12.5,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        Quitar feriado ({feriadoActualDia.motivo})
                      </button>
                    ) : (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <input
                          type="text"
                          value={motivoFeriado}
                          onChange={(e) => setMotivoFeriado(e.target.value)}
                          placeholder="Motivo feriado"
                          style={{
                            padding: "7px 10px",
                            borderRadius: 10,
                            border: "1px solid #e2e8f0",
                            fontSize: 12.5,
                            width: 150,
                          }}
                        />
                        <button
                          type="button"
                          disabled={!medico || guardandoDia}
                          onClick={handleMarcarFeriado}
                          style={{
                            padding: "8px 14px",
                            borderRadius: 10,
                            border: "1px solid #f5c36c",
                            background: "#fef6e7",
                            color: "#9a5b13",
                            fontSize: 12.5,
                            fontWeight: 800,
                            cursor: medico ? "pointer" : "not-allowed",
                          }}
                        >
                          Marcar Feriado
                        </button>
                      </div>
                    )}
                  </div>

                  {/* AGREGAR HORARIO PUNTUAL */}
                  <div style={{ display: "flex", gap: 8, marginBottom: 14, maxWidth: 340 }}>
                    <input
                      type="time"
                      value={horaManual}
                      onChange={(e) => setHoraManual(e.target.value)}
                      style={{
                        flex: 1,
                        padding: "8px 10px",
                        borderRadius: 10,
                        border: "1px solid #cbd5e1",
                        fontSize: 14,
                      }}
                    />
                    <button
                      type="button"
                      onClick={agregarHoraManual}
                      style={{
                        padding: "8px 14px",
                        borderRadius: 10,
                        border: `1px solid ${paleta.accent}`,
                        background: paleta.soft,
                        color: paleta.deep,
                        fontWeight: 800,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      + Agregar hora
                    </button>
                  </div>

                  {/* CHIPS DE HORARIOS */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
                    {horariosDia.length === 0 ? (
                      <span style={{ fontSize: 13, color: "#64748b" }}>
                        Sin horarios cargados para este día.
                      </span>
                    ) : (
                      horariosDia.map((h, idx) => {
                        const reservasSlot = horasOcupadasDia.get(h) || [];
                        const tieneReservas = reservasSlot.length > 0;
                        const cupoMax = Math.max(1, Math.min(3, Number(cuposPorTurno) || 1));
                        const lleno = reservasSlot.length >= cupoMax;
                        return (
                          <span
                            key={h}
                            className="med-hour-chip"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: 6,
                              padding: "6px 11px",
                              borderRadius: 999,
                              background: lleno ? "#F8EEED" : tieneReservas ? "#FFFBEB" : paleta.soft,
                              border: lleno
                                ? "1px solid #D5A19D"
                                : tieneReservas
                                  ? "1px solid #FDE68A"
                                  : `1px solid ${paleta.border}`,
                              color: lleno ? "#9B5550" : tieneReservas ? "#92400E" : paleta.deep,
                              fontSize: 12.5,
                              fontWeight: 800,
                              animationDelay: `${Math.min(idx, 12) * 18}ms`,
                            }}
                          >
                            <span>
                              {h} hs
                              {cupoMax > 1 ? ` (${reservasSlot.length}/${cupoMax})` : ""}
                            </span>
                            {reservasSlot.map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => setReservaModal(r)}
                                style={{
                                  border: "none",
                                  background: lleno ? "#9B5550" : "#D97706",
                                  color: "#ffffff",
                                  borderRadius: 999,
                                  padding: "2px 9px",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {r.nombrePaciente}
                              </button>
                            ))}
                            {!tieneReservas && (
                              <button
                                type="button"
                                onClick={() => quitarHora(h)}
                                style={{
                                  border: "none",
                                  background: "transparent",
                                  color: "#64748b",
                                  cursor: "pointer",
                                  fontWeight: 900,
                                  padding: 0,
                                }}
                              >
                                ×
                              </button>
                            )}
                          </span>
                        );
                      })
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="med-btn-primary"
                      disabled={!medico || guardandoDia || horariosDia.length === 0}
                      onClick={handleGuardarDia}
                      style={{
                        padding: "10px 18px",
                        borderRadius: 12,
                        border: "none",
                        background: !medico || horariosDia.length === 0 ? "#cbd5e1" : paleta.accent,
                        color: "#ffffff",
                        fontWeight: 800,
                        fontSize: 13.5,
                        cursor: !medico || horariosDia.length === 0 ? "not-allowed" : "pointer",
                      }}
                    >
                      {guardandoDia ? "Guardando..." : "Guardar horarios del día"}
                    </button>

                    {turnoActualDia && (
                      <button
                        type="button"
                        className="med-btn-soft"
                        onClick={() => handleEliminarDia(turnoActualDia.id)}
                        style={{
                          padding: "10px 14px",
                          borderRadius: 12,
                          border: "1px solid #fecaca",
                          background: "#fef2f2",
                          color: "#b91c1c",
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Vaciar día
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: HORARIO FIJO 3 SEMANAS */}
            {tabActiva === "fijo" && (
              <div
                key="tab-fijo"
                className="cal-view-fade"
                style={{
                  background: "#ffffff",
                  borderRadius: 18,
                  padding: "24px 22px",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.05)",
                }}
              >
                <h2 style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 800, color: "#1e293b" }}>
                  Horario Fijo Automático (próximas 3 semanas)
                </h2>
                <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#64748b", lineHeight: 1.55 }}>
                  Configurá tus días habituales (ej. Lunes a Viernes de 09:00 a 15:00) y el sistema
                  mantendrá publicados automáticamente los próximos 21 días, respetando tus feriados.
                </p>

                <form onSubmit={handleGuardarHorarioFijo}>
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 8 }}>
                      Días de atención
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {DIAS_SEMANA_OPCIONES.map((d) => {
                        const activo = fijoDias.includes(d.num);
                        return (
                          <button
                            key={d.num}
                            type="button"
                            className="med-day-pill"
                            onClick={() => toggleDiaFijo(d.num)}
                            style={{
                              padding: "9px 15px",
                              borderRadius: 12,
                              border: activo ? `2px solid ${paleta.deep}` : "1px solid #cbd5e1",
                              background: activo ? paleta.accent : "#ffffff",
                              color: activo ? "#ffffff" : "#475569",
                              fontWeight: 800,
                              fontSize: 13.5,
                              cursor: "pointer",
                            }}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                      gap: 14,
                      marginBottom: 18,
                    }}
                  >
                    <div>
                      <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                        Desde
                      </label>
                      <input
                        type="time"
                        value={fijoDesde}
                        onChange={(e) => setFijoDesde(e.target.value)}
                        style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 14 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                        Hasta
                      </label>
                      <input
                        type="time"
                        value={fijoHasta}
                        onChange={(e) => setFijoHasta(e.target.value)}
                        style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 14 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                        Duración de turno
                      </label>
                      <select
                        value={fijoDuracion}
                        onChange={(e) => setFijoDuracion(Number(e.target.value))}
                        style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 14, background: "#ffffff" }}
                      >
                        <option value={15}>Cada 15 min</option>
                        <option value={20}>Cada 20 min</option>
                        <option value={30}>Cada 30 min</option>
                        <option value={45}>Cada 45 min</option>
                        <option value={60}>Cada 60 min</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="med-btn-primary"
                    disabled={!medico || guardandoFijo}
                    style={{
                      padding: "11px 20px",
                      borderRadius: 12,
                      border: "none",
                      background: !medico ? "#cbd5e1" : paleta.accent,
                      color: "#ffffff",
                      fontWeight: 800,
                      fontSize: 14,
                      cursor: !medico || guardandoFijo ? "not-allowed" : "pointer",
                      boxShadow: medico ? `0 8px 18px -6px ${paleta.glow}` : "none",
                    }}
                  >
                    {guardandoFijo ? "Generando 3 semanas..." : "Guardar horario fijo (3 semanas)"}
                  </button>
                </form>
              </div>
            )}

            {/* TAB 3: MI PERFIL MÉDICO */}
            {tabActiva === "perfil" && (
              <div
                key="tab-perfil"
                className="cal-view-fade"
                style={{
                  background: "#ffffff",
                  borderRadius: 18,
                  padding: "24px 22px",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.05)",
                }}
              >
                <h2 style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 800, color: "#1e293b" }}>
                  Datos del Profesional y Especialización
                </h2>
                <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#64748b" }}>
                  Elegí tu especialización para que tus horarios aparezcan en la sección
                  correspondiente.
                </p>

                <form
                  onSubmit={handleGuardarPerfil}
                  style={{ display: "grid", gap: 14, maxWidth: 520 }}
                >
                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Nombre del médico / profesional
                    </label>
                    <input
                      type="text"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      placeholder="Ej. Dra. María González"
                      required
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 14 }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Especialización
                    </label>
                    <select
                      value={tipoMedico}
                      onChange={(e) => setTipoMedico(e.target.value as TipoMedico)}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 14, background: "#ffffff" }}
                    >
                      {TIPOS_MEDICO.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Pacientes por turno (cupo en un mismo horario)
                    </label>
                    <select
                      value={cuposPorTurno}
                      onChange={(e) => setCuposPorTurno(Number(e.target.value))}
                      style={{
                        width: "100%",
                        padding: "10px 12px",
                        borderRadius: 10,
                        border: "1px solid #cbd5e1",
                        background: "#ffffff",
                        fontSize: 14,
                        fontWeight: 600,
                        color: "#0f172a",
                      }}
                    >
                      <option value={1}>1 paciente por horario (atención individual)</option>
                      <option value={2}>Hasta 2 pacientes en el mismo horario</option>
                      <option value={3}>Hasta 3 pacientes en el mismo horario (ideal Kinesiología / Fisiatría)</option>
                    </select>
                    <span style={{ display: "block", fontSize: 12, color: "#64748b", marginTop: 4 }}>
                      Por defecto Kinesiología admite hasta 3 pacientes por turno; podés ajustarlo entre 1 y 3.
                    </span>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Foto de perfil (visible para los pacientes)
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                      <div
                        style={{
                          width: 72,
                          height: 72,
                          borderRadius: "50%",
                          background: paleta.soft,
                          border: `2px solid ${paleta.border}`,
                          overflow: "hidden",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 800,
                          fontSize: 24,
                          color: paleta.deep,
                          flexShrink: 0,
                        }}
                      >
                        {fotoPerfil ? (
                          <img
                            src={fotoPerfil}
                            alt="Foto profesional"
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          (nombre || "M").charAt(0).toUpperCase()
                        )}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleSubirFotoPerfil}
                          style={{ fontSize: 13, color: "#334155" }}
                        />
                        {fotoPerfil && (
                          <button
                            type="button"
                            onClick={() => setFotoPerfil("")}
                            style={{
                              alignSelf: "flex-start",
                              padding: "4px 10px",
                              borderRadius: 8,
                              border: "1px solid #fecaca",
                              background: "#fef2f2",
                              color: "#b91c1c",
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Quitar foto
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Horario general (texto visible al paciente)
                    </label>
                    <input
                      type="text"
                      value={horarioGeneral}
                      onChange={(e) => setHorarioGeneral(e.target.value)}
                      placeholder="Ej. Lun a Vie de 09:00 a 15:00"
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 14 }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Descripción profesional (visible para los pacientes)
                    </label>
                    <textarea
                      rows={3}
                      value={descripcionPerfil}
                      onChange={(e) => setDescripcionPerfil(e.target.value)}
                      placeholder="Ej. M.N. 12345 · Especialista en atención clínica y controles preventivos. Traer estudios previos si los tuviera."
                      style={{ width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 14, resize: "vertical" }}
                    />
                  </div>

                  <div>
                    <button
                      type="submit"
                      className="med-btn-primary"
                      disabled={guardandoPerfil}
                      style={{
                        padding: "11px 22px",
                        borderRadius: 12,
                        border: "none",
                        background: paleta.accent,
                        color: "#ffffff",
                        fontWeight: 800,
                        fontSize: 14,
                        cursor: guardandoPerfil ? "wait" : "pointer",
                        boxShadow: `0 8px 18px -6px ${paleta.glow}`,
                      }}
                    >
                      {guardandoPerfil ? "Guardando..." : "Guardar perfil médico"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL COMPLETO DE INFORMACIÓN DEL TURNO Y ORDEN MÉDICA */}
      {reservaModal && (
        <div
          onClick={() => setReservaModal(null)}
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
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: 20,
              padding: 22,
              maxWidth: 580,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong style={{ fontSize: 17, color: "#1e293b" }}>
                  Información del turno
                </strong>
                {reservaModal.estado && (
                  <span
                    style={{
                      padding: "3px 10px",
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 800,
                      background:
                        reservaModal.estado === "APROBADO" || reservaModal.estado === "CONFIRMADO"
                          ? "#DCFCE7"
                          : "#FEF3C7",
                      color:
                        reservaModal.estado === "APROBADO" || reservaModal.estado === "CONFIRMADO"
                          ? "#166534"
                          : "#92400E",
                    }}
                  >
                    {reservaModal.estado === "EN_REVISION" ? "EN REVISIÓN" : reservaModal.estado}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setReservaModal(null)}
                style={{
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  borderRadius: "50%",
                  width: 32,
                  height: 32,
                  cursor: "pointer",
                  fontWeight: 800,
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            {reservaModal.esParaFamiliar && (
              <div
                style={{
                  marginBottom: 12,
                  padding: "10px 13px",
                  borderRadius: 12,
                  background: "#f5f3ff",
                  border: "1.5px solid #c4b5fd",
                  color: "#4c1d95",
                  fontSize: 12.5,
                  lineHeight: 1.45,
                }}
              >
                <div style={{ fontWeight: 900, marginBottom: 2 }}>
                  👨‍👩‍👧 Turno solicitado para un familiar ({reservaModal.parentescoFamiliar || "Familiar"})
                </div>
                <div>
                  <strong>Solicitado por:</strong>{" "}
                  {reservaModal.solicitanteNombre || "Usuario registrado"}
                  {reservaModal.solicitanteDni ? ` · DNI ${reservaModal.solicitanteDni}` : ""}
                  {reservaModal.solicitanteNroUsuario ? ` · N° ${reservaModal.solicitanteNroUsuario}` : ""}
                </div>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 10,
                padding: "14px 16px",
                borderRadius: 14,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                marginBottom: 16,
                fontSize: 13.5,
                color: "#334155",
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  {reservaModal.esParaFamiliar ? "Paciente (Familiar)" : "Paciente"}
                </div>
                <div style={{ fontWeight: 800, color: "#0f172a", marginTop: 2 }}>
                  {reservaModal.nombrePaciente || "—"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  N° de usuario
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {reservaModal.nroUsuarioPaciente || "No informado"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  DNI
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {reservaModal.dniPaciente || "No informado"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  Fecha y horario
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {formatearFechaCorta(reservaModal.fecha)} · {reservaModal.hora} hs
                </div>
              </div>

              {reservaModal.telefonoPaciente && (
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                    Teléfono
                  </div>
                  <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                    {reservaModal.telefonoPaciente}
                  </div>
                </div>
              )}

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  Especialidad
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {reservaModal.tipo || tipoMedico}
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#475569", marginBottom: 8 }}>
                Orden médica adjunta
              </div>
              {reservaModal.ordenMedica ? (
                <img
                  src={reservaModal.ordenMedica}
                  alt={`Orden médica de ${reservaModal.nombrePaciente}`}
                  style={{
                    width: "100%",
                    maxHeight: "55vh",
                    objectFit: "contain",
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                    background: "#f8fafc",
                  }}
                />
              ) : (
                <div
                  style={{
                    padding: "16px",
                    borderRadius: 12,
                    background: "#f8fafc",
                    border: "1px dashed #cbd5e1",
                    color: "#64748b",
                    fontSize: 13,
                    textAlign: "center",
                  }}
                >
                  Sin orden médica adjunta.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
