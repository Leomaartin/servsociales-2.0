"use client";

import React, { useEffect, useState } from "react";

export interface AlertaSeguridadItem {
  id: string;
  fecha: string;
  timestamp: number;
  ip: string;
  usuario?: string | null;
  tipo:
    | "ACCESO_ADMIN_DENEGADO"
    | "FUERZA_BRUTA_LOGIN"
    | "INYECCION_MALICIOSA"
    | "FLOOD_RATE_LIMIT"
    | "CSRF_FALLIDO"
    | "BLOQUEO_AUTOMATICO"
    | string;
  nivel: "BAJA" | "MEDIA" | "ALTA" | "CRITICA";
  ruta: string;
  detalles: string;
  bloqueadoHasta?: number | null;
  leida: boolean;
}

export interface IpBloqueadaItem {
  ip: string;
  bloqueadoHasta: number;
  minutosRestantes: number;
  motivo: string;
  usuario?: string | null;
  fechaBloqueo: string;
}

export default function ModuloSeguridadAdmin() {
  const [alertas, setAlertas] = useState<AlertaSeguridadItem[]>([]);
  const [ipsBloqueadas, setIpsBloqueadas] = useState<IpBloqueadaItem[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState<string>("todas");
  const [notificacion, setNotificacion] = useState<string | null>(null);

  const cargarDatosSeguridad = async () => {
    try {
      const res = await fetch("/api/admin/seguridad");
      if (res.ok) {
        const data = await res.json();
        setAlertas(data.alertas || []);
        setIpsBloqueadas(data.ipsBloqueadas || []);
        setNoLeidas(data.noLeidas || 0);
      }
    } catch (err) {
      console.warn("Error al cargar datos de seguridad:", err);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatosSeguridad();
    const interval = setInterval(cargarDatosSeguridad, 15000); // Polling cada 15 segundos
    return () => clearInterval(interval);
  }, []);

  const handleMarcarLeida = async (id: string) => {
    try {
      const res = await fetch("/api/admin/seguridad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "marcar_leida", id }),
      });
      if (res.ok) {
        setAlertas((prev) =>
          prev.map((a) => (a.id === id ? { ...a, leida: true } : a))
        );
        setNoLeidas((prev) => Math.max(0, prev - 1));
      }
    } catch {}
  };

  const handleMarcarTodasLeidas = async () => {
    try {
      const res = await fetch("/api/admin/seguridad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "marcar_todas_leidas" }),
      });
      if (res.ok) {
        setAlertas((prev) => prev.map((a) => ({ ...a, leida: true })));
        setNoLeidas(0);
        mostrarAviso("Todas las alertas se marcaron como revisadas.");
      }
    } catch {}
  };

  const handleDesbloquearIp = async (ip: string) => {
    try {
      const res = await fetch("/api/admin/seguridad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "desbloquear_ip", ip }),
      });
      if (res.ok) {
        setIpsBloqueadas((prev) => prev.filter((b) => b.ip !== ip));
        mostrarAviso(`IP ${ip} desbloqueada exitosamente.`);
      }
    } catch {}
  };

  const mostrarAviso = (msg: string) => {
    setNotificacion(msg);
    setTimeout(() => setNotificacion(null), 4000);
  };

  const alertasFiltradas = alertas.filter((a) => {
    if (filtroTipo === "todas") return true;
    if (filtroTipo === "noleidas") return !a.leida;
    return a.tipo === filtroTipo;
  });

  const getBadgeNivel = (nivel: string) => {
    switch (nivel) {
      case "CRITICA":
        return { bg: "#fef2f2", text: "#b91c1c", border: "#fecaca", icon: "🚨" };
      case "ALTA":
        return { bg: "#fff7ed", text: "#c2410c", border: "#ffedd5", icon: "⚠️" };
      case "MEDIA":
        return { bg: "#fefce8", text: "#a16207", border: "#fef08a", icon: "⚡" };
      default:
        return { bg: "#f1f5f9", text: "#475569", border: "#e2e8f0", icon: "ℹ️" };
    }
  };

  const getNombreTipo = (tipo: string) => {
    switch (tipo) {
      case "BLOQUEO_AUTOMATICO":
        return "🚫 Bloqueo Preventivo Automático";
      case "ACCESO_ADMIN_DENEGADO":
        return "🔒 Intento a Panel Admin Denegado";
      case "FUERZA_BRUTA_LOGIN":
        return "🔑 Intento Fallido / Fuerza Bruta";
      case "INYECCION_MALICIOSA":
        return "🛡️ Inyección / Patrón Malicioso";
      case "FLOOD_RATE_LIMIT":
        return "⚡ Límite de Peticiones Excedido";
      case "CSRF_FALLIDO":
        return "🌐 Origen No Autorizado (Anti-CSRF)";
      default:
        return tipo;
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* =========================================================================
          CABECERA DEL MÓDULO DE SEGURIDAD
          ========================================================================= */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 20,
          border: "1.5px solid #dce8df",
          padding: "24px 26px",
          boxShadow: "0 6px 24px rgba(22, 101, 52, 0.06)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 20,
            paddingBottom: 16,
            borderBottom: "1.5px solid #f1f5f9",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: ipsBloqueadas.length > 0 ? "#fef2f2" : "#f0fdf4",
                  border: ipsBloqueadas.length > 0 ? "1px solid #fecaca" : "1px solid #bbf7d0",
                  color: ipsBloqueadas.length > 0 ? "#b91c1c" : "#166534",
                  fontSize: 11,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                {ipsBloqueadas.length > 0 ? "🚨 CORTAFUEGOS: BLOQUEOS ACTIVOS" : "🛡️ CORTAFUEGOS INSTITUCIONAL ACTIVO"}
              </span>
              <span style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}>
                Cooperativa Eléctrica de Zárate · Seguridad ISO 27001
              </span>
            </div>

            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "#0f172a" }}>
              Centro de Seguridad, Auditoría y Bloqueo de Amenazas
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
              Monitoreo activo en tiempo real contra accesos no autorizados, ataques de fuerza bruta y sondeorutas administrativas. Bloqueo automático por 30 minutos a usuarios o IPs sospechosas.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {noLeidas > 0 && (
              <button
                type="button"
                onClick={handleMarcarTodasLeidas}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#334155",
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✓ Marcar todas como leídas
              </button>
            )}

            <button
              type="button"
              onClick={cargarDatosSeguridad}
              style={{
                padding: "8px 14px",
                borderRadius: 10,
                border: "1.5px solid #16a34a",
                background: "#f0fdf4",
                color: "#166534",
                fontSize: 12.5,
                fontWeight: 800,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span>🔄</span>
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {notificacion && (
          <div
            style={{
              padding: "10px 16px",
              background: "#dcfce7",
              border: "1px solid #86efac",
              borderRadius: 10,
              color: "#166534",
              fontWeight: 700,
              fontSize: 13,
              marginBottom: 16,
            }}
          >
            ✓ {notificacion}
          </div>
        )}

        {/* =========================================================================
            TARJETAS DE MÉTRICAS CLAVE DE SEGURIDAD
            ========================================================================= */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 14,
          }}
        >
          {/* Tarjeta 1: Estado Cortafuegos */}
          <div
            style={{
              padding: "16px 18px",
              background: "#f8fafc",
              border: "1.5px solid #e2e8f0",
              borderRadius: 14,
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
              🛡️ Protección en Vivo
            </div>
            <div style={{ fontSize: 18, fontWeight: 900, color: "#166534", marginTop: 4 }}>
              100% OPERATIVO
            </div>
            <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
              Rate Limiting · Anti-CSRF · RBAC
            </div>
          </div>

          {/* Tarjeta 2: Alertas no leídas */}
          <div
            style={{
              padding: "16px 18px",
              background: noLeidas > 0 ? "#fef2f2" : "#f8fafc",
              border: noLeidas > 0 ? "1.5px solid #fecaca" : "1.5px solid #e2e8f0",
              borderRadius: 14,
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, color: noLeidas > 0 ? "#b91c1c" : "#64748b", textTransform: "uppercase" }}>
              🚨 Alertas Pendientes
            </div>
            <div style={{ fontSize: 24, fontWeight: 900, color: noLeidas > 0 ? "#dc2626" : "#0f172a", marginTop: 2 }}>
              {noLeidas}
            </div>
            <div style={{ fontSize: 11.5, color: noLeidas > 0 ? "#b91c1c" : "#64748b", marginTop: 2 }}>
              {noLeidas > 0 ? "Requieren revisión del administrador" : "Sin incidencias no resueltas"}
            </div>
          </div>

          {/* Tarjeta 3: IPs / Usuarios Bloqueados */}
          <div
            style={{
              padding: "16px 18px",
              background: ipsBloqueadas.length > 0 ? "#fff7ed" : "#f8fafc",
              border: ipsBloqueadas.length > 0 ? "1.5px solid #fed7aa" : "1.5px solid #e2e8f0",
              borderRadius: 14,
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, color: ipsBloqueadas.length > 0 ? "#c2410c" : "#64748b", textTransform: "uppercase" }}>
              🚫 Suspendidos / En Cárcel
            </div>
            <div style={{ fontSize: 24, fontWeight: 900, color: ipsBloqueadas.length > 0 ? "#ea580c" : "#0f172a", marginTop: 2 }}>
              {ipsBloqueadas.length}
            </div>
            <div style={{ fontSize: 11.5, color: ipsBloqueadas.length > 0 ? "#c2410c" : "#64748b", marginTop: 2 }}>
              Bloqueo temporal de 30 minutos
            </div>
          </div>

          {/* Tarjeta 4: Total de incidentes registrados */}
          <div
            style={{
              padding: "16px 18px",
              background: "#f8fafc",
              border: "1.5px solid #e2e8f0",
              borderRadius: 14,
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>
              📋 Registro de Auditoría
            </div>
            <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
              {alertas.length}
            </div>
            <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
              Historial de peticiones anómalas
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SECCIÓN: IPS Y USUARIOS BLOQUEADOS ACTUALMENTE
          ========================================================================= */}
      {ipsBloqueadas.length > 0 && (
        <div
          style={{
            background: "#ffffff",
            borderRadius: 20,
            border: "2px solid #fca5a5",
            padding: "22px 24px",
            boxShadow: "0 6px 20px rgba(220, 38, 38, 0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <span style={{ fontSize: 22 }}>🚫</span>
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: "#991b1b" }}>
                Direcciones IP y Cuentas Bloqueadas Automáticamente ({ipsBloqueadas.length})
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#7f1d1d" }}>
                Estas entidades acumularon 3 o más infracciones sospechosas consecutivas. El servidor rechaza todas sus peticiones con error 403 Forbidden.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {ipsBloqueadas.map((b) => (
              <div
                key={b.ip}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  padding: "12px 16px",
                  borderRadius: 12,
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontWeight: 900, fontSize: 15, color: "#b91c1c", fontFamily: "monospace" }}>
                      {b.ip}
                    </span>
                    {b.usuario && (
                      <span style={{ fontSize: 11.5, background: "#fee2e2", padding: "2px 8px", borderRadius: 6, color: "#991b1b", fontWeight: 700 }}>
                        Socio: {b.usuario}
                      </span>
                    )}
                    <span style={{ fontSize: 11.5, background: "#dc2626", color: "#ffffff", padding: "2px 8px", borderRadius: 999, fontWeight: 800 }}>
                      ⏳ Quedan {b.minutosRestantes} min de bloqueo
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: "#7f1d1d", marginTop: 4 }}>
                    <strong>Motivo:</strong> {b.motivo} · Bloqueado el {b.fechaBloqueo}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDesbloquearIp(b.ip)}
                  style={{
                    padding: "7px 14px",
                    borderRadius: 8,
                    background: "#ffffff",
                    border: "1.5px solid #dc2626",
                    color: "#dc2626",
                    fontWeight: 800,
                    fontSize: 12,
                    cursor: "pointer",
                    boxShadow: "0 2px 6px rgba(220,38,38,0.15)",
                  }}
                >
                  🔓 Desbloquear Inmediatamente
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          SECCIÓN: HISTORIAL Y FEED DE ALERTAS DE SEGURIDAD
          ========================================================================= */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: 20,
          border: "1.5px solid #dce8df",
          padding: "24px 26px",
          boxShadow: "0 6px 24px rgba(22, 101, 52, 0.06)",
        }}
      >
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
            <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: "#0f172a" }}>
              Registro de Incidentes y Actividad Sospechosa ({alertasFiltradas.length})
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#64748b" }}>
              Eventos analizados por el cortafuegos. Cualquier intento de intrusión o sondeo queda registrado aquí con su IP de origen.
            </p>
          </div>

          {/* Filtro rápido */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#64748b" }}>Filtrar:</span>
            {[
              { id: "todas", label: "Todas" },
              { id: "noleidas", label: `Sin leer (${noLeidas})` },
              { id: "ACCESO_ADMIN_DENEGADO", label: "Accesos Admin Denegados" },
              { id: "FUERZA_BRUTA_LOGIN", label: "Fuerza Bruta" },
              { id: "BLOQUEO_AUTOMATICO", label: "Bloqueos" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltroTipo(f.id)}
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  border: filtroTipo === f.id ? "1.5px solid #16a34a" : "1px solid #cbd5e1",
                  background: filtroTipo === f.id ? "#f0fdf4" : "#ffffff",
                  color: filtroTipo === f.id ? "#166534" : "#475569",
                  fontWeight: filtroTipo === f.id ? 800 : 600,
                  fontSize: 11.5,
                  cursor: "pointer",
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {alertasFiltradas.length === 0 ? (
          <div
            style={{
              padding: "40px 20px",
              textAlign: "center",
              background: "#f8fafc",
              borderRadius: 14,
              border: "1.5px dashed #cbd5e1",
            }}
          >
            <span style={{ fontSize: 32 }}>🛡️</span>
            <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a", marginTop: 8 }}>
              No hay incidentes de seguridad que coincidan con el filtro
            </div>
            <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>
              El sistema se encuentra protegido y sin ataques registrados recientemente.
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {alertasFiltradas.map((a) => {
              const badge = getBadgeNivel(a.nivel);
              return (
                <div
                  key={a.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    flexWrap: "wrap",
                    gap: 12,
                    padding: "14px 18px",
                    borderRadius: 14,
                    background: a.leida ? "#ffffff" : "#fffbeb",
                    border: a.leida ? "1.5px solid #e2e8f0" : "1.5px solid #fde68a",
                    boxShadow: a.leida ? "none" : "0 3px 10px rgba(245, 158, 11, 0.08)",
                    transition: "all 0.2s ease",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 280 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 5 }}>
                      {/* Badge Nivel */}
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          fontSize: 11,
                          fontWeight: 900,
                          padding: "2px 8px",
                          borderRadius: 6,
                          background: badge.bg,
                          color: badge.text,
                          border: `1px solid ${badge.border}`,
                        }}
                      >
                        {badge.icon} {a.nivel}
                      </span>

                      {/* Nombre del tipo */}
                      <span style={{ fontWeight: 800, fontSize: 13.5, color: "#0f172a" }}>
                        {getNombreTipo(a.tipo)}
                      </span>

                      {/* Estado leída */}
                      {!a.leida && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 900,
                            background: "#ea580c",
                            color: "#ffffff",
                            padding: "1px 6px",
                            borderRadius: 999,
                            textTransform: "uppercase",
                          }}
                        >
                          Nueva
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: 13, color: "#334155", lineHeight: 1.45 }}>
                      {a.detalles}
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 14,
                        flexWrap: "wrap",
                        fontSize: 11.5,
                        color: "#64748b",
                        marginTop: 6,
                      }}
                    >
                      <span>
                        🌐 <strong>IP:</strong> <code style={{ color: "#0f172a", fontWeight: 700 }}>{a.ip}</code>
                      </span>
                      {a.usuario && (
                        <span>
                          👤 <strong>Usuario:</strong> {a.usuario}
                        </span>
                      )}
                      <span>
                        📍 <strong>Ruta:</strong> <code style={{ color: "#0f172a" }}>{a.ruta}</code>
                      </span>
                      <span>📅 {a.fecha}</span>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {!a.leida ? (
                      <button
                        type="button"
                        onClick={() => handleMarcarLeida(a.id)}
                        style={{
                          padding: "5px 12px",
                          borderRadius: 8,
                          background: "#f0fdf4",
                          border: "1px solid #86efac",
                          color: "#166534",
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        ✓ Marcar Leída
                      </button>
                    ) : (
                      <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 600 }}>
                        ✓ Revisada
                      </span>
                    )}

                    {ipsBloqueadas.some((b) => b.ip === a.ip) && (
                      <button
                        type="button"
                        onClick={() => handleDesbloquearIp(a.ip)}
                        style={{
                          padding: "5px 10px",
                          borderRadius: 8,
                          background: "#fee2e2",
                          border: "1px solid #fca5a5",
                          color: "#991b1b",
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        🔓 Desbloquear IP
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* =========================================================================
          POLÍTICAS DE SEGURIDAD ACTIVAS (ISO 27001 Y OWASP)
          ========================================================================= */}
      <div
        style={{
          background: "#f8fafc",
          borderRadius: 16,
          border: "1.5px solid #e2e8f0",
          padding: "20px 22px",
        }}
      >
        <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: "#166534" }}>
          Políticas de Seguridad Institucional Aplicadas
        </h4>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 12,
            fontSize: 12.5,
            color: "#475569",
          }}
        >
          <div>
            <strong>1. Control de Acceso Estricto (RBAC):</strong> Las rutas <code>/admin</code> y <code>/api/admin</code> exigen sesión con rol verificado por clave criptográfica HMAC SHA-256. Usuarios comunes son expulsados y registrados.
          </div>
          <div>
            <strong>2. Bloqueo Automático (Jail):</strong> 3 peticiones sospechosas en menos de 10 minutos activan un baneo temporal de 30 minutos por IP y usuario sin intervención manual requerida.
          </div>
          <div>
            <strong>3. Anti-CSRF y Anti-XSS:</strong> Peticiones mutantes de orígenes cruzados y parámetros con etiquetas <code>&lt;script&gt;</code> o sentencias SQL son descartados automáticamente.
          </div>
          <div>
            <strong>4. Auditoría Continua:</strong> Todas las alertas quedan archivadas en disco y notificadas en la cabecera del panel administrativo.
          </div>
        </div>
      </div>
    </div>
  );
}
