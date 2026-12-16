"use client";

import React, { useEffect, useState } from "react";

interface UsuarioSuper {
  id: number;
  nombre: string;
  dni: string;
  telefono: string;
  direccion: string;
  nroUsuario: string;
  gmail: string;
  foto: string | null;
  metodoRegistro: string;
  esGoogle: boolean;
  esMedico?: boolean;
  esAdmin: boolean;
  esSuperadmin?: boolean;
  rol: string;
  cantOrdenes: number;
  ordenesRecientes: Array<{
    id: number;
    fecha: string;
    horaSalida: string;
    destino: string;
    motivo: string;
    estado: string;
  }>;
}

interface PasajeroViaje {
  id: number;
  nombre: string;
  dni: string;
  telefono: string;
  direccionRetiro: string;
  acompanante: boolean;
  estado: string;
  motivo: string;
}

interface ViajeSuper {
  id: number;
  origenTipo: string;
  partida: string;
  destino: string;
  fecha: string;
  horaSalida: string;
  vehiculo: string;
  transporteId: number;
  capacidad: number;
  lugaresOcupados: number;
  lugaresDisponibles: number;
  esExclusivo: boolean;
  publicoEnWeb: boolean;
  estadoViaje: string;
  totalPasajeros: number;
  pasajeros: PasajeroViaje[];
}

interface StatsSuper {
  totalUsuarios: number;
  totalUsuariosGoogle: number;
  totalUsuariosCredenciales: number;
  totalAdmins: number;
  totalViajes: number;
  totalViajesActivos: number;
  totalViajesConcluidos: number;
  totalSolicitudes: number;
  totalVehiculos: number;
}

