"use client";

import React, { useState } from "react";

export interface ModuloInfo {
  id: "1" | "2" | "3" | "4" | "5" | "6";
  numero: number;
  icono: string;
  nombre: string;
  subtitulo: string;
  paraQueSirve: string;
  funcionesClave: string[];
  destacadoColor: {
    bg: string;
    border: string;
    badgeBg: string;
    badgeColor: string;
  };
}

export const MODULOS_SISTEMA: ModuloInfo[] = [
  {
    id: "1",
    numero: 1,
    icono: "🗺️",
    nombre: "Crear Nuevo Viaje y Trazar Recorrido",
    subtitulo: "Planificación y publicación de traslados regulares",
    paraQueSirve:
      "Permite planificar, configurar y dar de alta nuevos viajes programados para la comunidad. Define los traslados regulares que se publican en el portal web público para que los vecinos puedan consultar y reservar su lugar.",
    funcionesClave: [
      "Asignar vehículo de la flota y verificar la disponibilidad de asientos.",
      "Definir punto de partida y llegada mediante paradas frecuentes o el mapa interactivo.",
      "Trazar y visualizar el recorrido geográfico con geocodificación de calles.",
      "Configurar fecha del viaje, horario exacto de partida y horario estimado de regreso.",
      "Publicación instantánea para que quede habilitado a reservas ciudadanas.",
    ],
    destacadoColor: {
      bg: "#f0fdf4",
      border: "#86efac",
      badgeBg: "#dcfce7",
      badgeColor: "#166534",
    },
  },
  {
    id: "2",
    numero: 2,
    icono: "🚐",
    nombre: "Viajes Diarios en Curso (Servicios del Día)",
    subtitulo: "Monitoreo en tiempo real y finalización de viajes",
    paraQueSirve:
      "Funciona como el centro de control operativo de los viajes programados y activos. Permite a los coordinadores supervisar la ocupación de cada vehículo en tiempo real y dar por concluidos los servicios una vez finalizados.",
    funcionesClave: [
      "Diferenciar y filtrar entre viajes programados regulares (abiertos a reservas) y viajes exclusivos asignados a demanda.",
      "Monitorear en vivo la ocupación de asientos (lugares totales, ocupados y disponibles).",
      "Consultar el listado rápido de pasajeros confirmados en cada unidad.",
      "Alternar la modalidad del viaje entre programado y exclusivo con un solo clic.",
      "Acción 'Concluir Viaje': finaliza el servicio, guarda la nómina final y transfiere el registro al historial general.",
      "Liberación automática de la unidad para futuros traslados.",
      "Alertas visuales de vehículos con capacidad completa o próximos a salir.",
    ],
    destacadoColor: {
      bg: "#eff6ff",
      border: "#93c5fd",
      badgeBg: "#dbeafe",
      badgeColor: "#1e40af",
    },
  },
  {
    id: "3",
    numero: 3,
    icono: "📋",
    nombre: "Solicitudes Entrantes y Traslados Exclusivos (A Demanda)",
    subtitulo: "Atención de pedidos especiales de vecinos",
    paraQueSirve:
      "Centraliza las solicitudes de aquellos vecinos que requieren traslados especiales fuera de los cronogramas regulares o en horarios específicos para turnos médicos complejos.",
    funcionesClave: [
      "Recepción y revisión de solicitudes pendientes con fecha, horario y destino requerido.",
      "Acción 'Asignar a Viaje Existente': incorpora al vecino a un viaje diario activo que cubra la ruta con cupos libres.",
      "Acción 'Crear Viaje Exclusivo': crea de forma inmediata un nuevo servicio dedicado y exclusivo para esa persona y fecha.",
      "Rechazo fundado: permite ingresar un motivo formal explicativo que se notifica de manera automática por correo al solicitante.",
    ],
    destacadoColor: {
      bg: "#fefce8",
      border: "#fde047",
      badgeBg: "#fef9c3",
      badgeColor: "#854d0e",
    },
  },
  {
    id: "4",
    numero: 4,
    icono: "👥",
    nombre: "Gestión de Pasajeros y Asignación de Cupos",
    subtitulo: "Auditoría de reservas, órdenes médicas y aprobaciones",
    paraQueSirve:
      "Es el núcleo de verificación de pasajeros vinculados a cada viaje. Permite auditar la documentación sanitaria aportada, confirmar las reservas y reorganizar pasajeros según sea necesario.",
    funcionesClave: [
      "Filtros avanzados por viaje asignado, estado (Aceptada, Pendiente, Rechazada) o DNI/Nombre.",
      "Inspección de documentación adjunta (fotos de órdenes médicas, turnos hospitalarios y DNI).",
      "Aprobación de turnos: reserva formal del asiento y envío automático del comprobante formal con logo institucional por correo.",
      "Reubicación flexible: permite mover solicitudes entre diferentes viajes diarios o vehículos.",
      "Gestión de acompañantes registrados (1 o 2 plazas por solicitud).",
    ],
    destacadoColor: {
      bg: "#faf5ff",
      border: "#d8b4fe",
      badgeBg: "#f3e8ff",
      badgeColor: "#6b21a8",
    },
  },
  {
    id: "5",
    numero: 5,
    icono: "📜",
    nombre: "Historial de Viajes Concluidos y Auditoría",
    subtitulo: "Archivo permanente y registro histórico de traslados",
    paraQueSirve:
      "Almacena el registro histórico inmutable de todos los traslados sociales realizados por la Cooperativa. Es esencial para auditorías internas, estadísticas de asistencia social y reportes de cobertura sanitaria.",
    funcionesClave: [
      "Buscador histórico por fecha, trayecto, pasajero o tipo de unidad.",
      "Ficha de auditoría con la nómina detallada de todos los vecinos que viajaron en cada servicio.",
      "Registro de fechas de inicio, conclusión y trazabilidad del chofer/vehículo.",
      "Herramientas de depuración y resguardo de datos según políticas institucionales.",
    ],
    destacadoColor: {
      bg: "#f8fafc",
      border: "#cbd5e1",
      badgeBg: "#e2e8f0",
      badgeColor: "#334155",
    },
  },
  {
    id: "6",
    numero: 6,
    icono: "🚗",
    nombre: "Gestión de Flota y Parque Automotor",
    subtitulo: "Control de vehículos, capacidades y asignaciones",
    paraQueSirve:
      "Permite administrar las unidades de transporte de la Cooperativa asignadas a servicios sociales, controlando su capacidad de asientos, tipo de vehículo y cronograma de salidas.",
    funcionesClave: [
      "Alta de nuevas unidades (combis, minibuses, utilitarios adaptados).",
      "Edición de capacidades totales y asientos disponibles.",
      "Visualización consolidada de qué viajes tiene asignados cada vehículo en la semana.",
      "Control de disponibilidad para prevenir solapamientos o sobrecargas en la flota.",
    ],
    destacadoColor: {
      bg: "#fff7ed",
      border: "#fdba74",
      badgeBg: "#ffedd5",
      badgeColor: "#9a3412",
    },
  },
];

