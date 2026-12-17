"use client";

import React, { useEffect, useMemo, useState } from "react";
import LoaderEspera from "./loader-espera";
import ModalEstadoSolicitud from "./modal-estado-solicitud";

interface ReservaMedicaAdmin {
  id: number;
  tipo: string;
  idMedico: number;
  nombreMedico?: string;
  fecha: string;
  hora: string;
  nombrePaciente: string;
  nroUsuarioPaciente?: string;
  dniPaciente?: string;
  telefonoPaciente?: string;
  emailPaciente?: string;
  ordenMedica?: string;
  motivoRechazo?: string;
  estado: string;
  esParaFamiliar?: boolean;
  parentescoFamiliar?: string;
  solicitanteNombre?: string;
  solicitanteDni?: string;
  solicitanteNroUsuario?: string;
  solicitanteEmail?: string;
  createdAt?: string;
}

interface MedicoAdminItem {
  id: number;
  tipoMedico: string;
  nombre: string;
  horario?: string;
  foto?: string;
}

const ESPECIALIDADES_ADMIN = [
  { key: "Enfermeria", label: "Enfermería", accent: "#6FA395", deep: "#4B7A6E", soft: "#EAF3F0" },
  { key: "Oftalmologia", label: "Oftalmología", accent: "#6F9AB8", deep: "#4C738F", soft: "#ECF2F7" },
  { key: "Nutricion", label: "Nutrición", accent: "#8FA86C", deep: "#657B48", soft: "#F1F5EA" },
  { key: "Kinesiología", label: "Kinesiología", accent: "#6BA3A1", deep: "#487B79", soft: "#EAF4F4" },
  { key: "Psicologia", label: "Psicología", accent: "#9B83AE", deep: "#725C85", soft: "#F3EFF7" },
  { key: "Fonoaudiología", label: "Fonoaudiología", accent: "#C7986E", deep: "#9C714A", soft: "#F8F2EB" },
  { key: "Odontología", label: "Odontología", accent: "#74A4C0", deep: "#4E7C98", soft: "#EDF4F8" },
] as const;

function obtenerPaletaEspecialidad(tipo: string) {
  return (
    ESPECIALIDADES_ADMIN.find((e) => e.key === tipo) || {
      key: tipo,
      label: tipo,
      accent: "#6F9AB8",
      deep: "#4C738F",
      soft: "#ECF2F7",
    }
  );
}

function obtenerFechaHoyIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatearFechaCorta(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  return `${dias[dt.getDay()]} ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

function resumirEmail(emailResult: any): string {
  if (!emailResult) return "";
  if (emailResult.ok && !emailResult.simulado && emailResult.destino) {
    return ` Notificación enviada por Gmail a ${emailResult.destino}.`;
  }
  if (emailResult.ok && emailResult.simulado && emailResult.destino) {
    return ` Aviso registrado para ${emailResult.destino} (envío simulado en consola: falta configurar GMAIL_USER / GMAIL_APP_PASSWORD en .env).`;
  }
  if (emailResult.error === "Sin email registrado") {
    return " El paciente no tiene un correo registrado para enviar aviso por Gmail.";
  }
  return emailResult.error ? ` (No se pudo enviar el correo: ${emailResult.error})` : "";
}

export default function AdminTurnosMedicos() {
  const hoyIso = useMemo(() => obtenerFechaHoyIso(), []);

  const [cargando, setCargando] = useState(true);
  const [reservas, setReservas] = useState<ReservaMedicaAdmin[]>([]);
  const [medicos, setMedicos] = useState<MedicoAdminItem[]>([]);

  const [especialidadActiva, setEspecialidadActiva] = useState<string>("TODAS");
  const [filtroEstado, setFiltroEstado] = useState<"TODOS" | "EN_REVISION" | "APROBADO" | "RECHAZADO">("EN_REVISION");
  const [filtroFecha, setFiltroFecha] = useState<"TODAS" | "HOY" | "PROXIMOS">("TODAS");
  const [busqueda, setBusqueda] = useState("");

  const [procesandoId, setProcesandoId] = useState<number | null>(null);
  const [infoModal, setInfoModal] = useState<ReservaMedicaAdmin | null>(null);
  const [rechazoModal, setRechazoModal] = useState<ReservaMedicaAdmin | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");

  // Modal de reasignación a otro especialista de la misma rama
  const [reasignarModal, setReasignarModal] = useState<ReservaMedicaAdmin | null>(null);
  const [nuevoMedicoId, setNuevoMedicoId] = useState<number>(0);
  const [nuevaFecha, setNuevaFecha] = useState("");
  const [nuevaHora, setNuevaHora] = useState("");
  const [motivoReasignacion, setMotivoReasignacion] = useState("");

  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);

  async function cargar() {
    setCargando(true);
    try {
      const res = await fetch("/api/admin/turnos-medicos", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setReservas(data.reservas || []);
        setMedicos(data.medicos || []);
      } else {
        setMensaje({ tipo: "err", texto: data.error || "No se pudieron cargar los turnos médicos." });
      }
    } catch {
      setMensaje({ tipo: "err", texto: "Error de conexión al cargar los turnos médicos." });
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  async function cambiarEstado(id: number, action: "aprobar" | "rechazar", motivo?: string) {
    setProcesandoId(id);
    setMensaje(null);
    try {
      const res = await fetch("/api/admin/turnos-medicos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, motivoRechazo: motivo || "" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ tipo: "err", texto: data.error || "No se pudo actualizar el turno." });
        return;
      }
      setReservas(data.reservas || []);
      if (data.medicos) setMedicos(data.medicos);
      setRechazoModal(null);
      setMotivoRechazo("");
      const textoBase =
        action === "aprobar"
          ? "Turno médico aprobado correctamente."
          : "Turno médico rechazado y horario liberado.";
      setMensaje({
        tipo: "ok",
        texto: `${textoBase}${resumirEmail(data.emailResult)}`,
      });
    } catch {
      setMensaje({ tipo: "err", texto: "Error de conexión al actualizar el turno." });
    } finally {
      setProcesandoId(null);
    }
  }

  function abrirModalReasignar(r: ReservaMedicaAdmin) {
    const colegas = medicos.filter((m) => m.tipoMedico === r.tipo && m.id !== r.idMedico);
    setReasignarModal(r);
    setNuevoMedicoId(colegas[0]?.id || r.idMedico);
    setNuevaFecha(r.fecha);
    setNuevaHora(r.hora);
    setMotivoReasignacion("");
  }

  async function confirmarReasignacion(e: React.FormEvent) {
    e.preventDefault();
    if (!reasignarModal || !nuevoMedicoId) return;
    setProcesandoId(reasignarModal.id);
    setMensaje(null);
    try {
      const res = await fetch("/api/admin/turnos-medicos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: reasignarModal.id,
          action: "reasignar",
          nuevoIdMedico: nuevoMedicoId,
          nuevaFecha,
          nuevaHora,
          motivoReasignacion: motivoReasignacion.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ tipo: "err", texto: data.error || "No se pudo reasignar el turno." });
        return;
      }
      setReservas(data.reservas || []);
      if (data.medicos) setMedicos(data.medicos);
      setReasignarModal(null);
      setMensaje({
        tipo: "ok",
        texto: `Turno reasignado correctamente.${resumirEmail(data.emailResult)}`,
      });
    } catch {
      setMensaje({ tipo: "err", texto: "Error de conexión al reasignar el turno." });
    } finally {
      setProcesandoId(null);
    }
  }

  const reservasPorEspecialidad = useMemo(
    () =>
      especialidadActiva === "TODAS"
        ? reservas
        : reservas.filter((r) => r.tipo === especialidadActiva),
    [reservas, especialidadActiva]
  );

  const cantRevision = useMemo(
    () => reservasPorEspecialidad.filter((r) => r.estado === "EN_REVISION").length,
    [reservasPorEspecialidad]
  );
  const cantAprobados = useMemo(
    () => reservasPorEspecialidad.filter((r) => r.estado === "APROBADO" || r.estado === "CONFIRMADO").length,
    [reservasPorEspecialidad]
  );
  const cantRechazados = useMemo(
    () => reservasPorEspecialidad.filter((r) => r.estado === "RECHAZADO").length,
    [reservasPorEspecialidad]
  );

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return reservasPorEspecialidad.filter((r) => {
      if (filtroEstado === "APROBADO") {
        if (r.estado !== "APROBADO" && r.estado !== "CONFIRMADO") return false;
      } else if (filtroEstado !== "TODOS" && r.estado !== filtroEstado) {
        return false;
      }

      if (filtroFecha === "HOY" && r.fecha !== hoyIso) return false;
      if (filtroFecha === "PROXIMOS" && r.fecha < hoyIso) return false;

      if (q) {
        const texto = [
          r.nombrePaciente,
          r.dniPaciente,
          r.nroUsuarioPaciente,
          r.emailPaciente,
          r.nombreMedico,
          r.tipo,
          r.fecha,
          r.hora,
          r.solicitanteNombre,
          r.solicitanteDni,
          r.solicitanteNroUsuario,
          r.parentescoFamiliar,
          r.esParaFamiliar ? "familiar otra persona" : "",
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(q)) return false;
      }

      return true;
    });
  }, [reservasPorEspecialidad, filtroEstado, filtroFecha, busqueda, hoyIso]);

  const especialistasMismaRamaReasignar = useMemo(() => {
    if (!reasignarModal) return [];
    return medicos.filter((m) => m.tipoMedico === reasignarModal.tipo);
  }, [reasignarModal, medicos]);

  return (
    <section
      style={{
        background: "#ffffff",
        borderRadius: 22,
        border: "1px solid #d5e2ea",
        padding: "24px 22px",
        boxShadow: "0 10px 28px rgba(15, 45, 58, 0.05)",
      }}
    >
      {/* ENCABEZADO */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#0f2d3a" }}>
            Gestión de Turnos Médicos
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
            Revisá órdenes médicas, aprobá o rechazá con aviso automático por Gmail y reasigná a otro profesional de la misma rama.
          </p>
        </div>
        <button
          type="button"
          onClick={cargar}
          style={{
            padding: "9px 15px",
            borderRadius: 11,
            border: "1px solid #cbd5e1",
            background: "#f8fafc",
            color: "#1e293b",
            fontWeight: 800,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          ↻ Actualizar
        </button>
      </div>

      {/* TARJETAS RESUMEN CLICKEABLES (FILTRO POR ESTADO) */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 10,
          marginBottom: 18,
        }}
      >
        {[
          {
            key: "EN_REVISION" as const,
            label: "Pendientes de revisión",
            valor: cantRevision,
            accent: "#d97706",
            bg: "#fffbeb",
            border: "#fde68a",
          },
          {
            key: "APROBADO" as const,
            label: "Aprobados",
            valor: cantAprobados,
            accent: "#166534",
            bg: "#f0fdf4",
            border: "#bbf7d0",
          },
          {
            key: "RECHAZADO" as const,
            label: "Rechazados",
            valor: cantRechazados,
            accent: "#b91c1c",
            bg: "#fef2f2",
            border: "#fecaca",
          },
          {
            key: "TODOS" as const,
            label: "Total en rama",
            valor: reservasPorEspecialidad.length,
            accent: "#334155",
            bg: "#f8fafc",
            border: "#cbd5e1",
          },
        ].map((kpi) => {
          const active = filtroEstado === kpi.key;
          return (
            <button
              key={kpi.key}
              type="button"
              onClick={() => setFiltroEstado(kpi.key)}
              style={{
                textAlign: "left",
                padding: "13px 15px",
                borderRadius: 14,
                background: active ? kpi.bg : "#ffffff",
                border: active ? `2px solid ${kpi.accent}` : `1px solid ${kpi.border}`,
                cursor: "pointer",
                transition: "all 0.16s ease",
                boxShadow: active ? "0 6px 14px rgba(15, 23, 42, 0.06)" : "none",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b" }}>{kpi.label}</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: kpi.accent, lineHeight: 1.15, marginTop: 4 }}>
                {kpi.valor}
              </div>
            </button>
          );
        })}
      </div>

      {/* BARRA DE ESPECIALIDADES */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 7,
          marginBottom: 14,
          paddingBottom: 14,
          borderBottom: "1px solid #eef2f6",
        }}
      >
        <button
          type="button"
          onClick={() => setEspecialidadActiva("TODAS")}
          style={{
            padding: "7px 13px",
            borderRadius: 999,
            border: especialidadActiva === "TODAS" ? "1.5px solid #163A4A" : "1px solid #cbd5e1",
            background: especialidadActiva === "TODAS" ? "#163A4A" : "#ffffff",
            color: especialidadActiva === "TODAS" ? "#ffffff" : "#334155",
            fontWeight: 800,
            fontSize: 12.5,
            cursor: "pointer",
          }}
        >
          Todas ({reservas.length})
        </button>

        {ESPECIALIDADES_ADMIN.map((esp) => {
          const active = especialidadActiva === esp.key;
          const totalEsp = reservas.filter((r) => r.tipo === esp.key).length;
          const revEsp = reservas.filter((r) => r.tipo === esp.key && r.estado === "EN_REVISION").length;
          return (
            <button
              key={esp.key}
              type="button"
              onClick={() => setEspecialidadActiva(esp.key)}
              style={{
                padding: "7px 13px",
                borderRadius: 999,
                border: active ? `1.5px solid ${esp.deep}` : "1px solid #d5e2ea",
                background: active ? esp.accent : esp.soft,
                color: active ? "#ffffff" : esp.deep,
                fontWeight: 800,
                fontSize: 12.5,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span>{esp.label}</span>
              <span style={{ opacity: 0.85 }}>({totalEsp})</span>
              {revEsp > 0 && (
                <span
                  style={{
                    padding: "1px 6px",
                    borderRadius: 999,
                    background: active ? "rgba(255,255,255,0.28)" : "#FEF3C7",
                    color: active ? "#ffffff" : "#92400E",
                    fontSize: 10.5,
                    fontWeight: 900,
                  }}
                >
                  {revEsp}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* BUSCADOR + FILTRO DE FECHA */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por paciente, DNI, N° de usuario, email o profesional..."
          style={{
            flex: "1 1 260px",
            padding: "10px 14px",
            borderRadius: 11,
            border: "1px solid #cbd5e1",
            background: "#f8fafc",
            fontSize: 13.5,
            color: "#0f172a",
            outline: "none",
          }}
        />

        <div style={{ display: "inline-flex", gap: 6, flexWrap: "wrap" }}>
          {[
            { key: "TODAS" as const, label: "Todas las fechas" },
            { key: "HOY" as const, label: "Hoy" },
            { key: "PROXIMOS" as const, label: "Próximos" },
          ].map((f) => {
            const active = filtroFecha === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFiltroFecha(f.key)}
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: active ? "1.5px solid #4C738F" : "1px solid #cbd5e1",
                  background: active ? "#ECF2F7" : "#ffffff",
                  color: active ? "#233E52" : "#475569",
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {mensaje && (
        <div
          style={{
            marginBottom: 16,
            padding: "12px 15px",
            borderRadius: 12,
            background: mensaje.tipo === "ok" ? "#f0fdf4" : "#fef2f2",
            border: `1px solid ${mensaje.tipo === "ok" ? "#bbf7d0" : "#fecaca"}`,
            color: mensaje.tipo === "ok" ? "#166534" : "#991b1b",
            fontSize: 13.5,
            fontWeight: 700,
            lineHeight: 1.45,
          }}
        >
          {mensaje.texto}
        </div>
      )}

      {/* LISTADO ORGANIZADO DE SOLICITUDES */}
      {cargando ? (
        <LoaderEspera texto="Cargando solicitudes de turnos médicos..." compacto />
      ) : filtradas.length === 0 ? (
        <div
          style={{
            padding: "32px 18px",
            borderRadius: 14,
            background: "#f8fafc",
            border: "1px dashed #cbd5e1",
            textAlign: "center",
            color: "#64748b",
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          No hay turnos médicos que coincidan con los filtros seleccionados.
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {filtradas.map((r) => {
            const pal = obtenerPaletaEspecialidad(r.tipo);
            const esRev = r.estado === "EN_REVISION";
            const esAprob = r.estado === "APROBADO" || r.estado === "CONFIRMADO";
            const badgeBg = esRev ? "#FEF3C7" : esAprob ? "#DCFCE7" : "#FEE2E2";
            const badgeColor = esRev ? "#92400E" : esAprob ? "#166534" : "#991B1B";
            const badgeText = esRev ? "EN REVISIÓN" : esAprob ? "APROBADO" : "RECHAZADO";
            const colegasDisponibles = medicos.filter((m) => m.tipoMedico === r.tipo).length > 1;

            return (
              <div
                key={r.id}
                style={{
                  borderRadius: 16,
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderLeft: `5px solid ${pal.accent}`,
                  padding: "16px 18px",
                  boxShadow: "0 3px 10px rgba(15, 23, 42, 0.035)",
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) auto",
                  gap: 14,
                  alignItems: "center",
                }}
              >
                {/* COLUMNA DE DATOS ESTRUCTURADA */}
                <div style={{ minWidth: 0 }}>
                  {/* FILA SUPERIOR: ESTADO + ESPECIALIDAD + FECHA/HORA */}
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        background: badgeBg,
                        color: badgeColor,
                        fontSize: 11,
                        fontWeight: 900,
                        letterSpacing: "0.3px",
                      }}
                    >
                      {badgeText}
                    </span>
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        background: pal.soft,
                        color: pal.deep,
                        fontSize: 11.5,
                        fontWeight: 800,
                      }}
                    >
                      {pal.label}
                    </span>
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        background: "#f1f5f9",
                        color: "#0f172a",
                        fontSize: 12,
                        fontWeight: 800,
                      }}
                    >
                      {formatearFechaCorta(r.fecha)} · {r.hora} hs
                    </span>
                    {r.esParaFamiliar && (
                      <span
                        style={{
                          padding: "3px 10px",
                          borderRadius: 999,
                          background: "#ede9fe",
                          border: "1px solid #c4b5fd",
                          color: "#5b21b6",
                          fontSize: 11,
                          fontWeight: 900,
                        }}
                      >
                        👨‍👩‍👧 SOLICITADO PARA UN FAMILIAR{r.parentescoFamiliar ? ` (${r.parentescoFamiliar})` : ""}
                      </span>
                    )}
                  </div>

                  {r.esParaFamiliar && (
                    <div
                      style={{
                        marginBottom: 10,
                        padding: "9px 12px",
                        borderRadius: 11,
                        background: "#f5f3ff",
                        border: "1.5px solid #c4b5fd",
                        color: "#4c1d95",
                        fontSize: 12.5,
                        lineHeight: 1.45,
                      }}
                    >
                      <div style={{ fontWeight: 900, marginBottom: 2 }}>
                        ⚠ Turno solicitado para otra persona (no para el usuario titular)
                      </div>
                      <div>
                        <strong>Solicitado por:</strong>{" "}
                        {r.solicitanteNombre || "Usuario registrado"}
                        {r.solicitanteDni ? ` · DNI ${r.solicitanteDni}` : ""}
                        {r.solicitanteNroUsuario ? ` · N° ${r.solicitanteNroUsuario}` : ""}
                        {r.solicitanteEmail ? ` · ${r.solicitanteEmail}` : ""}
                        {" — "}
                        <strong>Para su familiar ({r.parentescoFamiliar || "Familiar"}):</strong>{" "}
                        {r.nombrePaciente}
                      </div>
                    </div>
                  )}

                  {/* FILA CENTRAL: PACIENTE Y PROFESIONAL */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase" }}>
                        {r.esParaFamiliar
                          ? `Paciente (Familiar${r.parentescoFamiliar ? ` · ${r.parentescoFamiliar}` : ""})`
                          : "Paciente"}
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a" }}>
                        {r.nombrePaciente}
                      </div>
                      <div style={{ fontSize: 12.5, color: "#475569", marginTop: 2 }}>
                        {[
                          r.nroUsuarioPaciente ? `N° ${r.nroUsuarioPaciente}` : "",
                          r.dniPaciente ? `DNI ${r.dniPaciente}` : "",
                          r.telefonoPaciente ? `Tel ${r.telefonoPaciente}` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Sin datos adicionales"}
                      </div>
                      {r.emailPaciente && (
                        <div style={{ fontSize: 12, color: "#2563eb", marginTop: 2, fontWeight: 600 }}>
                          ✉ {r.emailPaciente}
                        </div>
                      )}
                    </div>

                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase" }}>
                        Profesional asignado
                      </div>
                      <div style={{ fontSize: 14.5, fontWeight: 800, color: pal.deep }}>
                        {r.nombreMedico || "Profesional"}
                      </div>
                      {r.ordenMedica && (
                        <div style={{ fontSize: 12, color: "#166534", marginTop: 3, fontWeight: 700 }}>
                          ✓ Orden médica adjunta
                        </div>
                      )}
                    </div>
                  </div>

                  {r.motivoRechazo && (
                    <div
                      style={{
                        marginTop: 8,
                        padding: "7px 11px",
                        borderRadius: 9,
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        color: "#991b1b",
                        fontSize: 12.5,
                        fontWeight: 600,
                      }}
                    >
                      <strong>Motivo rechazo:</strong> {r.motivoRechazo}
                    </div>
                  )}
                </div>

                {/* COLUMNA DE ACCIONES */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 7,
                    minWidth: 162,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setInfoModal(r)}
                    style={{
                      padding: "8px 13px",
                      borderRadius: 10,
                      border: "1px solid #9BBAD0",
                      background: "#ECF2F7",
                      color: "#233E52",
                      fontWeight: 800,
                      fontSize: 12.5,
                      cursor: "pointer",
                    }}
                  >
                    Ver info y orden
                  </button>

                  {r.estado !== "RECHAZADO" && (
                    <button
                      type="button"
                      disabled={procesandoId === r.id}
                      onClick={() => abrirModalReasignar(r)}
                      title={
                        colegasDisponibles
                          ? "Reasignar este turno a otro especialista de la misma rama"
                          : "Cambiar fecha/horario o reasignar profesional"
                      }
                      style={{
                        padding: "8px 13px",
                        borderRadius: 10,
                        border: `1px solid ${pal.accent}`,
                        background: "#ffffff",
                        color: pal.deep,
                        fontWeight: 800,
                        fontSize: 12.5,
                        cursor: "pointer",
                      }}
                    >
                      ⇄ Cambiar profesional
                    </button>
                  )}

                  {esRev && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                      <button
                        type="button"
                        disabled={procesandoId === r.id}
                        onClick={() => cambiarEstado(r.id, "aprobar")}
                        style={{
                          padding: "8px 10px",
                          borderRadius: 10,
                          border: "none",
                          background: "#166534",
                          color: "#ffffff",
                          fontWeight: 800,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        ✓ Aprobar
                      </button>

                      <button
                        type="button"
                        disabled={procesandoId === r.id}
                        onClick={() => {
                          setRechazoModal(r);
                          setMotivoRechazo("");
                        }}
                        style={{
                          padding: "8px 10px",
                          borderRadius: 10,
                          border: "1px solid #fecaca",
                          background: "#fef2f2",
                          color: "#b91c1c",
                          fontWeight: 800,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        ✕ Rechazar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL VER INFORMACIÓN COMPLETA DEL TURNO Y ORDEN MÉDICA */}
      {infoModal && (
        <div
          onClick={() => setInfoModal(null)}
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
              padding: 22,
              maxWidth: 620,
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
                <span
                  style={{
                    padding: "3px 10px",
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 900,
                    background:
                      infoModal.estado === "EN_REVISION"
                        ? "#FEF3C7"
                        : infoModal.estado === "APROBADO" || infoModal.estado === "CONFIRMADO"
                          ? "#DCFCE7"
                          : "#FEE2E2",
                    color:
                      infoModal.estado === "EN_REVISION"
                        ? "#92400E"
                        : infoModal.estado === "APROBADO" || infoModal.estado === "CONFIRMADO"
                          ? "#166534"
                          : "#991B1B",
                  }}
                >
                  {infoModal.estado === "EN_REVISION"
                    ? "EN REVISIÓN"
                    : infoModal.estado === "APROBADO" || infoModal.estado === "CONFIRMADO"
                      ? "APROBADO"
                      : "RECHAZADO"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  cursor: "pointer",
                  fontWeight: 800,
                  flexShrink: 0,
                }}
              >
                ✕
              </button>
            </div>

            {infoModal.esParaFamiliar && (
              <div
                style={{
                  marginBottom: 14,
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "#f5f3ff",
                  border: "1.5px solid #a78bfa",
                  color: "#4c1d95",
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                <div style={{ fontWeight: 900, marginBottom: 4 }}>
                  ⚠ Este usuario solicitó el turno para otra persona (no para sí mismo)
                </div>
                <div>
                  <strong>Usuario solicitante (cuenta titular):</strong>{" "}
                  {infoModal.solicitanteNombre || "Usuario registrado"}
                  {infoModal.solicitanteDni ? ` · DNI ${infoModal.solicitanteDni}` : ""}
                  {infoModal.solicitanteNroUsuario ? ` · N° ${infoModal.solicitanteNroUsuario}` : ""}
                  {infoModal.solicitanteEmail ? ` · ${infoModal.solicitanteEmail}` : ""}
                </div>
                <div>
                  <strong>Vínculo / Parentesco:</strong> {infoModal.parentescoFamiliar || "Familiar"}
                </div>
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                gap: 12,
                padding: "14px 16px",
                borderRadius: 14,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                marginBottom: 16,
                fontSize: 13.5,
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  {infoModal.esParaFamiliar ? "Paciente (Familiar)" : "Paciente"}
                </div>
                <div style={{ fontWeight: 800, color: "#0f172a", marginTop: 2 }}>
                  {infoModal.nombrePaciente || "—"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  N° de usuario
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {infoModal.nroUsuarioPaciente || "No informado"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  DNI
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {infoModal.dniPaciente || "No informado"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  Gmail / Correo
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2, wordBreak: "break-word" }}>
                  {infoModal.emailPaciente || "No registrado"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  Especialidad
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {infoModal.tipo}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  Profesional
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {infoModal.nombreMedico || "Profesional"}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  Fecha y horario
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {formatearFechaCorta(infoModal.fecha)} · {infoModal.hora} hs
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
                  Teléfono
                </div>
                <div style={{ fontWeight: 700, color: "#0f172a", marginTop: 2 }}>
                  {infoModal.telefonoPaciente || "No informado"}
                </div>
              </div>
            </div>

            {infoModal.motivoRechazo && (
              <div
                style={{
                  marginBottom: 14,
                  padding: "10px 14px",
                  borderRadius: 12,
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <strong>Motivo de rechazo:</strong> {infoModal.motivoRechazo}
              </div>
            )}

            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#475569", marginBottom: 8 }}>
                Orden médica adjunta
              </div>
              {infoModal.ordenMedica ? (
                <img
                  src={infoModal.ordenMedica}
                  alt={`Orden médica de ${infoModal.nombrePaciente}`}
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

            <div style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 8, marginTop: 16 }}>
              {infoModal.estado !== "RECHAZADO" && (
                <button
                  type="button"
                  onClick={() => {
                    const item = infoModal;
                    setInfoModal(null);
                    abrirModalReasignar(item);
                  }}
                  style={{
                    padding: "9px 14px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    color: "#1e293b",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  ⇄ Cambiar profesional
                </button>
              )}

              {infoModal.estado === "EN_REVISION" && (
                <>
                  <button
                    type="button"
                    disabled={procesandoId === infoModal.id}
                    onClick={() => {
                      const item = infoModal;
                      setInfoModal(null);
                      setRechazoModal(item);
                      setMotivoRechazo("");
                    }}
                    style={{
                      padding: "9px 15px",
                      borderRadius: 10,
                      border: "1px solid #fecaca",
                      background: "#fef2f2",
                      color: "#b91c1c",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    ✕ Rechazar
                  </button>
                  <button
                    type="button"
                    disabled={procesandoId === infoModal.id}
                    onClick={async () => {
                      const id = infoModal.id;
                      setInfoModal(null);
                      await cambiarEstado(id, "aprobar");
                    }}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "none",
                      background: "#166534",
                      color: "#ffffff",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    ✓ Aprobar y avisar por Gmail
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL REASIGNAR A OTRO PROFESIONAL DE LA MISMA RAMA */}
      {reasignarModal && (
        <div
          onClick={() => setReasignarModal(null)}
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
          <form
            onSubmit={confirmarReasignacion}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#ffffff",
              borderRadius: 20,
              padding: 22,
              maxWidth: 480,
              width: "100%",
              boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
            }}
          >
            <h3 style={{ margin: "0 0 6px", fontSize: 17.5, fontWeight: 800, color: "#0f2d3a" }}>
              Cambiar profesional ({reasignarModal.tipo})
            </h3>
            <p style={{ margin: "0 0 14px", fontSize: 13.5, color: "#475569", lineHeight: 1.45 }}>
              Paciente: <strong>{reasignarModal.nombrePaciente}</strong> · Actual:{" "}
              <strong>{reasignarModal.nombreMedico || "Profesional"}</strong>. Al guardar se le avisará al paciente por Gmail.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                  Nuevo profesional (misma especialidad)
                </label>
                <select
                  value={nuevoMedicoId}
                  onChange={(e) => setNuevoMedicoId(Number(e.target.value))}
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 14,
                    background: "#ffffff",
                  }}
                >
                  {especialistasMismaRamaReasignar.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nombre}
                      {m.id === reasignarModal.idMedico ? " (actual)" : ""}
                      {m.horario ? ` · ${m.horario}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={nuevaFecha}
                    onChange={(e) => setNuevaFecha(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "9px 11px",
                      borderRadius: 10,
                      border: "1px solid #cbd5e1",
                      fontSize: 13.5,
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    Horario
                  </label>
                  <input
                    type="time"
                    value={nuevaHora}
                    onChange={(e) => setNuevaHora(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "9px 11px",
                      borderRadius: 10,
                      border: "1px solid #cbd5e1",
                      fontSize: 13.5,
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                  Observación para el paciente (opcional, se envía por Gmail)
                </label>
                <textarea
                  rows={2}
                  value={motivoReasignacion}
                  onChange={(e) => setMotivoReasignacion(e.target.value)}
                  placeholder="Ej. Reasignado por reorganización de agenda del profesional..."
                  style={{
                    width: "100%",
                    padding: "9px 11px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    fontSize: 13.5,
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setReasignarModal(null)}
                style={{
                  padding: "9px 14px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={procesandoId === reasignarModal.id}
                style={{
                  padding: "9px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "#163A4A",
                  color: "#ffffff",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {procesandoId === reasignarModal.id ? "Guardando..." : "Guardar y avisar por Gmail"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL MOTIVO DE RECHAZO */}
      {rechazoModal && (
        <div
          onClick={() => setRechazoModal(null)}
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
              padding: 22,
              maxWidth: 460,
              width: "100%",
              boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: 17, fontWeight: 800, color: "#991b1b" }}>
              Rechazar turno de {rechazoModal.nombrePaciente}
            </h3>
            <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "#475569" }}>
              Al rechazar, el horario quedará liberado y se enviará un correo por Gmail al paciente indicando el motivo.
            </p>
            <textarea
              rows={3}
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              placeholder="Ej. La orden médica no es legible o está vencida..."
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 12,
                border: "1px solid #cbd5e1",
                fontSize: 13.5,
                marginBottom: 14,
              }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                onClick={() => setRechazoModal(null)}
                style={{
                  padding: "9px 14px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={procesandoId === rechazoModal.id}
                onClick={() => cambiarEstado(rechazoModal.id, "rechazar", motivoRechazo)}
                style={{
                  padding: "9px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "#b91c1c",
                  color: "#ffffff",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                Confirmar rechazo y avisar por Gmail
              </button>
            </div>
          </div>
        </div>
      )}
      <ModalEstadoSolicitud
        cargando={procesandoId !== null}
        textoCarga="Procesando solicitud médica..."
        subtextoCarga="Actualizando el estado del turno y enviando el aviso correspondiente."
        accent="#4C738F"
        deep="#163A4A"
      />
    </section>
  );
}
