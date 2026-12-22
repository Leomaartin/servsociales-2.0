"use client";

import React, { useEffect, useMemo, useState } from "react";
import LoaderEspera from "./loader-espera";
import ModalEstadoSolicitud from "./modal-estado-solicitud";

interface ElementoAdmin {
  id: number;
  nombre: string;
  categoria: string;
  descripcion: string;
  stockTotal: number;
  prestados?: number;
  disponibles?: number;
  activo: boolean;
}

interface SolicitudOrtoAdmin {
  id: number;
  elementoId: number;
  elementoNombre: string;
  usuarioId?: number | null;
  nombrePaciente: string;
  nroUsuarioPaciente: string;
  dniPaciente: string;
  telefonoPaciente: string;
  domicilioPaciente: string;
  ordenMedica: string;
  observaciones: string;
  estado: "EN_REVISION" | "APROBADO" | "ENTREGADO" | "DEVUELTO" | "RECHAZADO";
  motivoRechazo: string;
  fechaEntrega: string;
  fechaDevolucionPactada: string;
  fechaDevolucionReal: string;
  notasAdmin: string;
  esParaFamiliar: boolean;
  parentescoFamiliar: string;
  solicitanteNombre: string;
  solicitanteDni: string;
  solicitanteNroUsuario: string;
  solicitanteEmail: string;
  emailContacto?: string;
  createdAt?: string;
}

const CATEGORIAS_ORTO = [
  "Movilidad",
  "Apoyo y marcha",
  "Internación domiciliaria",
  "Inmovilización",
  "Asistencia diaria",
  "Otros",
];

function hoyIsoLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function sumarDias(iso: string, dias: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + dias);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function imprimirComprobantePrestamo(s: SolicitudOrtoAdmin) {
  const win = window.open("", "_blank", "width=820,height=920");
  if (!win) return;
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Comprobante de Préstamo #${s.id} — Banco Ortopédico CEZ</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #1e3a8a; padding-bottom: 14px; margin-bottom: 20px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; background: #eff6ff; border: 1px solid #bfdbfe; color: #1d4ed8; font-weight: 800; font-size: 12px; }
    .box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    .fam { background: #f5f3ff; border: 1.5px solid #a78bfa; color: #4c1d95; border-radius: 10px; padding: 12px 14px; margin-bottom: 16px; font-size: 13px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; font-size: 13.5px; }
    .lbl { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 800; display: block; }
    .val { font-weight: 700; color: #0f172a; }
    .terms { font-size: 12px; color: #334155; border: 1px dashed #94a3b8; border-radius: 10px; padding: 12px 14px; margin: 18px 0 36px; }
    .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 48px; text-align: center; font-size: 12.5px; }
    .linea { border-top: 1.5px solid #334155; padding-top: 6px; font-weight: 700; }
    @media print { button { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h2 style="margin:0;color:#1e3a8a;">BANCO ORTOPÉDICO — SERVICIOS SOCIALES CEZ</h2>
      <div style="font-size:13px;color:#475569;">Comprobante y Compromiso de Préstamo de Elemento Ortopédico</div>
    </div>
    <span class="badge">PRÉSTAMO #${s.id} · ${escapeHtml(s.estado)}</span>
  </div>

  ${
    s.esParaFamiliar
      ? `<div class="fam">
          <strong>⚠ Solicitado para un familiar (no para el titular):</strong>
          Solicitado por <strong>${escapeHtml(s.solicitanteNombre || "Usuario registrado")}</strong>${
            s.solicitanteDni ? ` (DNI ${escapeHtml(s.solicitanteDni)})` : ""
          }${s.solicitanteNroUsuario ? ` · Socio N° ${escapeHtml(s.solicitanteNroUsuario)}` : ""}
          para su familiar (<strong>${escapeHtml(s.parentescoFamiliar || "Familiar")}</strong>).
        </div>`
      : ""
  }

  <div class="box">
    <div class="grid">
      <div><span class="lbl">Elemento en préstamo</span><span class="val">${escapeHtml(s.elementoNombre)}</span></div>
      <div><span class="lbl">Estado</span><span class="val">${escapeHtml(s.estado)}</span></div>
      <div><span class="lbl">Beneficiario / Paciente</span><span class="val">${escapeHtml(s.nombrePaciente)}</span></div>
      <div><span class="lbl">DNI</span><span class="val">${escapeHtml(s.dniPaciente)}</span></div>
      <div><span class="lbl">N° de Socio / Usuario</span><span class="val">${escapeHtml(s.nroUsuarioPaciente)}</span></div>
      <div><span class="lbl">Teléfono</span><span class="val">${escapeHtml(s.telefonoPaciente)}</span></div>
      <div><span class="lbl">Domicilio</span><span class="val">${escapeHtml(s.domicilioPaciente || "No informado")}</span></div>
      <div><span class="lbl">Fecha de entrega</span><span class="val">${escapeHtml(s.fechaEntrega || "Pendiente de retiro")}</span></div>
      <div><span class="lbl">Fecha pactada de devolución</span><span class="val">${escapeHtml(s.fechaDevolucionPactada || "A definir en sede")}</span></div>
      <div><span class="lbl">Devolución real</span><span class="val">${escapeHtml(s.fechaDevolucionReal || "—")}</span></div>
    </div>
  </div>

  ${s.observaciones ? `<div class="box"><span class="lbl">Observaciones del solicitante</span><div class="val">${escapeHtml(s.observaciones)}</div></div>` : ""}
  ${s.notasAdmin ? `<div class="box"><span class="lbl">Notas de Administración</span><div class="val">${escapeHtml(s.notasAdmin)}</div></div>` : ""}

  <div class="terms">
    <strong>Compromiso de cuidado y devolución:</strong> El/la firmante declara recibir el elemento ortopédico detallado en buen estado de conservación y funcionamiento, comprometiéndose a utilizarlo exclusivamente para el beneficiario indicado y a devolverlo en la sede de Servicios Sociales en la fecha pactada (o solicitar su renovación previa evaluación).
  </div>

  <div class="firmas">
    <div><div class="linea">Firma y aclaración del Socio / Retirante</div><div>DNI: _______________________</div></div>
    <div><div class="linea">Firma y sello — Servicios Sociales CEZ</div><div>Fecha: ____ / ____ / ________</div></div>
  </div>

  <div style="text-align:center;margin-top:26px;">
    <button onclick="window.print()" style="padding:10px 22px;border-radius:10px;border:none;background:#1d4ed8;color:#fff;font-weight:800;cursor:pointer;">🖨 Imprimir comprobante</button>
  </div>
</body>
</html>`;
  win.document.write(html);
  win.document.close();
}

export default function AdminBancoOrtopedico() {
  const hoyIso = useMemo(() => hoyIsoLocal(), []);

  const [cargando, setCargando] = useState(true);
  const [pestana, setPestana] = useState<"SOLICITUDES" | "INVENTARIO">("SOLICITUDES");
  const [solicitudes, setSolicitudes] = useState<SolicitudOrtoAdmin[]>([]);
  const [elementos, setElementos] = useState<ElementoAdmin[]>([]);

  const [filtroEstado, setFiltroEstado] = useState<
    "TODOS" | "EN_REVISION" | "APROBADO" | "ENTREGADO" | "VENCIDOS" | "DEVUELTO" | "RECHAZADO"
  >("EN_REVISION");
  const [busqueda, setBusqueda] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);

  // Modales
  const [verOrdenModal, setVerOrdenModal] = useState<SolicitudOrtoAdmin | null>(null);
  const [rechazoModal, setRechazoModal] = useState<SolicitudOrtoAdmin | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [entregaModal, setEntregaModal] = useState<SolicitudOrtoAdmin | null>(null);
  const [fechaEntregaForm, setFechaEntregaForm] = useState(hoyIso);
  const [fechaDevPactadaForm, setFechaDevPactadaForm] = useState(sumarDias(hoyIso, 30));
  const [notasAdminForm, setNotasAdminForm] = useState("");

  // Form nuevo elemento inventario
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevaCategoria, setNuevaCategoria] = useState("Movilidad");
  const [nuevaDesc, setNuevaDesc] = useState("");
  const [nuevoStock, setNuevoStock] = useState(2);

  async function cargar() {
    setCargando(true);
    try {
      const res = await fetch("/api/admin/banco-ortopedico", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setSolicitudes(data.solicitudes || []);
        setElementos(data.elementos || []);
      } else {
        setMensaje({ tipo: "err", texto: data.error || "No se pudo cargar Banco Ortopédico." });
      }
    } catch {
      setMensaje({ tipo: "err", texto: "Error de conexión al cargar Banco Ortopédico." });
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  async function ejecutarAccion(payload: Record<string, any>, okMsg: string) {
    setProcesando(true);
    setMensaje(null);
    try {
      const res = await fetch("/api/admin/banco-ortopedico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setMensaje({ tipo: "err", texto: data.error || "No se pudo completar la acción." });
        return false;
      }
      setSolicitudes(data.solicitudes || []);
      setElementos(data.elementos || []);
      setMensaje({ tipo: "ok", texto: okMsg });
      return true;
    } catch {
      setMensaje({ tipo: "err", texto: "Error de conexión al procesar la acción." });
      return false;
    } finally {
      setProcesando(false);
    }
  }

  const esVencido = (s: SolicitudOrtoAdmin) =>
    s.estado === "ENTREGADO" && Boolean(s.fechaDevolucionPactada) && s.fechaDevolucionPactada < hoyIso;

  const kpis = useMemo(() => {
    return {
      revision: solicitudes.filter((s) => s.estado === "EN_REVISION").length,
      aprobados: solicitudes.filter((s) => s.estado === "APROBADO").length,
      entregados: solicitudes.filter((s) => s.estado === "ENTREGADO").length,
      vencidos: solicitudes.filter(esVencido).length,
      devueltos: solicitudes.filter((s) => s.estado === "DEVUELTO").length,
      rechazados: solicitudes.filter((s) => s.estado === "RECHAZADO").length,
    };
  }, [solicitudes, hoyIso]);

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return solicitudes.filter((s) => {
      if (filtroEstado === "VENCIDOS") {
        if (!esVencido(s)) return false;
      } else if (filtroEstado !== "TODOS" && s.estado !== filtroEstado) {
        return false;
      }
      if (q) {
        const txt = [
          s.elementoNombre,
          s.nombrePaciente,
          s.dniPaciente,
          s.nroUsuarioPaciente,
          s.solicitanteNombre,
          s.solicitanteDni,
          s.parentescoFamiliar,
          s.esParaFamiliar ? "familiar otra persona" : "",
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!txt.includes(q)) return false;
      }
      return true;
    });
  }, [solicitudes, filtroEstado, busqueda, hoyIso]);

  async function handleCrearElemento(e: React.FormEvent) {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    const ok = await ejecutarAccion(
      {
        action: "crear_elemento",
        nombre: nuevoNombre.trim(),
        categoria: nuevaCategoria,
        descripcion: nuevaDesc.trim(),
        stockTotal: nuevoStock,
      },
      `Elemento "${nuevoNombre.trim()}" agregado al inventario.`
    );
    if (ok) {
      setNuevoNombre("");
      setNuevaDesc("");
      setNuevoStock(2);
    }
  }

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
      {/* CABECERA */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#0f2d3a" }}>
            Gestión de Banco Ortopédico
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
            Controlá solicitudes de préstamo, stock disponible en vivo, vencimientos, devoluciones y comprobantes.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setPestana("SOLICITUDES")}
            style={{
              padding: "9px 15px",
              borderRadius: 11,
              border: pestana === "SOLICITUDES" ? "1.5px solid #1d4ed8" : "1px solid #cbd5e1",
              background: pestana === "SOLICITUDES" ? "#1d4ed8" : "#f8fafc",
              color: pestana === "SOLICITUDES" ? "#ffffff" : "#334155",
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            📋 Solicitudes y Préstamos ({solicitudes.length})
          </button>
          <button
            type="button"
            onClick={() => setPestana("INVENTARIO")}
            style={{
              padding: "9px 15px",
              borderRadius: 11,
              border: pestana === "INVENTARIO" ? "1.5px solid #0f766e" : "1px solid #cbd5e1",
              background: pestana === "INVENTARIO" ? "#0f766e" : "#f8fafc",
              color: pestana === "INVENTARIO" ? "#ffffff" : "#334155",
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            📦 Inventario / Stock ({elementos.length})
          </button>
          <button
            type="button"
            onClick={cargar}
            style={{
              padding: "9px 14px",
              borderRadius: 11,
              border: "1px solid #cbd5e1",
              background: "#ffffff",
              color: "#1e293b",
              fontWeight: 800,
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            ↻ Actualizar
          </button>
        </div>
      </div>

      {mensaje && (
        <div
          style={{
            marginBottom: 16,
            padding: "11px 15px",
            borderRadius: 12,
            background: mensaje.tipo === "ok" ? "#f0fdf4" : "#fef2f2",
            border: `1px solid ${mensaje.tipo === "ok" ? "#bbf7d0" : "#fecaca"}`,
            color: mensaje.tipo === "ok" ? "#166534" : "#991b1b",
            fontSize: 13.5,
            fontWeight: 700,
          }}
        >
          {mensaje.texto}
        </div>
      )}

      {cargando ? (
        <LoaderEspera texto="Cargando Banco Ortopédico..." compacto />
      ) : pestana === "SOLICITUDES" ? (
        <>
          {/* KPIs */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
              gap: 10,
              marginBottom: 16,
            }}
          >
            {[
              { key: "EN_REVISION" as const, label: "En revisión", val: kpis.revision, c: "#d97706", bg: "#fffbeb", b: "#fde68a" },
              { key: "APROBADO" as const, label: "A retirar", val: kpis.aprobados, c: "#1d4ed8", bg: "#eff6ff", b: "#bfdbfe" },
              { key: "ENTREGADO" as const, label: "En préstamo", val: kpis.entregados, c: "#0f766e", bg: "#f0fdfa", b: "#99f6e4" },
              { key: "VENCIDOS" as const, label: "Vencidos", val: kpis.vencidos, c: "#dc2626", bg: "#fef2f2", b: "#fecaca" },
              { key: "DEVUELTO" as const, label: "Devueltos", val: kpis.devueltos, c: "#15803d", bg: "#f0fdf4", b: "#bbf7d0" },
              { key: "TODOS" as const, label: "Todos", val: solicitudes.length, c: "#334155", bg: "#f8fafc", b: "#cbd5e1" },
            ].map((k) => {
              const active = filtroEstado === k.key;
              return (
                <button
                  key={k.key}
                  type="button"
                  onClick={() => setFiltroEstado(k.key)}
                  style={{
                    textAlign: "left",
                    padding: "12px 14px",
                    borderRadius: 13,
                    background: active ? k.bg : "#ffffff",
                    border: active ? `2px solid ${k.c}` : `1px solid ${k.b}`,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b" }}>{k.label}</div>
                  <div style={{ fontSize: 24, fontWeight: 900, color: k.c, marginTop: 3 }}>{k.val}</div>
                </button>
              );
            })}
          </div>

          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por elemento, paciente, DNI, N° de socio o solicitante..."
            style={{
              width: "100%",
              padding: "10px 14px",
              borderRadius: 11,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
              fontSize: 13.5,
              marginBottom: 16,
            }}
          />

          {filtradas.length === 0 ? (
            <div
              style={{
                padding: "30px 18px",
                borderRadius: 14,
                background: "#f8fafc",
                border: "1px dashed #cbd5e1",
                textAlign: "center",
                color: "#64748b",
                fontWeight: 600,
              }}
            >
              No hay solicitudes que coincidan con este filtro.
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {filtradas.map((s) => {
                const vencido = esVencido(s);
                const badgeMap: Record<string, { bg: string; color: string; txt: string }> = {
                  EN_REVISION: { bg: "#fef3c7", color: "#92400e", txt: "EN REVISIÓN" },
                  APROBADO: { bg: "#dbeafe", color: "#1d4ed8", txt: "APROBADO (A RETIRAR)" },
                  ENTREGADO: { bg: "#ccfbf1", color: "#0f766e", txt: "ENTREGADO (EN PRÉSTAMO)" },
                  DEVUELTO: { bg: "#dcfce7", color: "#166534", txt: "DEVUELTO" },
                  RECHAZADO: { bg: "#fee2e2", color: "#991b1b", txt: "RECHAZADO" },
                };
                const b = badgeMap[s.estado] || badgeMap.EN_REVISION;

                return (
                  <div
                    key={s.id}
                    style={{
                      borderRadius: 16,
                      background: "#ffffff",
                      border: vencido ? "2px solid #ef4444" : "1px solid #e2e8f0",
                      borderLeft: `5px solid ${vencido ? "#dc2626" : b.color}`,
                      padding: "16px 18px",
                      display: "grid",
                      gridTemplateColumns: "minmax(0, 1fr) auto",
                      gap: 14,
                      alignItems: "center",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 8 }}>
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: 999,
                            background: b.bg,
                            color: b.color,
                            fontSize: 11,
                            fontWeight: 900,
                          }}
                        >
                          {b.txt}
                        </span>
                        {vencido && (
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: 999,
                              background: "#fee2e2",
                              color: "#b91c1c",
                              fontSize: 11,
                              fontWeight: 900,
                            }}
                          >
                            ⚠ VENCIDO ({s.fechaDevolucionPactada})
                          </span>
                        )}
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
                          #{s.id} · {s.elementoNombre}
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
                              fontWeight: 900,
                            }}
                          >
                            👨‍👩‍👧 SOLICITADO PARA UN FAMILIAR{s.parentescoFamiliar ? ` (${s.parentescoFamiliar})` : ""}
                          </span>
                        )}
                      </div>

                      {s.esParaFamiliar && (
                        <div
                          style={{
                            marginBottom: 10,
                            padding: "8px 12px",
                            borderRadius: 10,
                            background: "#f5f3ff",
                            border: "1.5px solid #c4b5fd",
                            color: "#4c1d95",
                            fontSize: 12.5,
                            lineHeight: 1.45,
                          }}
                        >
                          <strong>⚠ Solicitado para otra persona (no para el usuario titular):</strong>{" "}
                          Por <strong>{s.solicitanteNombre || "Usuario registrado"}</strong>
                          {s.solicitanteDni ? ` · DNI ${s.solicitanteDni}` : ""}
                          {s.solicitanteNroUsuario ? ` · N° ${s.solicitanteNroUsuario}` : ""}
                          {" — "}Para su familiar ({s.parentescoFamiliar || "Familiar"}):{" "}
                          <strong>{s.nombrePaciente}</strong>
                        </div>
                      )}

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                          gap: 10,
                          fontSize: 13,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase" }}>
                            {s.esParaFamiliar ? "Beneficiario (Familiar)" : "Beneficiario"}
                          </div>
                          <div style={{ fontWeight: 800, color: "#0f172a", fontSize: 14.5 }}>
                            {s.nombrePaciente}
                          </div>
                          <div style={{ color: "#475569", fontSize: 12.5 }}>
                            Socio N° {s.nroUsuarioPaciente} · DNI {s.dniPaciente} · Tel {s.telefonoPaciente}
                          </div>
                          {s.domicilioPaciente && (
                            <div style={{ color: "#64748b", fontSize: 12 }}>📍 {s.domicilioPaciente}</div>
                          )}
                        </div>

                        <div>
                          <div style={{ fontSize: 11, fontWeight: 800, color: "#94a3b8", textTransform: "uppercase" }}>
                            Fechas del préstamo
                          </div>
                          <div style={{ fontSize: 12.5, color: "#334155" }}>
                            <div>
                              <strong>Entrega:</strong> {s.fechaEntrega || "Pendiente"}
                            </div>
                            <div>
                              <strong>Devolución pactada:</strong> {s.fechaDevolucionPactada || "—"}
                            </div>
                            {s.fechaDevolucionReal && (
                              <div style={{ color: "#15803d", fontWeight: 700 }}>
                                <strong>Devuelto el:</strong> {s.fechaDevolucionReal}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {s.observaciones && (
                        <div style={{ marginTop: 8, fontSize: 12.5, color: "#334155" }}>
                          <strong>Observaciones:</strong> {s.observaciones}
                        </div>
                      )}
                      {s.motivoRechazo && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: "6px 10px",
                            borderRadius: 8,
                            background: "#fef2f2",
                            color: "#991b1b",
                            fontSize: 12.5,
                            fontWeight: 600,
                          }}
                        >
                          <strong>Motivo rechazo:</strong> {s.motivoRechazo}
                        </div>
                      )}
                    </div>

                    {/* ACCIONES */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 170 }}>
                      <button
                        type="button"
                        onClick={() => setVerOrdenModal(s)}
                        style={{
                          padding: "8px 12px",
                          borderRadius: 9,
                          border: "1px solid #cbd5e1",
                          background: "#f8fafc",
                          color: "#1e293b",
                          fontWeight: 800,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        📄 Ver orden médica
                      </button>

                      {s.estado === "EN_REVISION" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              ejecutarAccion(
                                { action: "aprobar", id: s.id },
                                `Préstamo #${s.id} aprobado (reservado en stock para retirar).`
                              )
                            }
                            style={{
                              padding: "8px 12px",
                              borderRadius: 9,
                              border: "none",
                              background: "#16a34a",
                              color: "#ffffff",
                              fontWeight: 800,
                              fontSize: 12.5,
                              cursor: "pointer",
                            }}
                          >
                            ✓ Aprobar préstamo
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRechazoModal(s);
                              setMotivoRechazo("");
                            }}
                            style={{
                              padding: "8px 12px",
                              borderRadius: 9,
                              border: "none",
                              background: "#dc2626",
                              color: "#ffffff",
                              fontWeight: 800,
                              fontSize: 12.5,
                              cursor: "pointer",
                            }}
                          >
                            ✕ Rechazar
                          </button>
                        </>
                      )}

                      {(s.estado === "APROBADO" || s.estado === "EN_REVISION") && (
                        <button
                          type="button"
                          onClick={() => {
                            setEntregaModal(s);
                            setFechaEntregaForm(s.fechaEntrega || hoyIso);
                            setFechaDevPactadaForm(s.fechaDevolucionPactada || sumarDias(hoyIso, 30));
                            setNotasAdminForm(s.notasAdmin || "");
                          }}
                          style={{
                            padding: "8px 12px",
                            borderRadius: 9,
                            border: "none",
                            background: "#0f766e",
                            color: "#ffffff",
                            fontWeight: 800,
                            fontSize: 12.5,
                            cursor: "pointer",
                          }}
                        >
                          📦 Marcar entregado
                        </button>
                      )}

                      {s.estado === "ENTREGADO" && (
                        <button
                          type="button"
                          onClick={() =>
                            ejecutarAccion(
                              { action: "devolver", id: s.id, fechaDevolucionReal: hoyIso },
                              `Préstamo #${s.id} marcado como DEVUELTO. Stock liberado.`
                            )
                          }
                          style={{
                            padding: "8px 12px",
                            borderRadius: 9,
                            border: "none",
                            background: "#15803d",
                            color: "#ffffff",
                            fontWeight: 800,
                            fontSize: 12.5,
                            cursor: "pointer",
                          }}
                        >
                          ↩ Marcar devuelto
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => imprimirComprobantePrestamo(s)}
                        style={{
                          padding: "8px 12px",
                          borderRadius: 9,
                          border: "1px solid #bfdbfe",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                          fontWeight: 800,
                          fontSize: 12.5,
                          cursor: "pointer",
                        }}
                      >
                        🖨 Comprobante / Pagaré
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* PESTAÑA INVENTARIO / STOCK */
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Form agregar elemento */}
          <form
            onSubmit={handleCrearElemento}
            style={{
              padding: "16px 18px",
              borderRadius: 16,
              background: "#f8fafc",
              border: "1.5px solid #e2e8f0",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 10,
              alignItems: "end",
            }}
          >
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                Nuevo elemento *
              </label>
              <input
                type="text"
                required
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                placeholder="Ej. Silla de ruedas pediátrica"
                className="form-input"
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                Categoría
              </label>
              <select
                value={nuevaCategoria}
                onChange={(e) => setNuevaCategoria(e.target.value)}
                className="form-input"
              >
                {CATEGORIAS_ORTO.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                Stock total
              </label>
              <input
                type="number"
                min={0}
                max={999}
                value={nuevoStock}
                onChange={(e) => setNuevoStock(Number(e.target.value))}
                className="form-input"
              />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                Descripción breve
              </label>
              <input
                type="text"
                value={nuevaDesc}
                onChange={(e) => setNuevaDesc(e.target.value)}
                placeholder="Características..."
                className="form-input"
              />
            </div>
            <button
              type="submit"
              style={{
                padding: "10px 16px",
                borderRadius: 10,
                border: "none",
                background: "#0f766e",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: 13.5,
                cursor: "pointer",
              }}
            >
              + Agregar al stock
            </button>
          </form>

          {/* Lista de inventario */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
            {elementos.map((el) => {
              const prestados = el.prestados ?? 0;
              const disp = el.disponibles ?? Math.max(0, el.stockTotal - prestados);
              const pct = el.stockTotal > 0 ? Math.min(100, Math.round((prestados / el.stockTotal) * 100)) : 0;

              return (
                <div
                  key={el.id}
                  style={{
                    borderRadius: 16,
                    border: el.activo ? "1.5px solid #cbd5e1" : "1.5px dashed #cbd5e1",
                    background: el.activo ? "#ffffff" : "#f8fafc",
                    opacity: el.activo ? 1 : 0.72,
                    padding: "15px 16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: "#0f766e",
                          background: "#f0fdfa",
                          border: "1px solid #99f6e4",
                          padding: "2px 8px",
                          borderRadius: 999,
                        }}
                      >
                        {el.categoria}
                      </span>
                      <div style={{ fontSize: 15, fontWeight: 900, color: "#0f172a", marginTop: 6 }}>
                        {el.nombre}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        ejecutarAccion(
                          { action: "actualizar_elemento", id: el.id, activo: !el.activo },
                          el.activo ? `"${el.nombre}" ocultado del catálogo.` : `"${el.nombre}" reactivado.`
                        )
                      }
                      style={{
                        padding: "4px 9px",
                        borderRadius: 8,
                        border: "1px solid #cbd5e1",
                        background: "#ffffff",
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {el.activo ? "Ocultar" : "Activar"}
                    </button>
                  </div>

                  {/* Barra de stock */}
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 700, marginBottom: 5 }}>
                      <span style={{ color: disp > 0 ? "#166534" : "#b91c1c" }}>
                        {disp} disponibles
                      </span>
                      <span style={{ color: "#64748b" }}>
                        {prestados} en préstamo / {el.stockTotal} total
                      </span>
                    </div>
                    <div style={{ height: 8, borderRadius: 999, background: "#e2e8f0", overflow: "hidden" }}>
                      <div
                        style={{
                          height: "100%",
                          width: `${pct}%`,
                          background: disp === 0 ? "#ef4444" : "#0ea5e9",
                        }}
                      />
                    </div>
                  </div>

                  {/* Ajuste rápido de stock */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: 6, borderTop: "1px solid #f1f5f9" }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>Ajustar stock total:</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button
                        type="button"
                        disabled={el.stockTotal <= 0}
                        onClick={() =>
                          ejecutarAccion(
                            { action: "actualizar_elemento", id: el.id, stockTotal: Math.max(0, el.stockTotal - 1) },
                            `Stock de "${el.nombre}" actualizado.`
                          )
                        }
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        −
                      </button>
                      <strong style={{ minWidth: 24, textAlign: "center" }}>{el.stockTotal}</strong>
                      <button
                        type="button"
                        onClick={() =>
                          ejecutarAccion(
                            { action: "actualizar_elemento", id: el.id, stockTotal: el.stockTotal + 1 },
                            `Stock de "${el.nombre}" actualizado.`
                          )
                        }
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL VER ORDEN MÉDICA */}
      {verOrdenModal && (
        <div
          onClick={() => setVerOrdenModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3000,
            background: "rgba(15, 23, 42, 0.7)",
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
              maxWidth: 660,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <strong style={{ fontSize: 16 }}>
                Orden médica · Préstamo #{verOrdenModal.id} ({verOrdenModal.elementoNombre})
              </strong>
              <button
                type="button"
                onClick={() => setVerOrdenModal(null)}
                style={{ width: 32, height: 32, borderRadius: "50%", border: "1px solid #cbd5e1", cursor: "pointer", fontWeight: 800 }}
              >
                ✕
              </button>
            </div>
            {verOrdenModal.ordenMedica.startsWith("data:application/pdf") ? (
              <iframe
                src={verOrdenModal.ordenMedica}
                title="Orden médica PDF"
                style={{ width: "100%", height: 500, border: "1px solid #cbd5e1", borderRadius: 12 }}
              />
            ) : (
              <img
                src={verOrdenModal.ordenMedica}
                alt="Orden médica"
                style={{ width: "100%", maxHeight: "70vh", objectFit: "contain", borderRadius: 12 }}
              />
            )}
          </div>
        </div>
      )}

      {/* MODAL MARCAR ENTREGADO */}
      {entregaModal && (
        <div
          onClick={() => setEntregaModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3000,
            background: "rgba(15, 23, 42, 0.7)",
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
            }}
          >
            <h3 style={{ margin: "0 0 12px", fontSize: 18, fontWeight: 900, color: "#0f766e" }}>
              Registrar entrega · #{entregaModal.id}
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, marginBottom: 4 }}>
                  Fecha de entrega
                </label>
                <input
                  type="date"
                  value={fechaEntregaForm}
                  onChange={(e) => setFechaEntregaForm(e.target.value)}
                  className="form-input"
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, marginBottom: 4 }}>
                  Fecha pactada de devolución
                </label>
                <input
                  type="date"
                  value={fechaDevPactadaForm}
                  onChange={(e) => setFechaDevPactadaForm(e.target.value)}
                  className="form-input"
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 12.5, fontWeight: 800, marginBottom: 4 }}>
                  Notas internas / estado del equipo
                </label>
                <textarea
                  rows={2}
                  value={notasAdminForm}
                  onChange={(e) => setNotasAdminForm(e.target.value)}
                  placeholder="Ej. Entregado con accesorios completos..."
                  className="form-input"
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setEntregaModal(null)}
                  style={{ padding: "9px 15px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", fontWeight: 700, cursor: "pointer" }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await ejecutarAccion(
                      {
                        action: "entregar",
                        id: entregaModal.id,
                        fechaEntrega: fechaEntregaForm,
                        fechaDevolucionPactada: fechaDevPactadaForm,
                        notasAdmin: notasAdminForm,
                      },
                      `Préstamo #${entregaModal.id} marcado como ENTREGADO.`
                    );
                    if (ok) setEntregaModal(null);
                  }}
                  style={{ padding: "9px 16px", borderRadius: 10, border: "none", background: "#0f766e", color: "#fff", fontWeight: 800, cursor: "pointer" }}
                >
                  Confirmar entrega
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RECHAZAR */}
      {rechazoModal && (
        <div
          onClick={() => setRechazoModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 3000,
            background: "rgba(15, 23, 42, 0.7)",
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
              maxWidth: 440,
              width: "100%",
            }}
          >
            <h3 style={{ margin: "0 0 10px", fontSize: 17, fontWeight: 900, color: "#991b1b" }}>
              Rechazar solicitud #{rechazoModal.id}
            </h3>
            <textarea
              rows={3}
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              placeholder="Indicá el motivo del rechazo (opcional)..."
              className="form-input"
              style={{ marginBottom: 12 }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button
                type="button"
                onClick={() => setRechazoModal(null)}
                style={{ padding: "9px 14px", borderRadius: 10, border: "1px solid #cbd5e1", background: "#fff", fontWeight: 700, cursor: "pointer" }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await ejecutarAccion(
                    { action: "rechazar", id: rechazoModal.id, motivoRechazo },
                    `Solicitud #${rechazoModal.id} rechazada.`
                  );
                  if (ok) setRechazoModal(null);
                }}
                style={{ padding: "9px 15px", borderRadius: 10, border: "none", background: "#dc2626", color: "#fff", fontWeight: 800, cursor: "pointer" }}
              >
                Confirmar rechazo
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalEstadoSolicitud
        cargando={procesando}
        textoCarga="Actualizando Banco Ortopédico..."
        subtextoCarga="Guardando cambios en préstamos e inventario."
        accent="#1d4ed8"
        deep="#1e3a8a"
      />
    </section>
  );
}