interface Props {
  seccionActiva?: "1" | "2" | "3" | "4" | "5" | "6" | "todas";
  onSeleccionarModulo?: (id: "1" | "2" | "3" | "4" | "5" | "6" | "todas") => void;
}

export default function MenuExplicacionModulos({
  seccionActiva,
  onSeleccionarModulo,
}: Props) {
  const [desplegado, setDesplegado] = useState(false);
  const [moduloSeleccionado, setModuloSeleccionado] = useState<string>("todos");
  const [acordeonAbiertos, setAcordeonAbiertos] = useState<Record<string, boolean>>({
    "1": true,
    "2": false,
    "3": false,
    "4": false,
    "5": false,
    "6": false,
  });

  const toggleAcordeon = (id: string) => {
    setAcordeonAbiertos((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const expandirTodos = () => {
    const todos: Record<string, boolean> = {};
    MODULOS_SISTEMA.forEach((m) => {
      todos[m.id] = true;
    });
    setAcordeonAbiertos(todos);
  };

  const colapsarTodos = () => {
    const ninguno: Record<string, boolean> = {};
    MODULOS_SISTEMA.forEach((m) => {
      ninguno[m.id] = false;
    });
    setAcordeonAbiertos(ninguno);
  };

  const irAModulo = (id: "1" | "2" | "3" | "4" | "5" | "6") => {
    if (onSeleccionarModulo) {
      onSeleccionarModulo(id);
    }
    // Desplazamiento suave al módulo
    setTimeout(() => {
      const el = document.getElementById(`modulo-seccion-${id}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 100);
  };

  const modulosAMostrar =
    moduloSeleccionado === "todos"
      ? MODULOS_SISTEMA
      : MODULOS_SISTEMA.filter((m) => m.id === moduloSeleccionado);

  return (
    <div
      style={{
        marginBottom: 20,
        borderRadius: 14,
        background: "#ffffff",
        border: "1.5px solid #cbd5e1",
        boxShadow: "0 4px 14px rgba(0,0,0,0.03)",
        overflow: "hidden",
        transition: "all 0.2s ease-in-out",
      }}
    >
      {/* BARRA SUPERIOR / BOTÓN DESPLEGABLE PRINCIPAL */}
      <div
        onClick={() => setDesplegado(!desplegado)}
        style={{
          padding: "14px 20px",
          background: desplegado ? "#0f172a" : "#f8fafc",
          color: desplegado ? "#ffffff" : "#0f172a",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          cursor: "pointer",
          userSelect: "none",
          borderBottom: desplegado ? "1.5px solid #1e293b" : "none",
          transition: "background 0.2s, color 0.2s",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 22 }}>📖</span>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-0.2px" }}>
                Guía Rápida: Explicación de Módulos del Sistema
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 8px",
                  borderRadius: 999,
                  background: desplegado ? "#334155" : "#e2e8f0",
                  color: desplegado ? "#f8fafc" : "#475569",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Manual Operativo
              </span>
            </div>
            <div
              style={{
                fontSize: 12.5,
                marginTop: 2,
                color: desplegado ? "#94a3b8" : "#64748b",
              }}
            >
              Haga clic aquí para desplegar la explicación detallada de cada módulo y para qué funciona
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              padding: "5px 12px",
              borderRadius: 8,
              background: desplegado ? "rgba(255,255,255,0.15)" : "#e2e8f0",
              color: desplegado ? "#ffffff" : "#334155",
            }}
          >
            {desplegado ? "Ocultar Explicación ▲" : "Ver Explicación ▼"}
          </span>
        </div>
      </div>

      {/* CONTENIDO DESPLEGABLE */}
      {desplegado && (
        <div style={{ padding: "20px 22px", background: "#f8fafc" }}>
          {/* BARRA DE FILTRO Y ACCIONES DEL MENÚ DESPLEGABLE */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              paddingBottom: 16,
              marginBottom: 16,
              borderBottom: "1px solid #e2e8f0",
            }}
          >
            {/* SELECTOR DESPLEGABLE PARA FILTRAR POR MÓDULO */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <label
                htmlFor="select-modulo-guia"
                style={{ fontSize: 13, fontWeight: 700, color: "#334155" }}
              >
                🔍 Consultar módulo específico:
              </label>
              <select
                id="select-modulo-guia"
                value={moduloSeleccionado}
                onChange={(e) => setModuloSeleccionado(e.target.value)}
                style={{
                  padding: "7px 12px",
                  borderRadius: 8,
                  border: "1.5px solid #cbd5e1",
                  background: "#ffffff",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#0f172a",
                  cursor: "pointer",
                  outline: "none",
                }}
              >
                <option value="todos">📋 Ver los 6 módulos del sistema</option>
                {MODULOS_SISTEMA.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.icono} Módulo {m.numero}: {m.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* BOTONES DE CONTROL DE ACORDEÓN */}
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                onClick={expandirTodos}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#334155",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Expandir todos
              </button>
              <button
                type="button"
                onClick={colapsarTodos}
                style={{
                  padding: "6px 12px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#334155",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Colapsar todos
              </button>
            </div>
          </div>

          {/* LISTADO DE MÓDULOS CON EXPLICACIÓN Y FUNCIONAMIENTO */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {modulosAMostrar.map((mod) => {
              const abierto = acordeonAbiertos[mod.id] ?? false;
              const esSeccionActiva = seccionActiva === mod.id;

              return (
                <div
                  key={mod.id}
                  style={{
                    borderRadius: 12,
                    background: "#ffffff",
                    border: esSeccionActiva ? "2px solid #0f172a" : "1.5px solid #e2e8f0",
                    overflow: "hidden",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.02)",
                    transition: "border 0.2s ease",
                  }}
                >
                  {/* CABECERA DEL ACORDEÓN DEL MÓDULO */}
                  <div
                    onClick={() => toggleAcordeon(mod.id)}
                    style={{
                      padding: "14px 18px",
                      background: abierto ? mod.destacadoColor.bg : "#ffffff",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      borderBottom: abierto ? `1.5px solid ${mod.destacadoColor.border}` : "none",
                      transition: "background 0.15s ease",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <span style={{ fontSize: 24 }}>{mod.icono}</span>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              padding: "2px 7px",
                              borderRadius: 6,
                              background: mod.destacadoColor.badgeBg,
                              color: mod.destacadoColor.badgeColor,
                              textTransform: "uppercase",
                              letterSpacing: "0.5px",
                            }}
                          >
                            MÓDULO {mod.numero}
                          </span>
                          <span
                            style={{
                              fontSize: 15,
                              fontWeight: 800,
                              color: "#0f172a",
                            }}
                          >
                            {mod.nombre}
                          </span>
                          {esSeccionActiva && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                padding: "2px 6px",
                                borderRadius: 4,
                                background: "#0f172a",
                                color: "#ffffff",
                              }}
                            >
                              EN PANTALLA
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12.5, color: "#64748b", marginTop: 2 }}>
                          {mod.subtitulo}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          irAModulo(mod.id);
                        }}
                        style={{
                          padding: "6px 12px",
                          borderRadius: 6,
                          border: "none",
                          background: "#0f172a",
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Ir al Módulo ➔
                      </button>
                      <span style={{ fontSize: 14, color: "#64748b", fontWeight: 700 }}>
                        {abierto ? "▲" : "▼"}
                      </span>
                    </div>
                  </div>

                  {/* CUERPO DEL ACORDEÓN: EXPLICACIÓN Y DETALLES */}
                  {abierto && (
                    <div style={{ padding: "18px 20px", background: "#ffffff" }}>
                      {/* PARA QUÉ FUNCIONA */}
                      <div style={{ marginBottom: 16 }}>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            letterSpacing: "0.6px",
                            textTransform: "uppercase",
                            color: mod.destacadoColor.badgeColor,
                            marginBottom: 4,
                          }}
                        >
                          🎯 ¿Para qué funciona este módulo?
                        </div>
                        <p
                          style={{
                            margin: 0,
                            fontSize: 14,
                            lineHeight: 1.6,
                            color: "#334155",
                            fontWeight: 500,
                          }}
                        >
                          {mod.paraQueSirve}
                        </p>
                      </div>

                      {/* FUNCIONALIDADES CLAVE */}
                      <div
                        style={{
                          background: "#f8fafc",
                          borderRadius: 8,
                          border: "1px solid #e2e8f0",
                          padding: "14px 16px",
                        }}
                      >
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            letterSpacing: "0.5px",
                            textTransform: "uppercase",
                            color: "#475569",
                            marginBottom: 8,
                          }}
                        >
                          ⚡ Principales tareas y operaciones que permite realizar:
                        </div>
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: 20,
                            fontSize: 13.5,
                            color: "#334155",
                            lineHeight: 1.6,
                          }}
                        >
                          {mod.funcionesClave.map((func, idx) => (
                            <li key={idx} style={{ marginBottom: idx === mod.funcionesClave.length - 1 ? 0 : 4 }}>
                              {func}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* BOTÓN CERRAR GUÍA AL FINAL */}
          <div
            style={{
              marginTop: 18,
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <button
              type="button"
              onClick={() => setDesplegado(false)}
              style={{
                padding: "8px 16px",
                borderRadius: 8,
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#475569",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cerrar menú de ayuda ▲
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

