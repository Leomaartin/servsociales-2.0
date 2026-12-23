"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import MapaTrayecto, { CENTRO_ZARATE } from "../../components/mapa-trayecto";
import MapaGoogle from "../../components/mapa-google";
import ServicioIcono from "../../components/servicio-icono";
import { type AreaGestion } from "../../components/selector-area-grande";
import { formatearPuntoPartida } from "../../lib/geo-utils";
import type {
  OrdenItem,
  TransporteItem,
  UsuarioItem,
  ViajeDiarioItem,
} from "../../lib/store";

function esTurnoPasado(orden: OrdenItem, viajeAsociado?: ViajeDiarioItem): boolean {
  if (orden.estado === "PASADO") return true;

  const hoy = new Date();
  const yyyy = hoy.getFullYear();
  const mm = String(hoy.getMonth() + 1).padStart(2, "0");
  const dd = String(hoy.getDate()).padStart(2, "0");
  const fechaHoy = `${yyyy}-${mm}-${dd}`;

  // Priorizar fecha de la orden, o del viaje diario si la orden no tiene
  const fechaEfectiva = orden.fecha || viajeAsociado?.fecha || fechaHoy;

  // Si la fecha es de días anteriores, ya pasó
  if (fechaEfectiva < fechaHoy) {
    return true;
  }

  // Si es para hoy, comparar minutos con la hora de salida
  if (fechaEfectiva === fechaHoy) {
    // Tomar horaSalida de la orden o del viaje diario asociado
    const horaRaw = (orden.horaSalida || viajeAsociado?.horaSalida || "").trim();
    if (horaRaw) {
      // Soporta formato "08:30", "8:30", "08:30 hs", etc.
      const match = horaRaw.match(/(\d{1,2}):(\d{2})/);
      if (match) {
        const h = parseInt(match[1], 10);
        const m = parseInt(match[2], 10);
        if (!Number.isNaN(h) && !Number.isNaN(m)) {
          const minutosSalida = h * 60 + m;
          const minutosActuales = hoy.getHours() * 60 + hoy.getMinutes();
          // Si el horario ya llegó o pasó (ej: eran las 13:00 y ya son las 13:01)
          if (minutosActuales >= minutosSalida) {
            return true;
          }
        }
      }
    }
  }

  return false;
}