export default function ModuloUsuariosViajesAdmin() {
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [stats, setStats] = useState<StatsSuper | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioSuper[]>([]);
  const [viajes, setViajes] = useState<ViajeSuper[]>([]);
  const [eliminandoId, setEliminandoId] = useState<number | null>(null);

  // Pestaña activa: "usuarios" | "viajes"
  const [pestanaActiva, setPestanaActiva] = useState<"usuarios" | "viajes">("usuarios");

  // Filtros de usuarios
  const [busquedaUsuario, setBusquedaUsuario] = useState("");
  const [filtroTipoUsuario, setFiltroTipoUsuario] = useState<"todos" | "google" | "credenciales" | "admins" | "medicos">("todos");
  const [usuarioDetalle, setUsuarioDetalle] = useState<UsuarioSuper | null>(null);

  // Filtros de viajes
  const [busquedaViaje, setBusquedaViaje] = useState("");
  const [filtroEstadoViaje, setFiltroEstadoViaje] = useState<"todos" | "activos" | "concluidos" | "exclusivos">("todos");
  const [viajeDetalle, setViajeDetalle] = useState<ViajeSuper | null>(null);

  useEffect(() => {
    cargarDatos();
  }, []);

  async function cargarDatos() {
    setCargando(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/superadmin");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setErrorMsg(err.error || "Error al cargar la información consolidada de usuarios y viajes.");
        return;
      }
      const data = await res.json();
      setCurrentUserId(data.currentUserId ?? null);
      setStats(data.stats);
      setUsuarios(data.usuarios || []);
      setViajes(data.viajes || []);
    } catch {
      setErrorMsg("Error de conexión al cargar los datos del módulo.");
    } finally {
      setCargando(false);
    }
  }

  const handleCambiarRol = async (usuarioId: number, nuevoRol: "comun" | "medico" | "admin" | "super") => {
    try {
      const res = await fetch("/api/superadmin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cambiar_rol", usuarioId, nuevoRol }),
      });
      if (res.ok) {
        setUsuarios((prev) =>
          prev.map((u) =>
            u.id === usuarioId
              ? {
                ...u,
                rol: nuevoRol,
                esMedico: nuevoRol === "medico",
                esAdmin: nuevoRol === "admin" || nuevoRol === "super",
                esSuperadmin: nuevoRol === "super",
              }
              : u
          )
        );
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "No se pudo cambiar el rol del usuario.");
      }
    } catch {
      alert("Error de conexión al actualizar el rol.");
    }
  };

  const handleEliminarUsuario = async (u: UsuarioSuper) => {
    if (currentUserId && u.id === currentUserId) {
      alert("No podés eliminar tu propia cuenta mientras estás conectado.");
      return;
    }

    const identificador = u.dni ? `DNI ${u.dni}` : u.gmail || `ID #${u.id}`;
    const confirmado = confirm(
      `¿Eliminar definitivamente al usuario "${u.nombre}" (${identificador})?\n\nEsta acción borrará su cuenta y perfil del sistema. Sus solicitudes de traslado registradas quedarán desvinculadas sin eliminarse de los historiales de viaje.`
    );
    if (!confirmado) return;

    setEliminandoId(u.id);
    try {
      const res = await fetch("/api/superadmin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "eliminar_usuario", usuarioId: u.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        alert(data.error || "No se pudo eliminar el usuario.");
        return;
      }

      setUsuarios((prev) => prev.filter((item) => item.id !== u.id));
      setStats((prev) =>
        prev
          ? {
              ...prev,
              totalUsuarios: Math.max(0, prev.totalUsuarios - 1),
              totalUsuariosGoogle: u.esGoogle
                ? Math.max(0, prev.totalUsuariosGoogle - 1)
                : prev.totalUsuariosGoogle,
              totalUsuariosCredenciales: !u.esGoogle
                ? Math.max(0, prev.totalUsuariosCredenciales - 1)
                : prev.totalUsuariosCredenciales,
              totalAdmins: u.esAdmin
                ? Math.max(0, prev.totalAdmins - 1)
                : prev.totalAdmins,
            }
          : prev
      );
      if (usuarioDetalle?.id === u.id) {
        setUsuarioDetalle(null);
      }
    } catch {
      alert("Error de conexión al eliminar el usuario.");
    } finally {
      setEliminandoId(null);
    }
  };

  // Filtrado de Usuarios
  const usuariosFiltrados = usuarios.filter((u) => {
    const q = busquedaUsuario.toLowerCase().trim();
    if (q) {
      const coincide =
        u.nombre.toLowerCase().includes(q) ||
        u.dni.toLowerCase().includes(q) ||
        u.telefono.toLowerCase().includes(q) ||
        u.direccion.toLowerCase().includes(q) ||
        u.nroUsuario.toLowerCase().includes(q) ||
        u.gmail.toLowerCase().includes(q);
      if (!coincide) return false;
    }

    if (filtroTipoUsuario === "google" && !u.esGoogle) return false;
    if (filtroTipoUsuario === "credenciales" && u.esGoogle) return false;
    if (filtroTipoUsuario === "admins" && !u.esAdmin) return false;
    if (filtroTipoUsuario === "medicos" && u.rol !== "medico" && !u.esMedico) return false;

    return true;
  });

  // Filtrado de Viajes
  const viajesFiltrados = viajes.filter((v) => {
    const q = busquedaViaje.toLowerCase().trim();
    if (q) {
      const coincide =
        v.destino.toLowerCase().includes(q) ||
        v.partida.toLowerCase().includes(q) ||
        v.vehiculo.toLowerCase().includes(q) ||
        v.fecha.includes(q) ||
        (v.horaSalida && v.horaSalida.includes(q)) ||
        String(v.id).includes(q);
      if (!coincide) return false;
    }

    if (filtroEstadoViaje === "activos" && v.origenTipo !== "programado") return false;
    if (filtroEstadoViaje === "concluidos" && v.origenTipo !== "concluido") return false;
    if (filtroEstadoViaje === "exclusivos" && !v.esExclusivo) return false;

    return true;
  });

  // Exportar Usuarios a CSV
  function exportarUsuariosCSV() {
    const encabezados = [
      "ID",
      "Nombre",
      "DNI",
      "Teléfono",
      "Nro Socio / Usuario",
      "Email",
      "Dirección",
      "Método Registro",
      "Rol",
      "Cant. Solicitudes",
    ];

    const filas = usuariosFiltrados.map((u) => [
      u.id,
      `"${u.nombre.replace(/"/g, '""')}"`,
      `"${u.dni}"`,
      `"${u.telefono}"`,
      `"${u.nroUsuario}"`,
      `"${u.gmail}"`,
      `"${u.direccion.replace(/"/g, '""')}"`,
      `"${u.metodoRegistro}"`,
      `"${u.rol}"`,
      u.cantOrdenes,
    ]);

    const csvContent = "\uFEFF" + [encabezados.join(";"), ...filas.map((f) => f.join(";"))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Usuarios_Registrados_CEZ_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Exportar Viajes a CSV
  function exportarViajesCSV() {
    const encabezados = [
      "ID",
      "Fecha",
      "Hora Salida",
      "Origen",
      "Destino",
      "Vehículo",
      "Tipo Viaje",
      "Estado",
      "Ocupación",
      "Capacidad",
      "Total Pasajeros",
    ];

    const filas = viajesFiltrados.map((v) => [
      v.id,
      v.fecha,
      v.horaSalida,
      `"${v.partida.replace(/"/g, '""')}"`,
      `"${v.destino.replace(/"/g, '""')}"`,
      `"${v.vehiculo}"`,
      v.esExclusivo ? "Exclusivo" : "Regular",
      `"${v.estadoViaje}"`,
      v.lugaresOcupados,
      v.capacidad,
      v.totalPasajeros,
    ]);

    const csvContent = "\uFEFF" + [encabezados.join(";"), ...filas.map((f) => f.join(";"))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Todos_Los_Viajes_CEZ_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (cargando) {
    return (
      <div style={{ padding: "40px 20px", textAlign: "center" }}>
        <div
          style={{
            width: 36,
            height: 36,
            border: "3px solid #bbf7d0",
            borderTopColor: "#166534",
            borderRadius: "50%",
            animation: "spin 0.8s linear infinite",
            margin: "0 auto 12px",
          }}
        />
        <p style={{ color: "#475569", fontSize: 14, fontWeight: 700 }}>
          Cargando base unificada de usuarios y auditoría de viajes...
        </p>
      </div>
    );
  }

  return (
    <div style={{ width: "100%" }}>
      {/* CABECERA DEL MÓDULO */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 20,
          paddingBottom: 16,
          borderBottom: "1px solid #f1f5f9",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                color: "#166534",
                background: "#dcfce7",
                padding: "2px 8px",
                borderRadius: 999,
                textTransform: "uppercase",
              }}
            >
              MÓDULO 07
            </span>
            <span style={{ fontSize: 12, color: "#64748b" }}>Cooperativa Eléctrica de Zárate</span>
          </div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#0f172a" }}>
            Base General de Usuarios y Auditoría de Viajes
          </h2>
          <p style={{ margin: "2px 0 0", fontSize: 13, color: "#64748b" }}>
            Visualización integral de todos los afiliados registrados y el registro maestro de viajes creados.
          </p>
        </div>

        <button
          type="button"
          onClick={cargarDatos}
          style={{
            padding: "8px 14px",
            borderRadius: 8,
            border: "1px solid #cbd5e1",
            background: "#ffffff",
            color: "#334155",
            fontSize: 12.5,
            fontWeight: 700,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
          Actualizar Datos
        </button>
      </div>

      {errorMsg && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
            fontSize: 13,
            fontWeight: 600,
            marginBottom: 16,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* TARJETAS RESUMEN DE INDICADORES (KPIS) */}
      {stats && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginBottom: 20,
          }}
        >
          <div style={{ background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", padding: "14px 16px" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
              Total Usuarios Registrados
            </span>
            <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
              {stats.totalUsuarios}
            </div>
            <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
              <strong>{stats.totalUsuariosGoogle}</strong> Google · <strong>{stats.totalUsuariosCredenciales}</strong> Credenciales
            </div>
          </div>

          <div style={{ background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", padding: "14px 16px" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
              Total Viajes Creados
            </span>
            <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
              {stats.totalViajes}
            </div>
            <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
              <strong>{stats.totalViajesActivos}</strong> activos · <strong>{stats.totalViajesConcluidos}</strong> en historial
            </div>
          </div>

          <div style={{ background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", padding: "14px 16px" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
              Total Pasajes / Solicitudes
            </span>
            <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
              {stats.totalSolicitudes}
            </div>
            <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
              Traslados y solicitudes registradas en la plataforma
            </div>
          </div>

          <div style={{ background: "#f8fafc", borderRadius: 12, border: "1px solid #e2e8f0", padding: "14px 16px" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>
              Flota de Vehículos
            </span>
            <div style={{ fontSize: 24, fontWeight: 900, color: "#0f172a", marginTop: 2 }}>
              {stats.totalVehiculos}
            </div>
            <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
              Remises y Trafics disponibles
            </div>
          </div>
        </div>
      )}

      {/* SELECTOR DE SUB-PESTAÑAS */}
      <div
        style={{
          display: "flex",
          gap: 10,
          borderBottom: "2px solid #e2e8f0",
          marginBottom: 20,
        }}
      >
        <button
          type="button"
          onClick={() => setPestanaActiva("usuarios")}
          style={{
            padding: "10px 18px",
            border: "none",
            borderBottom: pestanaActiva === "usuarios" ? "3px solid #166534" : "3px solid transparent",
            background: "transparent",
            color: pestanaActiva === "usuarios" ? "#166534" : "#64748b",
            fontWeight: 800,
            fontSize: 14,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            marginBottom: -2,
            transition: "all 0.15s ease",
          }}
        >
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>Todos los Usuarios Registrados</span>
          <span
            style={{
              padding: "2px 7px",
              borderRadius: 999,
              background: pestanaActiva === "usuarios" ? "#dcfce7" : "#f1f5f9",
              color: pestanaActiva === "usuarios" ? "#166534" : "#475569",
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            {usuarios.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPestanaActiva("viajes")}
          style={{
            padding: "10px 18px",
            border: "none",
            borderBottom: pestanaActiva === "viajes" ? "3px solid #166534" : "3px solid transparent",
            background: "transparent",
            color: pestanaActiva === "viajes" ? "#166534" : "#64748b",
            fontWeight: 800,
            fontSize: 14,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            marginBottom: -2,
            transition: "all 0.15s ease",
          }}
        >
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="1" y="3" width="15" height="13" />
            <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
            <circle cx="5.5" cy="18.5" r="2.5" />
            <circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
          <span>Todos los Viajes Creados</span>
          <span
            style={{
              padding: "2px 7px",
              borderRadius: 999,
              background: pestanaActiva === "viajes" ? "#dcfce7" : "#f1f5f9",
              color: pestanaActiva === "viajes" ? "#166534" : "#475569",
              fontSize: 11,
              fontWeight: 800,
            }}
          >
            {viajes.length}
          </span>
        </button>
      </div>

      {/* CONTENIDO PESTAÑA 1: USUARIOS */}
      {pestanaActiva === "usuarios" && (
        <div>
          {/* BARRA DE HERRAMIENTAS: BÚSQUEDA, FILTRO Y EXPORTAR */}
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
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", flex: 1 }}>
              {/* Input Buscador */}
              <div style={{ position: "relative", minWidth: 260, flex: 1, maxWidth: 380 }}>
                <input
                  type="text"
                  placeholder="Buscar por nombre, DNI, teléfono, email..."
                  value={busquedaUsuario}
                  onChange={(e) => setBusquedaUsuario(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px 8px 34px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    fontSize: 13,
                    boxSizing: "border-box",
                  }}
                />
                <svg
                  width={15}
                  height={15}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2"
                  style={{ position: "absolute", left: 10, top: 11 }}
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>

              {/* Filtro por tipo de usuario */}
              <select
                value={filtroTipoUsuario}
                onChange={(e) => setFiltroTipoUsuario(e.target.value as any)}
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#334155",
                  background: "#ffffff",
                }}
              >
                <option value="todos">Todos los registros ({usuarios.length})</option>
                <option value="google">Solo con Google OAuth</option>
                <option value="credenciales">Solo con Email y Contraseña</option>
                <option value="admins">Solo Administradores</option>
                <option value="medicos">Solo Médicos</option>
              </select>
            </div>

            {/* Botón Descargar CSV */}
            <button
              type="button"
              onClick={exportarUsuariosCSV}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "1px solid #86efac",
                background: "#f0fdf4",
                color: "#166534",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
              title="Descargar base de usuarios en CSV"
            >
              <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Exportar CSV ({usuariosFiltrados.length})
            </button>
          </div>

          {/* TABLA DE USUARIOS */}
          {usuariosFiltrados.length === 0 ? (
            <div
              style={{
                padding: 36,
                textAlign: "center",
                background: "#f8fafc",
                borderRadius: 12,
                border: "1.5px dashed #cbd5e1",
                color: "#64748b",
                fontSize: 13.5,
              }}
            >
              No se encontraron usuarios con los criterios de búsqueda aplicados.
            </div>
          ) : (
            <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", color: "#475569", borderBottom: "1px solid #e2e8f0" }}>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Usuario / Afiliado</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>DNI / Socio</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Contacto</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Domicilio</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Método / Rol</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800, textAlign: "center" }}>Viajes</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800, textAlign: "right" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {usuariosFiltrados.map((u, i) => (
                    <tr
                      key={`usr_${u.metodoRegistro}_${u.id}_${u.nroUsuario || ""}_${u.gmail || ""}_${i}`}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        background: i % 2 === 0 ? "#ffffff" : "#fafafa",
                      }}
                    >
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          {u.foto ? (
                            <img
                              src={u.foto}
                              alt={u.nombre}
                              style={{ width: 30, height: 30, borderRadius: "50%", objectFit: "cover" }}
                            />
                          ) : (
                            <div
                              style={{
                                width: 30,
                                height: 30,
                                borderRadius: "50%",
                                background: "#dcfce7",
                                color: "#166534",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: 800,
                                fontSize: 12,
                              }}
                            >
                              {(u.nombre || "U").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <strong style={{ color: "#0f172a", display: "block" }}>{u.nombre}</strong>
                            <span style={{ fontSize: 11, color: "#64748b" }}>ID #{u.id}</span>
                          </div>
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>{u.dni || "—"}</div>
                        <span style={{ fontSize: 11, color: "#64748b" }}>
                          {u.nroUsuario ? `Socio: ${u.nroUsuario}` : "Sin nro socio"}
                        </span>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ color: "#0f172a" }}>{u.telefono || "—"}</div>
                        <span style={{ fontSize: 11, color: "#64748b" }}>{u.gmail}</span>
                      </td>

                      <td style={{ padding: "10px 14px", maxWidth: 180 }}>
                        <span
                          style={{
                            display: "block",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            color: "#334155",
                          }}
                          title={u.direccion || "No registrada"}
                        >
                          {u.direccion || "—"}
                        </span>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <span
                            style={{
                              padding: "2px 6px",
                              borderRadius: 4,
                              background: u.esGoogle ? "#eff6ff" : "#f1f5f9",
                              color: u.esGoogle ? "#1d4ed8" : "#475569",
                              fontSize: 10,
                              fontWeight: 700,
                            }}
                          >
                            {u.metodoRegistro}
                          </span>

                          <select
                            value={u.rol || (u.esSuperadmin ? "super" : u.esAdmin ? "admin" : u.esMedico ? "medico" : "comun")}
                            onChange={(e) => handleCambiarRol(u.id, e.target.value as "comun" | "medico" | "admin" | "super")}
                            title="Cambiar rol en base de datos (comun, medico, admin, super)"
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              padding: "2px 6px",
                              borderRadius: 6,
                              border: "1px solid",
                              cursor: "pointer",
                              outline: "none",
                              background:
                                (u.rol === "super" || u.esSuperadmin)
                                  ? "#f3e8ff"
                                  : (u.rol === "admin" || u.esAdmin)
                                    ? "#fef08a"
                                    : (u.rol === "medico" || u.esMedico)
                                      ? "#e0f2fe"
                                      : "#f8fafc",
                              color:
                                (u.rol === "super" || u.esSuperadmin)
                                  ? "#6b21a8"
                                  : (u.rol === "admin" || u.esAdmin)
                                    ? "#854d0e"
                                    : (u.rol === "medico" || u.esMedico)
                                      ? "#0369a1"
                                      : "#475569",
                              borderColor:
                                (u.rol === "super" || u.esSuperadmin)
                                  ? "#d8b4fe"
                                  : (u.rol === "admin" || u.esAdmin)
                                    ? "#fde047"
                                    : (u.rol === "medico" || u.esMedico)
                                      ? "#7dd3fc"
                                      : "#cbd5e1",
                            }}
                          >
                            <option value="comun">👤 Común</option>
                            <option value="medico">🩺 Médico</option>
                            <option value="admin">⭐ Admin</option>
                            <option value="super">👑 Super</option>
                          </select>
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px", textAlign: "center" }}>
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: 999,
                            background: u.cantOrdenes > 0 ? "#ecfdf5" : "#f1f5f9",
                            color: u.cantOrdenes > 0 ? "#065f46" : "#64748b",
                            fontWeight: 800,
                            fontSize: 11.5,
                          }}
                        >
                          {u.cantOrdenes}
                        </span>
                      </td>

                      <td style={{ padding: "10px 14px", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            onClick={() => setUsuarioDetalle(u)}
                            style={{
                              padding: "5px 10px",
                              borderRadius: 6,
                              border: "1px solid #cbd5e1",
                              background: "#ffffff",
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: "#0f172a",
                              cursor: "pointer",
                            }}
                          >
                            Ver Ficha
                          </button>
                          {!(currentUserId && u.id === currentUserId) && (
                            <button
                              type="button"
                              disabled={eliminandoId === u.id}
                              onClick={() => handleEliminarUsuario(u)}
                              title={`Eliminar usuario ${u.nombre}`}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 6,
                                border: "1px solid #fecaca",
                                background: "#fef2f2",
                                fontSize: 11.5,
                                fontWeight: 700,
                                color: "#dc2626",
                                cursor: eliminandoId === u.id ? "not-allowed" : "pointer",
                                opacity: eliminandoId === u.id ? 0.6 : 1,
                              }}
                            >
                              {eliminandoId === u.id ? "Eliminando..." : "Eliminar"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CONTENIDO PESTAÑA 2: VIAJES */}
      {pestanaActiva === "viajes" && (
        <div>
          {/* BARRA DE HERRAMIENTAS DE VIAJES */}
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
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", flex: 1 }}>
              <div style={{ position: "relative", minWidth: 260, flex: 1, maxWidth: 380 }}>
                <input
                  type="text"
                  placeholder="Buscar por destino, origen, vehículo, fecha..."
                  value={busquedaViaje}
                  onChange={(e) => setBusquedaViaje(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "8px 12px 8px 34px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    fontSize: 13,
                    boxSizing: "border-box",
                  }}
                />
                <svg
                  width={15}
                  height={15}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2"
                  style={{ position: "absolute", left: 10, top: 11 }}
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>

              <select
                value={filtroEstadoViaje}
                onChange={(e) => setFiltroEstadoViaje(e.target.value as any)}
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#334155",
                  background: "#ffffff",
                }}
              >
                <option value="todos">Todos los viajes ({viajes.length})</option>
                <option value="activos">Solo Viajes Activos / Programados</option>
                <option value="concluidos">Solo Historial de Concluidos</option>
                <option value="exclusivos">Solo Viajes Exclusivos</option>
              </select>
            </div>

            <button
              type="button"
              onClick={exportarViajesCSV}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "1px solid #86efac",
                background: "#f0fdf4",
                color: "#166534",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
              title="Descargar registro de viajes en CSV"
            >
              <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Exportar CSV ({viajesFiltrados.length})
            </button>
          </div>

          {/* TABLA DE VIAJES */}
          {viajesFiltrados.length === 0 ? (
            <div
              style={{
                padding: 36,
                textAlign: "center",
                background: "#f8fafc",
                borderRadius: 12,
                border: "1.5px dashed #cbd5e1",
                color: "#64748b",
                fontSize: 13.5,
              }}
            >
              No se encontraron viajes con los criterios de búsqueda aplicados.
            </div>
          ) : (
            <div style={{ overflowX: "auto", border: "1px solid #e2e8f0", borderRadius: 12 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "#f8fafc", color: "#475569", borderBottom: "1px solid #e2e8f0" }}>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>ID / Fecha</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Horario</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Itinerario (Origen → Destino)</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Móvil / Capacidad</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800 }}>Tipo / Estado</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800, textAlign: "center" }}>Pasajeros</th>
                    <th style={{ padding: "10px 14px", fontWeight: 800, textAlign: "right" }}>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {viajesFiltrados.map((v, i) => (
                    <tr
                      key={`${v.origenTipo}_${v.id}_${i}`}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        background: i % 2 === 0 ? "#ffffff" : "#fafafa",
                      }}
                    >
                      <td style={{ padding: "10px 14px" }}>
                        <strong style={{ color: "#0f172a", display: "block" }}>Viaje #{v.id}</strong>
                        <span style={{ fontSize: 11, color: "#64748b" }}>{v.fecha}</span>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: 6,
                            background: "#f1f5f9",
                            color: "#0f172a",
                            fontWeight: 800,
                            fontSize: 11.5,
                          }}
                        >
                          {v.horaSalida} hs
                        </span>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ color: "#0f172a", fontWeight: 700 }}>{v.destino}</div>
                        <span style={{ fontSize: 11, color: "#64748b" }}>Desde: {v.partida}</span>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ fontWeight: 600, color: "#0f172a" }}>{v.vehiculo}</div>
                        <span style={{ fontSize: 11, color: "#64748b" }}>
                          {v.lugaresOcupados} / {v.capacidad} asientos ocupados
                        </span>
                      </td>

                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                          <span
                            style={{
                              padding: "2px 6px",
                              borderRadius: 4,
                              background: v.origenTipo === "programado" ? "#ecfdf5" : "#f1f5f9",
                              color: v.origenTipo === "programado" ? "#065f46" : "#475569",
                              fontSize: 10.5,
                              fontWeight: 700,
                            }}
                          >
                            {v.estadoViaje}
                          </span>
                          {v.esExclusivo && (
                            <span
                              style={{
                                padding: "2px 6px",
                                borderRadius: 4,
                                background: "#fef3c7",
                                color: "#92400e",
                                fontSize: 10.5,
                                fontWeight: 800,
                              }}
                            >
                              Exclusivo
                            </span>
                          )}
                        </div>
                      </td>

                      <td style={{ padding: "10px 14px", textAlign: "center" }}>
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: 999,
                            background: v.totalPasajeros > 0 ? "#ecfdf5" : "#f1f5f9",
                            color: v.totalPasajeros > 0 ? "#065f46" : "#64748b",
                            fontWeight: 800,
                            fontSize: 11.5,
                          }}
                        >
                          {v.totalPasajeros}
                        </span>
                      </td>

                      <td style={{ padding: "10px 14px", textAlign: "right" }}>
                        <button
                          type="button"
                          onClick={() => setViajeDetalle(v)}
                          style={{
                            padding: "5px 10px",
                            borderRadius: 6,
                            border: "1px solid #cbd5e1",
                            background: "#ffffff",
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: "#0f172a",
                            cursor: "pointer",
                          }}
                        >
                          Ver Pasajeros
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL: FICHA DETALLADA DEL USUARIO */}
      {usuarioDetalle && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setUsuarioDetalle(null)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              maxWidth: 600,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 24,
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {usuarioDetalle.foto ? (
                  <img
                    src={usuarioDetalle.foto}
                    alt={usuarioDetalle.nombre}
                    style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
                  />
                ) : (
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: "50%",
                      background: "#dcfce7",
                      color: "#166534",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: 18,
                    }}
                  >
                    {(usuarioDetalle.nombre || "U").charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#0f172a" }}>
                    {usuarioDetalle.nombre}
                  </h3>
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    ID #{usuarioDetalle.id} · {usuarioDetalle.rol}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setUsuarioDetalle(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: 18,
                  cursor: "pointer",
                  color: "#64748b",
                  padding: "4px 8px",
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
                padding: 14,
                background: "#f8fafc",
                borderRadius: 10,
                border: "1px solid #e2e8f0",
                marginBottom: 20,
                fontSize: 13,
              }}
            >
              <div>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>DNI</span>
                <strong style={{ color: "#0f172a" }}>{usuarioDetalle.dni || "No especificado"}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>N° DE SOCIO</span>
                <strong style={{ color: "#0f172a" }}>{usuarioDetalle.nroUsuario || "Sin número"}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>TELÉFONO</span>
                <strong style={{ color: "#0f172a" }}>{usuarioDetalle.telefono || "No especificado"}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>CORREO ELECTRÓNICO</span>
                <strong style={{ color: "#0f172a" }}>{usuarioDetalle.gmail}</strong>
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>DOMICILIO DECLARADO</span>
                <strong style={{ color: "#0f172a" }}>{usuarioDetalle.direccion || "No especificado"}</strong>
              </div>
            </div>

            <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: "#0f172a" }}>
              Historial de Solicitudes ({usuarioDetalle.ordenesRecientes.length})
            </h4>

            {usuarioDetalle.ordenesRecientes.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>Este usuario aún no tiene solicitudes registradas.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {usuarioDetalle.ordenesRecientes.map((ord, ordIdx) => (
                  <div
                    key={`ord_${ord.id}_${ordIdx}`}
                    style={{
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                      background: "#fafafa",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 12.5,
                    }}
                  >
                    <div>
                      <strong style={{ color: "#0f172a" }}>{ord.destino}</strong>
                      <div style={{ fontSize: 11, color: "#64748b" }}>
                        Fecha: {ord.fecha} · {ord.horaSalida} hs {ord.motivo ? `· ${ord.motivo}` : ""}
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "2px 6px",
                        borderRadius: 4,
                        fontSize: 11,
                        fontWeight: 700,
                        background:
                          ord.estado === "Aceptada"
                            ? "#ecfdf5"
                            : ord.estado === "Rechazada"
                              ? "#fef2f2"
                              : "#fffbeb",
                        color:
                          ord.estado === "Aceptada"
                            ? "#065f46"
                            : ord.estado === "Rechazada"
                              ? "#991b1b"
                              : "#92400e",
                      }}
                    >
                      {ord.estado}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              {!(currentUserId && usuarioDetalle.id === currentUserId) ? (
                <button
                  type="button"
                  disabled={eliminandoId === usuarioDetalle.id}
                  onClick={() => handleEliminarUsuario(usuarioDetalle)}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 8,
                    border: "1px solid #fecaca",
                    background: "#fef2f2",
                    color: "#dc2626",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: eliminandoId === usuarioDetalle.id ? "not-allowed" : "pointer",
                    opacity: eliminandoId === usuarioDetalle.id ? 0.6 : 1,
                  }}
                >
                  {eliminandoId === usuarioDetalle.id ? "Eliminando..." : "Eliminar Usuario"}
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setUsuarioDetalle(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: "#166534",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cerrar Ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: LISTADO COMPLETO DE PASAJEROS DEL VIAJE */}
      {viajeDetalle && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
          onClick={() => setViajeDetalle(null)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              maxWidth: 680,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: 24,
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    padding: "2px 6px",
                    borderRadius: 4,
                    background: "#f1f5f9",
                    color: "#475569",
                  }}
                >
                  MANIFIESTO DE PASAJEROS
                </span>
                <h3 style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 800, color: "#0f172a" }}>
                  Viaje #{viajeDetalle.id}: Zárate → {viajeDetalle.destino}
                </h3>
                <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "#64748b" }}>
                  Fecha: {viajeDetalle.fecha} · Salida: {viajeDetalle.horaSalida} hs · {viajeDetalle.vehiculo}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setViajeDetalle(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  fontSize: 18,
                  cursor: "pointer",
                  color: "#64748b",
                  padding: "4px 8px",
                }}
              >
                ✕
              </button>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: 10,
                padding: 12,
                background: "#f8fafc",
                borderRadius: 10,
                border: "1px solid #e2e8f0",
                marginBottom: 18,
                fontSize: 12.5,
              }}
            >
              <div>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>VEHÍCULO</span>
                <strong style={{ color: "#0f172a" }}>{viajeDetalle.vehiculo}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>CAPACIDAD TOTAL</span>
                <strong style={{ color: "#0f172a" }}>{viajeDetalle.capacidad} asientos</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", fontSize: 11, fontWeight: 700, display: "block" }}>PASAJEROS ASIGNADOS</span>
                <strong style={{ color: "#166534" }}>{viajeDetalle.totalPasajeros} personas</strong>
              </div>
            </div>

            <h4 style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 800, color: "#0f172a" }}>
              Nómina de Pasajeros ({viajeDetalle.pasajeros.length})
            </h4>

            {viajeDetalle.pasajeros.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                No hay solicitudes de pasajeros registradas para este viaje o ya fue archivado.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {viajeDetalle.pasajeros.map((p, idx) => (
                  <div
                    key={`pasajero_${p.id}_${p.dni || ""}_${idx}`}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      border: "1px solid #e2e8f0",
                      background: "#fafafa",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      fontSize: 13,
                    }}
                  >
                    <div>
                      <strong style={{ display: "block", color: "#0f172a" }}>
                        {idx + 1}. {p.nombre} {p.acompanante && "(+ 1 Acompañante)"}
                      </strong>
                      <div style={{ fontSize: 11.5, color: "#475569", marginTop: 2 }}>
                        DNI: {p.dni || "—"} · Tel: {p.telefono || "—"}
                      </div>
                      {p.direccionRetiro && (
                        <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
                          Retiro a domicilio: {p.direccionRetiro}
                        </div>
                      )}
                      {p.motivo && (
                        <div style={{ fontSize: 11.5, color: "#166534", marginTop: 2 }}>
                          Motivo: {p.motivo}
                        </div>
                      )}
                    </div>

                    <span
                      style={{
                        padding: "2px 7px",
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        background:
                          p.estado === "Aceptada"
                            ? "#ecfdf5"
                            : p.estado === "Rechazada"
                              ? "#fef2f2"
                              : "#fffbeb",
                        color:
                          p.estado === "Aceptada"
                            ? "#065f46"
                            : p.estado === "Rechazada"
                              ? "#991b1b"
                              : "#92400e",
                      }}
                    >
                      {p.estado}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 20, textAlign: "right" }}>
              <button
                type="button"
                onClick={() => setViajeDetalle(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 8,
                  border: "none",
                  background: "#166534",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cerrar Manifiesto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