export default function MisTurnosPage() {
  const [usuario, setUsuario] = useState<UsuarioItem | null>(null);
  const [transportes, setTransportes] = useState<TransporteItem[]>([]);
  const [viajesDiarios, setViajesDiarios] = useState<ViajeDiarioItem[]>([]);
  const [ordenes, setOrdenes] = useState<OrdenItem[]>([]);
  const [turnosMedicos, setTurnosMedicos] = useState<
    Array<{
      id: number;
      tipo: string;
      nombreMedico?: string;
      nombrePaciente?: string;
      dniPaciente?: string;
      fecha: string;
      hora: string;
      estado: string;
      motivoRechazo?: string;
      ordenMedica?: string;
      esParaFamiliar?: boolean;
      parentescoFamiliar?: string;
    }>
  >([]);
  const [solicitudesOrtopedicas, setSolicitudesOrtopedicas] = useState<
    Array<{
      id: number;
      elementoNombre: string;
      nombrePaciente: string;
      dniPaciente: string;
      estado: string;
      motivoRechazo?: string;
      fechaEntrega?: string;
      fechaDevolucionPactada?: string;
      fechaDevolucionReal?: string;
      esParaFamiliar?: boolean;
      parentescoFamiliar?: string;
      createdAt?: string;
    }>
  >([]);
  const [seccionActiva, setSeccionActiva] = useState<AreaGestion | null>(null);
  const [vistosNotif, setVistosNotif] = useState<{
    traslados: Record<number, string>;
    medicos: Record<number, string>;
    ortopedico: Record<number, string>;
  }>({ traslados: {}, medicos: {}, ortopedico: {} });
  const [especialidadTurnoActiva, setEspecialidadTurnoActiva] = useState<string>("TODAS");
  const [ordenMedicaModal, setOrdenMedicaModal] = useState<{
    tipo: string;
    medico: string;
    fecha: string;
    hora: string;
    imagen: string;
  } | null>(null);
  const [cargando, setCargando] = useState(true);
  const [horaActualTicker, setHoraActualTicker] = useState<number>(Date.now());

  // Actualizar automáticamente cada 30 segundos para que si pasa el horario, el viaje pase a "YA PASÓ" sin recargar
  useEffect(() => {
    const timer = setInterval(() => {
      setHoraActualTicker(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);
  const [solapaActiva, setSolapaActiva] = useState<
    "CONFIRMADOS" | "PENDIENTES" | "RECHAZADOS"
  >("CONFIRMADOS");
  const [viajeMapaModal, setViajeMapaModal] = useState<ViajeDiarioItem | null>(
    null
  );
  const [permisoNotif, setPermisoNotif] = useState<string>("default");
  const [descartadosRechazados, setDescartadosRechazados] = useState<number[]>([]);
  const notificadosRef = React.useRef<Set<number>>(new Set());
  const inicializadoSolapa = React.useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("cez_turnos_rechazados_descartados");
      if (raw) setDescartadosRechazados(JSON.parse(raw));
    } catch { }
    try {
      const rawVistos = localStorage.getItem("cez_mis_turnos_vistos_v1");
      if (rawVistos) {
        const parsed = JSON.parse(rawVistos);
        setVistosNotif({
          traslados: parsed?.traslados || {},
          medicos: parsed?.medicos || {},
          ortopedico: parsed?.ortopedico || {},
        });
      }
    } catch { }
  }, []);

  function descartarTurnoRechazado(id: number) {
    setDescartadosRechazados((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      try {
        localStorage.setItem("cez_turnos_rechazados_descartados", JSON.stringify(next));
      } catch { }
      return next;
    });
  }

  function diasDesdeFecha(fechaStr?: string): number {
    if (!fechaStr) return 0;
    try {
      const [y, m, d] = fechaStr.split("-").map(Number);
      if (!y || !m || !d) return 0;
      const f = new Date(y, m - 1, d);
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const diffMs = hoy.getTime() - f.getTime();
      return Math.floor(diffMs / (1000 * 60 * 60 * 24));
    } catch {
      return 0;
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermisoNotif(Notification.permission);
    }
  }, []);

  async function solicitarPermisoNotificacion() {
    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        const perm = await Notification.requestPermission();
        setPermisoNotif(perm);
      } catch (err) {
        console.error("Error al solicitar permiso de notificación:", err);
      }
    }
  }

  async function cargarDatos() {
    setCargando(true);
    try {
      const [authRes, viajesRes, turnosRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/viajes"),
        fetch("/api/mis-turnos"),
      ]);

      if (authRes.ok) {
        const authData = await authRes.json();
        if (authData?.authenticated && authData?.user) {
          setUsuario(authData.user);
        } else {
          setUsuario(null);
        }
      } else {
        setUsuario(null);
      }

      if (viajesRes.ok) {
        const data = await viajesRes.json();
        setTransportes(data.transportes || []);
        setViajesDiarios(data.viajesDiarios || []);
      }

      if (turnosRes.ok) {
        const turnosData = await turnosRes.json();
        setOrdenes(turnosData.ordenes || []);
        setTurnosMedicos(turnosData.turnosMedicos || []);
        setSolicitudesOrtopedicas(turnosData.solicitudesOrtopedicas || []);
      } else {
        setOrdenes([]);
        setTurnosMedicos([]);
        setSolicitudesOrtopedicas([]);
      }
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  function iniciarLoginGoogle() {
    window.location.href = "/api/auth/google?from=/mis-turnos";
  }

  function obtenerViaje(viajeId: number | null) {
    if (!viajeId) return undefined;
    return viajesDiarios.find((v) => v.id === viajeId);
  }

  function obtenerTransporte(transporteId: number | undefined) {
    if (!transporteId) return undefined;
    return transportes.find((t) => t.id === transporteId);
  }

  // Filtrar estrictamente las órdenes asociadas al Gmail del usuario autenticado
  const userGmail = (usuario?.gmail || (usuario as any)?.email || "").trim().toLowerCase();
  const misOrdenes = ordenes.filter((o) => {
    if (!userGmail && !usuario?.id) return true;
    const oGmail = (o.gmail || "").trim().toLowerCase();
    const matchEmail = Boolean(userGmail && oGmail && oGmail === userGmail);
    const matchId = Boolean(usuario?.id && o.usuarioId === usuario.id);
    return matchEmail || matchId || (!oGmail && !o.usuarioId);
  });

  const turnosPasados = misOrdenes
    .filter((o) => esTurnoPasado(o, obtenerViaje(o.viajeDiarioId)) && o.estado !== "RECHAZADA")
    .sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "") || (b.horaSalida || "").localeCompare(a.horaSalida || ""));

  const turnosConfirmados = misOrdenes.filter(
    (o) => !esTurnoPasado(o, obtenerViaje(o.viajeDiarioId)) && o.estado === "ACEPTADA"
  );
  const turnosPendientes = misOrdenes.filter(
    (o) => !esTurnoPasado(o, obtenerViaje(o.viajeDiarioId)) && o.estado === "PENDIENTE"
  );
  const turnosRechazados = misOrdenes.filter((o) => {
    if (o.estado !== "RECHAZADA") return false;
    // Ocultar si el usuario lo descartó voluntariamente
    if (descartadosRechazados.includes(o.id)) return false;
    // Ocultar automáticamente si pasaron más de 15 días
    if (diasDesdeFecha(o.fecha) > 15) return false;
    return true;
  });

  // Auto-seleccionar solapa con contenido relevante al cargar
  useEffect(() => {
    if (!cargando && !inicializadoSolapa.current) {
      inicializadoSolapa.current = true;
      if (turnosConfirmados.length > 0) {
        setSolapaActiva("CONFIRMADOS");
      } else if (turnosPendientes.length > 0) {
        setSolapaActiva("PENDIENTES");
      } else if (turnosRechazados.length > 0) {
        setSolapaActiva("RECHAZADOS");
      }
    }
  }, [cargando, turnosConfirmados.length, turnosPendientes.length, turnosRechazados.length]);

  const listaVisible =
    solapaActiva === "CONFIRMADOS"
      ? turnosConfirmados
      : solapaActiva === "PENDIENTES"
        ? turnosPendientes
        : turnosRechazados;

  // Contadores de notificaciones pendientes de ver por sección (cuando hay un estado nuevo/resuelto sin abrir)
  const notifTraslados = misOrdenes.filter(
    (o) =>
      (o.estado === "ACEPTADA" || o.estado === "RECHAZADA" || o.estado === "PENDIENTE") &&
      vistosNotif.traslados[o.id] !== o.estado
  ).length;
  const notifMedicos = turnosMedicos.filter(
    (t) =>
      (t.estado === "EN_REVISION" ||
        t.estado === "APROBADO" ||
        t.estado === "CONFIRMADO" ||
        t.estado === "RECHAZADO") &&
      vistosNotif.medicos[t.id] !== t.estado
  ).length;
  const notifOrtopedico = solicitudesOrtopedicas.filter(
    (s) =>
      (s.estado === "EN_REVISION" ||
        s.estado === "APROBADO" ||
        s.estado === "ENTREGADO" ||
        s.estado === "RECHAZADO") &&
      vistosNotif.ortopedico[s.id] !== s.estado
  ).length;

  function marcarSeccionComoVista(sec: AreaGestion) {
    setVistosNotif((prev) => {
      const next = {
        traslados: { ...prev.traslados },
        medicos: { ...prev.medicos },
        ortopedico: { ...prev.ortopedico },
      };
      if (sec === "TRASLADOS") {
        misOrdenes.forEach((o) => {
          next.traslados[o.id] = o.estado;
        });
      } else if (sec === "TURNOS") {
        turnosMedicos.forEach((t) => {
          next.medicos[t.id] = t.estado;
        });
      } else if (sec === "BANCO_ORTOPEDICO") {
        solicitudesOrtopedicas.forEach((s) => {
          next.ortopedico[s.id] = s.estado;
        });
      }
      try {
        localStorage.setItem("cez_mis_turnos_vistos_v1", JSON.stringify(next));
      } catch { }
      return next;
    });
  }

  function seleccionarSeccion(sec: AreaGestion) {
    setSeccionActiva(sec);
    marcarSeccionComoVista(sec);
  }

  const SpinnerAmarillo = (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: 12,
        height: 12,
        borderRadius: "50%",
        border: "2.2px solid #fde68a",
        borderTopColor: "#d97706",
        animation: "cezSpinYellow 0.85s linear infinite",
        flexShrink: 0,
      }}
    />
  );

  const AnimacionRetiro = (
    <span
      aria-hidden="true"
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 13,
        animation: "cezRetiroBounce 1.2s ease-in-out infinite",
      }}
    >
      📦
    </span>
  );

  const seccionesOpciones = [
    {
      key: "TRASLADOS" as const,
      label: "Traslados",
      desc: "Viajes confirmados y en evaluación",
      count: turnosConfirmados.length + turnosPendientes.length + turnosRechazados.length,
      notif: notifTraslados,
      iconKey: "traslados" as const,
      accent: "#1e7e45",
      soft: "#f0fdf4",
      border: "#bbf7d0",
      ink: "#166534",
      fillMid: "#4ade80",
      fillSoft: "#dcfce7",
    },
    {
      key: "TURNOS" as const,
      label: "Turnos Médicos",
      desc: "Especialidades y órdenes enviadas",
      count: turnosMedicos.length,
      notif: notifMedicos,
      iconKey: "turnos-calendario" as const,
      accent: "#3b82f6",
      soft: "#eff6ff",
      border: "#bfdbfe",
      ink: "#1e3a8a",
      fillMid: "#60a5fa",
      fillSoft: "#dbeafe",
    },
    {
      key: "BANCO_ORTOPEDICO" as const,
      label: "Banco Ortopédico",
      desc: "Préstamos, retiros y devoluciones",
      count: solicitudesOrtopedicas.length,
      notif: notifOrtopedico,
      iconKey: "banco-ortopedico" as const,
      accent: "#0d9488",
      soft: "#f0fdfa",
      border: "#99f6e4",
      ink: "#115e59",
      fillMid: "#2dd4bf",
      fillSoft: "#ccfbf1",
    },
  ];

  return (
    <main
      className="mt-main"
      style={{
        maxWidth: 1020,
        margin: "0 auto",
        padding: "28px 18px 54px",
        fontFamily: "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif",
      }}
    >
      <style>{`
        @keyframes cezSpinYellow {
          to { transform: rotate(360deg); }
        }
        @keyframes cezRetiroBounce {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-2.5px) scale(1.12); }
        }
        @keyframes cezFluidReveal {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .cez-fluid-enter {
          animation: cezFluidReveal 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .cez-opcion-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 12px;
          padding: 26px 20px;
          border-radius: 18px;
          background: #ffffff;
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.045);
          cursor: pointer;
          transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1),
                      box-shadow 0.38s cubic-bezier(0.22, 1, 0.36, 1),
                      border-color 0.35s ease,
                      background-color 0.35s ease;
        }
        .cez-opcion-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(15, 23, 42, 0.08);
        }
        .mt-selector-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
        }
        .mt-nav-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 20px;
          padding: 10px 14px;
          border-radius: 16px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
        }
        .mt-nav-tabs {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
        .cez-nav-tab {
          position: relative;
          padding: 8px 15px;
          border-radius: 12px;
          font-weight: 600;
          font-size: 13.5px;
          cursor: pointer;
          transition: all 0.35s cubic-bezier(0.22, 1, 0.36, 1);
          white-space: nowrap;
        }
        .mt-traslados-tabs {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }
        @media (max-width: 720px) {
          .mt-main {
            padding: 18px 12px 44px !important;
          }
          .mt-selector-grid {
            grid-template-columns: 1fr;
            gap: 12px;
          }
          .cez-opcion-card {
            flex-direction: row;
            text-align: left;
            align-items: center;
            padding: 15px 16px;
            gap: 14px;
          }
          .mt-opcion-badge-count {
            margin-left: auto;
            flex-shrink: 0;
          }
          .mt-nav-bar {
            flex-direction: column;
            align-items: stretch;
            gap: 10px;
            padding: 10px 12px;
          }
          .mt-nav-tabs {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 6px;
          }
          .cez-nav-tab {
            padding: 9px 6px;
            font-size: 12px;
            text-align: center;
            white-space: normal;
            line-height: 1.2;
          }
          .mt-traslados-tabs {
            grid-template-columns: 1fr;
            gap: 8px;
          }
        }
      `}</style>

      {/* VISTA INICIAL: SOLO LAS 3 OPCIONES AL ENTRAR */}
      {usuario && seccionActiva === null && (
        <section
          className="cez-fluid-enter"
          style={{ maxWidth: 820, margin: "12px auto 0" }}
        >
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <h1
              style={{
                margin: "0 0 6px",
                fontSize: "clamp(22px, 4vw, 27px)",
                fontWeight: 700,
                color: "#0f172a",
                letterSpacing: "-0.3px",
              }}
            >
              Mis Turnos
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: "#64748b", fontWeight: 400 }}>
              Elegí un apartado para consultar tus solicitudes.
            </p>
          </div>

          <div className="mt-selector-grid">
            {seccionesOpciones.map((sec) => (
              <button
                key={sec.key}
                type="button"
                className="cez-opcion-card"
                onClick={() => seleccionarSeccion(sec.key)}
                style={{
                  position: "relative",
                  border: `1.5px solid ${sec.border}`,
                }}
              >
                {sec.notif > 0 && (
                  <span
                    title={`${sec.notif} ${sec.notif === 1 ? "novedad pendiente" : "novedades pendientes"}`}
                    style={{
                      position: "absolute",
                      top: -8,
                      right: -8,
                      minWidth: 24,
                      height: 24,
                      padding: "0 6px",
                      borderRadius: 999,
                      background: "#ef4444",
                      color: "#ffffff",
                      fontSize: 12,
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 4px 10px rgba(239, 68, 68, 0.35)",
                      border: "2px solid #ffffff",
                    }}
                  >
                    {sec.notif}
                  </span>
                )}

                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 15,
                    background: sec.soft,
                    border: `1px solid ${sec.border}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <ServicioIcono
                    iconKey={sec.iconKey}
                    ink={sec.ink}
                    fillMid={sec.fillMid}
                    fillSoft={sec.fillSoft}
                    size={34}
                  />
                </div>

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", lineHeight: 1.25 }}>
                    {sec.label}
                  </div>
                  <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 3, lineHeight: 1.4 }}>
                    {sec.desc}
                  </div>
                </div>

                <span
                  className="mt-opcion-badge-count"
                  style={{
                    padding: "4px 11px",
                    borderRadius: 999,
                    background: sec.soft,
                    color: sec.ink,
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {sec.count}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* BARRA DE NAVEGACIÓN DE LAS 3 OPCIONES UNA VEZ SELECCIONADA UNA */}
      {usuario && seccionActiva !== null && (
        <div className="cez-fluid-enter mt-nav-bar">
          <button
            type="button"
            className="cez-nav-tab"
            onClick={() => setSeccionActiva(null)}
            style={{
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              color: "#334155",
              alignSelf: "flex-start",
            }}
          >
            ← Volver
          </button>

          <div className="mt-nav-tabs">
            {seccionesOpciones.map((sec) => {
              const active = seccionActiva === sec.key;
              return (
                <button
                  key={sec.key}
                  type="button"
                  className="cez-nav-tab"
                  onClick={() => seleccionarSeccion(sec.key)}
                  style={{
                    border: active ? `1.5px solid ${sec.accent}` : "1px solid #e2e8f0",
                    background: active ? sec.accent : "#f8fafc",
                    color: active ? "#ffffff" : "#334155",
                  }}
                >
                  {sec.label} ({sec.count})
                  {sec.notif > 0 && (
                    <span
                      style={{
                        position: "absolute",
                        top: -7,
                        right: -6,
                        minWidth: 19,
                        height: 19,
                        padding: "0 5px",
                        borderRadius: 999,
                        background: "#ef4444",
                        color: "#ffffff",
                        fontSize: 10.5,
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: "2px solid #ffffff",
                      }}
                    >
                      {sec.notif}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* SECCIÓN BANCO ORTOPÉDICO EN MIS TURNOS */}
      {usuario && seccionActiva === "BANCO_ORTOPEDICO" && (
        <section
          key="sec-orto"
          className="cez-fluid-enter"
          style={{
            background: "#ffffff",
            borderRadius: 22,
            border: "1px solid #d2dae6",
            padding: "24px 22px",
            boxShadow: "0 10px 28px rgba(15, 45, 58, 0.05)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 18,
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#0f172a" }}>
                Mis Préstamos — Banco Ortopédico
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
                Seguí el estado de tus solicitudes, retiros y fechas pactadas de devolución.
              </p>
            </div>
            <Link
              href="/turnos/banco-ortopedico"
              style={{
                padding: "9px 16px",
                borderRadius: 11,
                background: "#1d4ed8",
                color: "#ffffff",
                fontSize: 13.5,
                fontWeight: 800,
                textDecoration: "none",
              }}
            >
              + Nueva solicitud
            </Link>
          </div>

          {solicitudesOrtopedicas.length === 0 ? (
            <div
              style={{
                padding: "32px 18px",
                borderRadius: 16,
                background: "#f8fafc",
                border: "1px dashed #cbd5e1",
                textAlign: "center",
                color: "#64748b",
              }}
            >
              Todavía no realizaste solicitudes al Banco Ortopédico.
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {solicitudesOrtopedicas.map((s) => {
                const mapEstado: Record<string, { bg: string; color: string; txt: string }> = {
                  EN_REVISION: { bg: "#fef3c7", color: "#92400e", txt: "EN REVISIÓN" },
                  APROBADO: { bg: "#dbeafe", color: "#1d4ed8", txt: "APROBADO · PASAR A RETIRAR" },
                  ENTREGADO: { bg: "#ccfbf1", color: "#0f766e", txt: "ENTREGADO (EN PRÉSTAMO)" },
                  DEVUELTO: { bg: "#dcfce7", color: "#166534", txt: "DEVUELTO" },
                  RECHAZADO: { bg: "#fee2e2", color: "#991b1b", txt: "RECHAZADO" },
                };
                const b = mapEstado[s.estado] || mapEstado.EN_REVISION;

                return (
                  <div
                    key={s.id}
                    style={{
                      padding: "16px 18px",
                      borderRadius: 16,
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderLeft: `5px solid ${b.color}`,
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 11px",
                          borderRadius: 999,
                          background: b.bg,
                          color: b.color,
                          fontSize: 11,
                          fontWeight: 900,
                        }}
                      >
                        {s.estado === "EN_REVISION" && SpinnerAmarillo}
                        {s.estado === "APROBADO" && AnimacionRetiro}
                        <span>{b.txt}</span>
                      </span>
                      <span style={{ fontSize: 12, fontWeight: 800, color: "#475569" }}>
                        Solicitud #{s.id}
                      </span>
                      {s.esParaFamiliar && (
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: 999,
                            background: "#ede9fe",
                            border: "1px solid #c4b5fd",
                            color: "#5b21b6",
                            fontSize: 11,
                            fontWeight: 800,
                          }}
                        >
                          👨‍👩‍👧 Para familiar{s.parentescoFamiliar ? ` (${s.parentescoFamiliar})` : ""}
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 16, fontWeight: 900, color: "#0f172a" }}>
                      {s.elementoNombre}
                    </div>
                    <div style={{ fontSize: 13, color: "#475569", marginTop: 4 }}>
                      <strong>Beneficiario:</strong> {s.nombrePaciente} (DNI {s.dniPaciente})
                    </div>
                    {(s.fechaEntrega || s.fechaDevolucionPactada || s.fechaDevolucionReal) && (
                      <div style={{ fontSize: 12.5, color: "#334155", marginTop: 6, display: "flex", gap: 14, flexWrap: "wrap" }}>
                        {s.fechaEntrega && <span><strong>Entrega:</strong> {s.fechaEntrega}</span>}
                        {s.fechaDevolucionPactada && (
                          <span><strong>Devolución pactada:</strong> {s.fechaDevolucionPactada}</span>
                        )}
                        {s.fechaDevolucionReal && (
                          <span style={{ color: "#15803d", fontWeight: 700 }}>
                            <strong>Devuelto:</strong> {s.fechaDevolucionReal}
                          </span>
                        )}
                      </div>
                    )}
                    {s.motivoRechazo && (
                      <div style={{ fontSize: 13, color: "#991b1b", marginTop: 6, fontWeight: 600 }}>
                        Motivo: {s.motivoRechazo}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* MODAL PARA VER ORDEN MÉDICA PROPIA */}
      {ordenMedicaModal && (
        <div
          onClick={() => setOrdenMedicaModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2100,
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
              padding: 20,
              maxWidth: 540,
              width: "100%",
              boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <strong style={{ fontSize: 15.5, color: "#1e293b" }}>
                Orden médica · {ordenMedicaModal.tipo} ({ordenMedicaModal.fecha} {ordenMedicaModal.hora} hs)
              </strong>
              <button
                type="button"
                onClick={() => setOrdenMedicaModal(null)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  cursor: "pointer",
                  fontWeight: 800,
                }}
              >
                ✕
              </button>
            </div>
            <img
              src={ordenMedicaModal.imagen}
              alt="Orden médica adjunta"
              style={{
                width: "100%",
                maxHeight: "68vh",
                objectFit: "contain",
                borderRadius: 12,
                border: "1px solid #e2e8f0",
              }}
            />
          </div>
        </div>
      )}

      {/* SECCIÓN 2: MIS TURNOS MÉDICOS */}
      {usuario && seccionActiva === "TURNOS" && (() => {
        const especialidadesMisTurnos = [
          { key: "Enfermeria", label: "Enfermería", accent: "#6FA395", deep: "#4B7A6E", soft: "#EAF3F0", border: "#CFE2DC" },
          { key: "Oftalmologia", label: "Oftalmología", accent: "#6F9AB8", deep: "#4C738F", soft: "#ECF2F7", border: "#CEE0EC" },
          { key: "Nutricion", label: "Nutrición", accent: "#8FA86C", deep: "#657B48", soft: "#F1F5EA", border: "#D7E2C6" },
          { key: "Kinesiología", label: "Kinesiología", accent: "#6BA3A1", deep: "#487B79", soft: "#EAF4F4", border: "#CDE2E1" },
          { key: "Psicologia", label: "Psicología", accent: "#9B83AE", deep: "#725C85", soft: "#F3EFF7", border: "#DDD2E7" },
          { key: "Fonoaudiología", label: "Fonoaudiología", accent: "#C7986E", deep: "#9C714A", soft: "#F8F2EB", border: "#E8D7C5" },
          { key: "Odontología", label: "Odontología", accent: "#74A4C0", deep: "#4E7C98", soft: "#EDF4F8", border: "#CFE2EE" },
        ];
        const especialidadesConTurnos = especialidadesMisTurnos.filter((esp) =>
          turnosMedicos.some((t) => t.tipo === esp.key)
        );
        const filtroEspEfectivo =
          especialidadTurnoActiva !== "TODAS" &&
          especialidadesConTurnos.some((e) => e.key === especialidadTurnoActiva)
            ? especialidadTurnoActiva
            : "TODAS";
        const turnosFiltradosEsp =
          filtroEspEfectivo === "TODAS"
            ? turnosMedicos
            : turnosMedicos.filter((t) => t.tipo === filtroEspEfectivo);

        return (
        <section
          key="sec-turnos"
          className="cez-fluid-enter"
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "1px solid #CEE0EC",
            padding: "24px 22px",
            boxShadow: "0 10px 26px rgba(15, 45, 58, 0.05)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 16 }}>
            <div>
              <h1 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 800, color: "#233E52" }}>
                Mis Turnos Médicos
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: "#475569" }}>
                Seguí el estado de revisión de tus órdenes médicas y turnos confirmados.
              </p>
            </div>
            <Link
              href="/turnos/oftalmologia"
              style={{
                padding: "9px 16px",
                borderRadius: 12,
                background: "#4C738F",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 13,
                textDecoration: "none",
              }}
            >
              + Sacar turno médico
            </Link>
          </div>

          {/* PESTAÑAS SOLO PARA ESPECIALIDADES CON TURNOS SOLICITADOS */}
          {especialidadesConTurnos.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 18,
                paddingBottom: 14,
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              {especialidadesConTurnos.length > 1 && (
                <button
                  type="button"
                  onClick={() => setEspecialidadTurnoActiva("TODAS")}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 12,
                    border: filtroEspEfectivo === "TODAS" ? "1.5px solid #233E52" : "1px solid #cbd5e1",
                    background: filtroEspEfectivo === "TODAS" ? "#233E52" : "#ffffff",
                    color: filtroEspEfectivo === "TODAS" ? "#ffffff" : "#334155",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Todas ({turnosMedicos.length})
                </button>
              )}

              {especialidadesConTurnos.map((esp) => {
                const active =
                  filtroEspEfectivo === esp.key ||
                  (especialidadesConTurnos.length === 1 && filtroEspEfectivo === "TODAS");
                const cant = turnosMedicos.filter((t) => t.tipo === esp.key).length;
                return (
                  <button
                    key={esp.key}
                    type="button"
                    onClick={() => setEspecialidadTurnoActiva(esp.key)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 12,
                      border: active ? `1.5px solid ${esp.deep}` : `1px solid ${esp.border}`,
                      background: active ? esp.accent : esp.soft,
                      color: active ? "#ffffff" : esp.deep,
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    {esp.label} ({cant})
                  </button>
                );
              })}
            </div>
          )}

          {turnosFiltradosEsp.length === 0 ? (
            <div
              style={{
                padding: "28px 18px",
                borderRadius: 14,
                background: "#f8fafc",
                border: "1px dashed #cbd5e1",
                textAlign: "center",
                color: "#64748b",
                fontSize: 14,
              }}
            >
              Todavía no solicitaste ningún turno médico.
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {turnosFiltradosEsp.map((tm) => {
                const esRev = tm.estado === "EN_REVISION";
                const esAprob = tm.estado === "APROBADO" || tm.estado === "CONFIRMADO";
                const badgeBg = esRev ? "#FEF3C7" : esAprob ? "#DCFCE7" : "#FEE2E2";
                const badgeColor = esRev ? "#92400E" : esAprob ? "#166534" : "#991B1B";
                const badgeText = esRev ? "EN REVISIÓN" : esAprob ? "APROBADO" : "RECHAZADO";
                const espPal = especialidadesMisTurnos.find((e) => e.key === tm.tipo) || {
                  label: tm.tipo,
                  accent: "#6F9AB8",
                  deep: "#4C738F",
                  soft: "#ECF2F7",
                  border: "#CEE0EC",
                };

                return (
                  <div
                    key={tm.id}
                    style={{
                      padding: "18px 20px",
                      borderRadius: 18,
                      background: `linear-gradient(135deg, #ffffff 0%, ${espPal.soft} 100%)`,
                      border: `1.5px solid ${espPal.border}`,
                      borderLeft: `5px solid ${espPal.accent}`,
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      boxShadow: "0 4px 14px rgba(15, 23, 42, 0.04)",
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 6 }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "4px 11px",
                            borderRadius: 999,
                            background: badgeBg,
                            color: badgeColor,
                            fontSize: 11,
                            fontWeight: 900,
                          }}
                        >
                          {esRev && SpinnerAmarillo}
                          <span>{badgeText}</span>
                        </span>
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: 999,
                            background: "#ffffff",
                            border: `1px solid ${espPal.border}`,
                            color: espPal.deep,
                            fontSize: 11.5,
                            fontWeight: 800,
                          }}
                        >
                          {espPal.label}
                        </span>
                        {tm.esParaFamiliar && (
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: 999,
                              background: "#ede9fe",
                              border: "1px solid #c4b5fd",
                              color: "#5b21b6",
                              fontSize: 11,
                              fontWeight: 800,
                            }}
                          >
                            👨‍👩‍👧 Para familiar{tm.parentescoFamiliar ? ` (${tm.parentescoFamiliar})` : ""}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>
                        {tm.nombreMedico || "Profesional"} · {tm.fecha} a las {tm.hora} hs
                      </div>
                      {tm.esParaFamiliar && tm.nombrePaciente && (
                        <div style={{ fontSize: 13, color: "#5b21b6", marginTop: 3, fontWeight: 700 }}>
                          Paciente: {tm.nombrePaciente}
                          {tm.dniPaciente ? ` (DNI ${tm.dniPaciente})` : ""}
                        </div>
                      )}
                      {tm.motivoRechazo && (
                        <div style={{ fontSize: 13, color: "#991b1b", marginTop: 4, fontWeight: 600 }}>
                          Motivo: {tm.motivoRechazo}
                        </div>
                      )}
                    </div>

                    {tm.ordenMedica && (
                      <button
                        type="button"
                        onClick={() =>
                          setOrdenMedicaModal({
                            tipo: tm.tipo,
                            medico: tm.nombreMedico || "Profesional",
                            fecha: tm.fecha,
                            hora: tm.hora,
                            imagen: tm.ordenMedica!,
                          })
                        }
                        style={{
                          padding: "8px 14px",
                          borderRadius: 10,
                          border: "1px solid #9BBAD0",
                          background: "#ECF2F7",
                          color: "#233E52",
                          fontWeight: 800,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        Ver orden enviada
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
        );
      })()}

      {/* SECCIÓN 3: SEPELIO */}
      {usuario && seccionActiva === "SEPELIO" && (
        <section
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "1px solid #D3D6DC",
            padding: "28px 24px",
            boxShadow: "0 10px 26px rgba(15, 23, 42, 0.05)",
          }}
        >
          <span
            style={{
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: 999,
              background: "#EFF0F2",
              color: "#575D67",
              fontSize: 11.5,
              fontWeight: 800,
              textTransform: "uppercase",
              marginBottom: 10,
            }}
          >
            Servicio de Sepelio
          </span>
          <h1 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 800, color: "#2F343C" }}>
            Mis Gestiones de Sepelio
          </h1>
          <p style={{ margin: 0, fontSize: 14.5, color: "#475569", lineHeight: 1.6 }}>
            Aquí vas a poder consultar el estado y el seguimiento de tus solicitudes vinculadas al
            Servicio de Sepelio.
          </p>
        </section>
      )}

      {/* SECCIÓN 1: TRASLADOS (CONTENIDO ACTUAL COMPLETO) */}
      {(!usuario || seccionActiva === "TRASLADOS") && (
        <>
      {/* MODAL DE MAPA DE RUTA PROYECTADA */}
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
                  Ruta Proyectada de tu Turno
                </h3>
                <p style={{ margin: "4px 0 0", fontSize: 14, color: "#527961" }}>
                  <strong>Salida:</strong> {viajeMapaModal.partida} →{" "}
                  <strong>Destino:</strong> {viajeMapaModal.destino} (
                  {viajeMapaModal.horaSalida} hs)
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

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 14,
          marginBottom: 26,
        }}
      >
        <div>
          <span
            style={{
              display: "inline-block",
              padding: "4px 12px",
              borderRadius: 999,
              background: "#e8f3ec",
              color: "#184e2c",
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            SEGUIMIENTO DE TRASLADOS — ZÁRATE
          </span>
          <h1
            style={{
              margin: 0,
              fontSize: 28,
              fontWeight: 800,
              color: "#184e2c",
            }}
          >
            Mis Turnos de Viaje
          </h1>
        </div>

        <Link
          href="/viajes"
          style={{
            padding: "11px 18px",
            borderRadius: 12,
            background: "#184e2c",
            color: "#d4e137",
            textDecoration: "none",
            fontWeight: 800,
            fontSize: 14,
          }}
        >
          + Solicitar Nuevo Viaje
        </Link>
      </div>

      {cargando ? (
        <div
          style={{
            padding: 36,
            textAlign: "center",
            background: "#ffffff",
            borderRadius: 18,
            border: "1px solid #dce8df",
          }}
        >
          Verificando sesión de Google y cargando tus turnos...
        </div>
      ) : !usuario ? (
        <section
          className="anim-card"
          style={{
            maxWidth: 520,
            margin: "24px auto",
            background: "#ffffff",
            borderRadius: 20,
            border: "2px solid #76a035",
            padding: "32px 26px",
            textAlign: "center",
            boxShadow: "0 12px 30px rgba(24, 78, 44, 0.08)",
          }}
        >
          <img
            src="/logo.jpg"
            alt="Logo Cooperativa Eléctrica de Zárate"
            width={72}
            height={72}
            style={{
              borderRadius: "50%",
              border: "2px solid #d4e137",
              marginBottom: 14,
            }}
          />
          <h2 style={{ margin: "0 0 8px", fontSize: 22, color: "#184e2c" }}>
            Ingresá con tu cuenta de Google
          </h2>
          <p
            style={{
              margin: "0 0 22px",
              fontSize: 14,
              color: "#527961",
              lineHeight: 1.5,
            }}
          >
            Iniciá sesión con Google OAuth 2.0 para ver tus turnos{" "}
            <strong>pendientes a confirmación</strong>, los{" "}
            <strong>confirmados</strong> y <strong>los que ya pasaron</strong>.
          </p>

          <button
            type="button"
            onClick={iniciarLoginGoogle}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              padding: "14px 20px",
              borderRadius: 12,
              border: "1.5px solid #cbd5e1",
              background: "#ffffff",
              color: "#1e293b",
              fontWeight: 800,
              fontSize: 15,
              cursor: "pointer",
              boxShadow: "0 4px 14px rgba(0,0,0,0.08)",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            Continuar con Google
          </button>
        </section>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {/* BANNER DE NOTIFICACIÓN DE NAVEGADOR (OPT-IN) */}
          {typeof window !== "undefined" &&
            "Notification" in window &&
            permisoNotif !== "granted" && (
              <div
                style={{
                  background: "#f0fdf4",
                  border: "1.5px solid #86efac",
                  borderRadius: 14,
                  padding: "12px 18px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 20 }}>🔔</span>
                  <span style={{ fontSize: 13, color: "#166534", fontWeight: 600 }}>
                    Activá las notificaciones para enterarte al instante cuando la administración apruebe o responda tu turno.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={solicitarPermisoNotificacion}
                  style={{
                    padding: "7px 14px",
                    borderRadius: 8,
                    background: "#184e2c",
                    color: "#d4e137",
                    border: "none",
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  Activar Notificaciones
                </button>
              </div>
            )}

          {/* BANNER NOTIFICACIÓN DE TURNO CONFIRMADO / ACEPTADO */}
          {turnosConfirmados.length > 0 && (
            <div
              style={{
                background: "#f0fdf4",
                border: "2px solid #22c55e",
                borderRadius: 16,
                padding: "18px 20px",
                boxShadow: "0 6px 20px rgba(34, 197, 94, 0.12)",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                <span style={{ fontSize: 28, lineHeight: 1 }}>✅</span>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <strong
                      style={{
                        fontSize: 16,
                        color: "#166534",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      ¡Turno Confirmado por Servicios Sociales!
                    </strong>
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        background: "#bbf7d0",
                        color: "#14532d",
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {turnosConfirmados.length === 1
                        ? "1 Viaje listo"
                        : `${turnosConfirmados.length} Viajes listos`}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: "0 0 10px",
                      fontSize: 14,
                      color: "#14532d",
                      lineHeight: 1.5,
                    }}
                  >
                    Estimado/a <strong>{usuario.nombre}</strong>: Le informamos
                    que su solicitud para trasladarse hacia{" "}
                    <strong>{turnosConfirmados[0].destino}</strong> el día{" "}
                    <strong>{turnosConfirmados[0].fecha || "Hoy"}</strong> a las{" "}
                    <strong>{turnosConfirmados[0].horaSalida} hs</strong> ha sido{" "}
                    <strong>aceptada formalmente</strong> por la Cooperativa de
                    Electricidad y Servicios Sociales de Zárate.
                  </p>
                  <div
                    style={{
                      background: "#ffffff",
                      border: "1px solid #bbf7d0",
                      borderRadius: 12,
                      padding: "12px 14px",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 16,
                      fontSize: 13,
                      color: "#1e293b",
                    }}
                  >
                    <div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#166534",
                          display: "block",
                        }}
                      >
                        PUNTO DE ENCUENTRO Y SALIDA
                      </span>
                      <strong>{turnosConfirmados[0].partida}</strong>
                    </div>
                    <div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#166534",
                          display: "block",
                        }}
                      >
                        HORARIO RECOMENDADO
                      </span>
                      <span>
                        Presentarse <strong>10 minutos antes</strong> con DNI
                        físico. Tolerancia de espera: <strong>10 minutos</strong>.
                      </span>
                    </div>
                    <div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#166534",
                          display: "block",
                        }}
                      >
                        RESERVAS
                      </span>
                      <span>
                        {turnosConfirmados[0].acompanante
                          ? "Titular + Acompañante asignado"
                          : "1 Asiento reservado"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* BANNER NOTIFICACIÓN DE TURNO RECHAZADO CON EXPLICACIÓN Y MOTIVO */}
          {turnosRechazados.length > 0 && (
            <div
              style={{
                background: "#fef2f2",
                border: "2px solid #ef4444",
                borderRadius: 16,
                padding: "18px 20px",
                boxShadow: "0 6px 20px rgba(239, 68, 68, 0.12)",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                <span style={{ fontSize: 28, lineHeight: 1 }}>⚠️</span>
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 6,
                    }}
                  >
                    <strong
                      style={{
                        fontSize: 16,
                        color: "#991b1b",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      Notificación de Servicios Sociales: Turno No Asignado
                    </strong>
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        background: "#fecaca",
                        color: "#7f1d1d",
                        fontSize: 11,
                        fontWeight: 800,
                      }}
                    >
                      {turnosRechazados.length === 1
                        ? "1 Solicitud observada"
                        : `${turnosRechazados.length} Solicitudes`}
                    </span>
                  </div>
                  <p
                    style={{
                      margin: "0 0 10px",
                      fontSize: 14,
                      color: "#7f1d1d",
                      lineHeight: 1.5,
                    }}
                  >
                    Estimado/a <strong>{usuario.nombre}</strong>: Le comunicamos
                    que su solicitud de traslado con destino a{" "}
                    <strong>{turnosRechazados[0].destino}</strong> programada para el{" "}
                    <strong>{turnosRechazados[0].fecha || "Hoy"}</strong> ({turnosRechazados[0].horaSalida} hs)
                    no ha podido ser confirmada en esta oportunidad debido al
                    siguiente motivo administrativo:
                  </p>

                  <div
                    style={{
                      background: "#ffffff",
                      border: "1.5px solid #fca5a5",
                      borderRadius: 12,
                      padding: "12px 16px",
                      marginBottom: 12,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#991b1b",
                        display: "block",
                        marginBottom: 4,
                      }}
                    >
                      MOTIVO INFORMADO POR LA ADMINISTRACIÓN:
                    </span>
                    <strong style={{ fontSize: 14, color: "#1e293b" }}>
                      "{turnosRechazados[0].motivoRechazo ||
                        "Capacidad de asientos de la unidad completada o reprogramación operativa de la guardia médica."}"
                    </strong>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <p style={{ margin: 0, fontSize: 13, color: "#7f1d1d" }}>
                      Lamentamos los inconvenientes. Para coordinar una nueva fecha u horario, lo invitamos a gestionar un nuevo traslado:
                    </p>
                    <Link
                      href="/viajes"
                      style={{
                        padding: "8px 14px",
                        borderRadius: 8,
                        background: "#dc2626",
                        color: "#ffffff",
                        fontWeight: 800,
                        fontSize: 12,
                        textDecoration: "none",
                      }}
                    >
                      Solicitar Nueva Fecha →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Solapas de navegación de Mis Turnos */}
          <div className="mt-traslados-tabs">
            <button
              type="button"
              className="chip-btn"
              onClick={() => setSolapaActiva("CONFIRMADOS")}
              style={{
                padding: "14px 16px",
                borderRadius: 14,
                border:
                  solapaActiva === "CONFIRMADOS"
                    ? "2px solid #1e7e45"
                    : "1px solid #dce8df",
                background:
                  solapaActiva === "CONFIRMADOS" ? "#f0fdf4" : "#ffffff",
                color: "#184e2c",
                fontWeight: 800,
                fontSize: 14,
                cursor: "pointer",
                textAlign: "left",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span>✅ Confirmados</span>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "#bbf7d0",
                  color: "#166534",
                  fontSize: 13,
                }}
              >
                {turnosConfirmados.length}
              </span>
            </button>

            <button
              type="button"
              className="chip-btn"
              onClick={() => setSolapaActiva("PENDIENTES")}
              style={{
                padding: "14px 16px",
                borderRadius: 14,
                border:
                  solapaActiva === "PENDIENTES"
                    ? "2px solid #ca8a04"
                    : "1px solid #dce8df",
                background:
                  solapaActiva === "PENDIENTES" ? "#fefce8" : "#ffffff",
                color: "#184e2c",
                fontWeight: 800,
                fontSize: 14,
                cursor: "pointer",
                textAlign: "left",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span>⏳ En Evaluación</span>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "#fef08a",
                  color: "#854d0e",
                  fontSize: 13,
                }}
              >
                {turnosPendientes.length}
              </span>
            </button>

            <button
              type="button"
              className="chip-btn"
              onClick={() => setSolapaActiva("RECHAZADOS")}
              style={{
                padding: "14px 16px",
                borderRadius: 14,
                border:
                  solapaActiva === "RECHAZADOS"
                    ? "2px solid #dc2626"
                    : "1px solid #dce8df",
                background:
                  solapaActiva === "RECHAZADOS" ? "#fef2f2" : "#ffffff",
                color: "#991b1b",
                fontWeight: 800,
                fontSize: 14,
                cursor: "pointer",
                textAlign: "left",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span>❌ No Aprobados</span>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "#fecaca",
                  color: "#991b1b",
                  fontSize: 13,
                }}
              >
                {turnosRechazados.length}
              </span>
            </button>
          </div>

          {/* Listado de tarjetas según la solapa elegida */}
          {listaVisible.length === 0 ? (
            <div
              className="section-fade"
              style={{
                background: "#ffffff",
                borderRadius: 18,
                border: "1.5px dashed #bdd5c4",
                padding: "36px 24px",
                textAlign: "center",
                color: "#527961",
              }}
            >
              <strong
                style={{
                  display: "block",
                  fontSize: 17,
                  color: "#184e2c",
                  marginBottom: 6,
                }}
              >
                {solapaActiva === "CONFIRMADOS" &&
                  "Todavía no tenés turnos confirmados."}
                {solapaActiva === "PENDIENTES" &&
                  "No tenés turnos pendientes de evaluación."}
                {solapaActiva === "RECHAZADOS" &&
                  "No tenés solicitudes rechazadas recientes."}
              </strong>
              <span style={{ fontSize: 14 }}>
                {solapaActiva === "RECHAZADOS" ? (
                  "Las solicitudes no aprobadas con más de 15 días o descartadas se archivan automáticamente para mantener limpia tu pantalla."
                ) : (
                  "Podés anotarte en un nuevo traslado desde la sección Solicitar Viaje."
                )}
              </span>

              {solapaActiva === "RECHAZADOS" && descartadosRechazados.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem("cez_turnos_rechazados_descartados");
                      setDescartadosRechazados([]);
                    }}
                    style={{
                      padding: "6px 14px",
                      borderRadius: 8,
                      border: "1.5px solid #cbd5e1",
                      background: "#f8fafc",
                      color: "#475569",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                    }}
                  >
                    ↺ Ver avisos descartados ({descartadosRechazados.length})
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div
              className="section-fade scroll-reveal-stagger"
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                gap: 18,
              }}
            >
              {listaVisible.map((orden) => {
                const viaje = obtenerViaje(orden.viajeDiarioId);
                const tr = obtenerTransporte(viaje?.transporteId);
                const pasado = esTurnoPasado(orden, viaje);

                return (
                  <div
                    key={orden.id}
                    className="interactive-card scroll-reveal"
                    style={{
                      background: "#ffffff",
                      borderRadius: 18,
                      border: "1.5px solid #dce8df",
                      padding: 20,
                      boxShadow: "0 8px 22px rgba(24, 78, 44, 0.05)",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: 14,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 12,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            color: "#527961",
                          }}
                        >
                          ORDEN #{orden.id} · {orden.fecha || "Hoy"}
                        </span>

                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "4px 10px",
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 800,
                            background: pasado
                              ? "#e2e8f0"
                              : orden.estado === "ACEPTADA"
                                ? "#dcfce7"
                                : orden.estado === "RECHAZADA"
                                  ? "#fee2e2"
                                  : "#fef9c3",
                            color: pasado
                              ? "#475569"
                              : orden.estado === "ACEPTADA"
                                ? "#166534"
                                : orden.estado === "RECHAZADA"
                                  ? "#991b1b"
                                  : "#854d0e",
                          }}
                        >
                          {!pasado && orden.estado === "PENDIENTE" && SpinnerAmarillo}
                          <span>
                            {pasado
                              ? "YA PASÓ"
                              : orden.estado === "ACEPTADA"
                                ? "CONFIRMADO"
                                : orden.estado === "RECHAZADA"
                                  ? "RECHAZADO"
                                  : "PENDIENTE DE CONFIRMACIÓN"}
                          </span>
                        </span>
                      </div>

                      <div
                        style={{
                          background: "#f4f8f5",
                          borderRadius: 12,
                          padding: "12px 14px",
                          border: "1px solid #dce8df",
                          marginBottom: 12,
                        }}
                      >
                        <div style={{ marginBottom: 8 }}>
                          <span
                            style={{
                              display: "block",
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#527961",
                            }}
                          >
                            PUNTO DE SALIDA
                          </span>
                          <strong style={{ fontSize: 15, color: "#184e2c" }}>
                            {formatearPuntoPartida(orden.partida)}
                          </strong>
                          {orden.direccionRetiro && (
                            <div
                              style={{
                                marginTop: 4,
                                fontSize: 12,
                                color: "#166534",
                                fontWeight: 700,
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                              }}
                            >
                              <span>🏡 Retiro en domicilio:</span>
                              <span style={{ color: "#0f172a" }}>{orden.direccionRetiro}</span>
                            </div>
                          )}
                        </div>
                        <div
                          style={{
                            borderTop: "1px dashed #cbdcd0",
                            paddingTop: 8,
                          }}
                        >
                          <span
                            style={{
                              display: "block",
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#527961",
                            }}
                          >
                            DESTINO
                          </span>
                          <strong style={{ fontSize: 16, color: "#1e7e45" }}>
                            {orden.destino}
                          </strong>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 5,
                          fontSize: 13,
                          color: "#334155",
                        }}
                      >
                        <div>
                          <strong>
                            {orden.esParaFamiliar
                              ? `Pasajero (Familiar${orden.parentescoFamiliar ? ` · ${orden.parentescoFamiliar}` : ""}):`
                              : "Pasajero:"}
                          </strong>{" "}
                          {orden.nombre} (DNI {orden.dni})
                          {orden.esParaFamiliar && (
                            <span
                              style={{
                                marginLeft: 8,
                                padding: "2px 8px",
                                borderRadius: 999,
                                background: "#ede9fe",
                                border: "1px solid #c4b5fd",
                                color: "#5b21b6",
                                fontSize: 11,
                                fontWeight: 800,
                                display: "inline-block",
                              }}
                            >
                              👨‍👩‍👧 Solicitado para familiar
                            </span>
                          )}
                        </div>
                        <div>
                          <strong>Motivo / Servicio:</strong> {orden.motivo}
                        </div>
                        <div>
                          <strong>Horario de Salida:</strong>{" "}
                          {orden.horaSalida} hs
                          {viaje ? ` · Regreso: ${viaje.horaVuelta} hs` : ""}
                        </div>
                        <div>
                          <strong>Vehículo asignado:</strong>{" "}
                          {tr ? tr.tipo : "A confirmar por administración"}
                        </div>
                        <div>
                          <strong>Lugares reservados:</strong>{" "}
                          <span style={{ color: orden.acompanante ? "#15803d" : "#0f172a", fontWeight: 700 }}>
                            {orden.acompanante ? "👥 2 Lugares (con acompañante)" : "👤 1 Lugar"}
                          </span>
                        </div>
                      </div>

                      {/* EXPLICACIÓN FORMAL DE ESTADO (ACEPTADO, RECHAZADO, PENDIENTE) */}
                      {!pasado && orden.estado === "ACEPTADA" && (
                        <div
                          style={{
                            background: "#f0fdf4",
                            border: "1px solid #86efac",
                            borderRadius: 10,
                            padding: "10px 12px",
                            marginTop: 12,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              marginBottom: 4,
                            }}
                          >
                            <span style={{ fontSize: 13 }}>✅</span>
                            <strong style={{ fontSize: 12, color: "#166534" }}>
                              TURNO ACEPTADO Y CONFIRMADO
                            </strong>
                          </div>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 12,
                              color: "#14532d",
                              lineHeight: 1.4,
                            }}
                          >
                            Su solicitud fue admitida por Servicios Sociales. Por favor presentarse con DNI en el punto acordado ({formatearPuntoPartida(orden.partida)}). El vehículo cuenta con una tolerancia de espera máxima de 10 minutos.
                          </p>
                        </div>
                      )}

                      {!pasado && orden.estado === "RECHAZADA" && (
                        <div
                          style={{
                            background: "#fef2f2",
                            border: "1px solid #fca5a5",
                            borderRadius: 10,
                            padding: "10px 12px",
                            marginTop: 12,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              marginBottom: 4,
                            }}
                          >
                            <span style={{ fontSize: 13 }}>❌</span>
                            <strong style={{ fontSize: 12, color: "#991b1b" }}>
                              SOLICITUD NO CONFIRMADA
                            </strong>
                          </div>
                          <p
                            style={{
                              margin: "0 0 6px",
                              fontSize: 12,
                              color: "#7f1d1d",
                              lineHeight: 1.4,
                            }}
                          >
                            <strong>Motivo informado:</strong> "
                            {orden.motivoRechazo ||
                              "Capacidad de asientos de la unidad completada o reprogramación asistencial."}
                            "
                          </p>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: 10,
                              marginTop: 10,
                            }}
                          >
                            <Link
                              href="/viajes"
                              style={{
                                display: "inline-block",
                                fontSize: 12,
                                fontWeight: 800,
                                color: "#dc2626",
                                textDecoration: "underline",
                              }}
                            >
                              Solicitar nuevo turno para otra fecha →
                            </Link>
                            <button
                              type="button"
                              onClick={() => descartarTurnoRechazado(orden.id)}
                              style={{
                                padding: "4px 10px",
                                borderRadius: 7,
                                border: "1px solid #fca5a5",
                                background: "#ffffff",
                                color: "#b91c1c",
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                transition: "all 0.15s ease",
                              }}
                              title="Ocultar esta notificación de mi lista"
                            >
                              <span>✕</span>
                              <span>Descartar aviso</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {!pasado && orden.estado === "PENDIENTE" && (
                        <div
                          style={{
                            background: "#fefce8",
                            border: "1px solid #fde047",
                            borderRadius: 10,
                            padding: "10px 12px",
                            marginTop: 12,
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              marginBottom: 4,
                            }}
                          >
                            <span style={{ fontSize: 13 }}>⏳</span>
                            <strong style={{ fontSize: 12, color: "#854d0e" }}>
                              EN EVALUACIÓN ADMINISTRATIVA
                            </strong>
                          </div>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 12,
                              color: "#713f12",
                              lineHeight: 1.4,
                            }}
                          >
                            Su solicitud está siendo evaluada por el equipo de guardia de la Cooperativa. Se le notificará formalmente aquí y por correo electrónico cuando sea procesada.
                          </p>
                        </div>
                      )}
                    </div>

                    {viaje && (
                      <button
                        type="button"
                        onClick={() => setViajeMapaModal(viaje)}
                        style={{
                          width: "100%",
                          padding: "10px 14px",
                          borderRadius: 10,
                          border: "1.5px solid #1e7e45",
                          background: "#ffffff",
                          color: "#184e2c",
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: "pointer",
                        }}
                      >
                        🗺️ Ver ruta proyectada
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </main>
  );
}
