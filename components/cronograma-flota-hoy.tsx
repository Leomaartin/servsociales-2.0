"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import type { TransporteItem, ViajeDiarioItem, OrdenItem } from "../lib/store";

interface CronogramaFlotaHoyProps {
  transportes: TransporteItem[];
  viajesDiarios: ViajeDiarioItem[];
  ordenes: OrdenItem[];
  onSeleccionarViaje?: (viajeId: number) => void;
}

interface SegmentoHorario {
  tipo: "OCUPADO" | "LIBRE";
  horaInicio: string;
  horaFin: string;
  duracionMinutos: number;
  viaje?: ViajeDiarioItem;
  aprobados?: number;
  solicitudesTotales?: number;
}

function parseHoraMinutos(horaStr: string): number {
  if (!horaStr) return 0;
  const [h, m] = horaStr.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatearMinutos(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatearFechaLegible(fechaStr: string, hoyStr: string, mananaStr: string): string {
  if (fechaStr === hoyStr) return "Hoy";
  if (fechaStr === mananaStr) return "Mañana";

  const partes = fechaStr.split("-").map(Number);
  if (partes.length !== 3) return fechaStr;
  const [y, m, d] = partes;
  const fechaObj = new Date(y, m - 1, d);

  const diasSemana = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

  const diaSem = diasSemana[fechaObj.getDay()];
  const diaNum = String(d).padStart(2, "0");
  const mesNom = meses[m - 1];

  return `${diaSem} ${diaNum} ${mesNom}`;
}

function formatearTituloCompletoFecha(fechaStr: string, hoyStr: string, mananaStr: string): string {
  const partes = fechaStr.split("-").map(Number);
  if (partes.length !== 3) return fechaStr;
  const [y, m, d] = partes;
  const fechaObj = new Date(y, m - 1, d);

  const diasSemana = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const meses = [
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

  const diaSem = diasSemana[fechaObj.getDay()];
  const diaNum = String(d).padStart(2, "0");
  const mesNom = meses[m - 1];

  let etiquetaEspecial = "";
  if (fechaStr === hoyStr) etiquetaEspecial = " (Hoy)";
  else if (fechaStr === mananaStr) etiquetaEspecial = " (Mañana)";

  return `${diaSem} ${diaNum} de ${mesNom} de ${y}${etiquetaEspecial}`;
}

export default function CronogramaFlotaHoy({
  transportes,
  viajesDiarios,
  ordenes,
  onSeleccionarViaje,
}: CronogramaFlotaHoyProps) {
  const [horaActual, setHoraActual] = useState<Date>(() => new Date());
  const [modoVista, setModoVista] = useState<"grafico" | "detallado">("grafico");
  const [filtroVehiculoId, setFiltroVehiculoId] = useState<string>("todos");
  const [rangoExtendido, setRangoExtendido] = useState<boolean>(false);
  const [expandido, setExpandido] = useState<boolean>(true);
  const [viajeHoverId, setViajeHoverId] = useState<number | null>(null);

  // Fecha de hoy y mañana calculadas en tiempo real
  const hoyStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  const mananaStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  // Lista de fechas únicas que tienen viajes programados + Hoy
  const listaFechas = useMemo(() => {
    const conteo = new Map<string, number>();
    conteo.set(hoyStr, 0);

    viajesDiarios.forEach((v) => {
      const f = v.fecha || hoyStr;
      conteo.set(f, (conteo.get(f) || 0) + 1);
    });

    return Array.from(conteo.entries())
      .map(([fecha, total]) => ({ fecha, total }))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
  }, [viajesDiarios, hoyStr]);

  // Estado de fecha seleccionada para la línea temporal (por defecto HOY; si hoy no hay viajes y hay próximos días, salta al primero con viajes)
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string>(hoyStr);
  const autoSaltadoRef = useRef(false);

  useEffect(() => {
    if (autoSaltadoRef.current) return;
    const hayHoy = viajesDiarios.some((v) => (v.fecha || hoyStr) === hoyStr);
    if (!hayHoy && fechaSeleccionada === hoyStr) {
      const proximo = listaFechas.find((f) => f.total > 0);
      if (proximo) {
        autoSaltadoRef.current = true;
        setFechaSeleccionada(proximo.fecha);
      }
    }
  }, [viajesDiarios, listaFechas, hoyStr, fechaSeleccionada]);

  // Actualizar reloj cada 30 segundos
  useEffect(() => {
    const timer = setInterval(() => {
      setHoraActual(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const horaActualMin = horaActual.getHours() * 60 + horaActual.getMinutes();
  const horaActualStr = `${String(horaActual.getHours()).padStart(2, "0")}:${String(
    horaActual.getMinutes()
  ).padStart(2, "0")}`;

  // Navegación de días con flechas
  const cambiarDiaOffset = (offset: number) => {
    const base = fechaSeleccionada === "todas" ? hoyStr : fechaSeleccionada;
    const [y, m, d] = base.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    dateObj.setDate(dateObj.getDate() + offset);
    const nuevaStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(
      dateObj.getDate()
    ).padStart(2, "0")}`;
    setFechaSeleccionada(nuevaStr);
  };

  // Rango horario dinámico
  const { horaInicioTimeline, horaFinTimeline, horasLabels } = useMemo(() => {
    if (rangoExtendido) {
      return {
        horaInicioTimeline: 0,
        horaFinTimeline: 24,
        horasLabels: Array.from({ length: 25 }, (_, i) => `${String(i).padStart(2, "0")}:00`),
      };
    }

    let minH = 6;
    let maxH = 22;

    viajesDiarios.forEach((v) => {
      const s = parseHoraMinutos(v.horaSalida);
      const e = parseHoraMinutos(v.horaVuelta);
      const sh = Math.floor(s / 60);
      const eh = Math.ceil(e / 60);
      if (sh < minH) minH = Math.max(0, sh);
      if (eh > maxH) maxH = Math.min(24, eh);
    });

    const labels: string[] = [];
    for (let h = minH; h <= maxH; h++) {
      labels.push(`${String(h).padStart(2, "0")}:00`);
    }

    return {
      horaInicioTimeline: minH,
      horaFinTimeline: maxH,
      horasLabels: labels,
    };
  }, [viajesDiarios, rangoExtendido]);

  const duracionTotalMin = Math.max(60, (horaFinTimeline - horaInicioTimeline) * 60);

  const porcentajeHoraActual =
    ((horaActualMin - horaInicioTimeline * 60) / duracionTotalMin) * 100;
  const mostrarLineaHoraActual = porcentajeHoraActual >= 0 && porcentajeHoraActual <= 100;

  const vehiculosAMostrar = useMemo(() => {
    if (filtroVehiculoId === "todos") return transportes;
    return transportes.filter((t) => t.id === Number(filtroVehiculoId));
  }, [transportes, filtroVehiculoId]);

  // Función para construir la ocupación de la flota dividida estrictamente por una fecha específica
  const construirCronogramaParaFecha = (f: string) => {
    const viajesDeEstaFecha = viajesDiarios.filter((v) => (v.fecha || hoyStr) === f);
    const esHoy = f === hoyStr;

    const items = vehiculosAMostrar.map((tr) => {
      const viajesDelVehiculo = viajesDeEstaFecha
        .filter((v) => v.transporteId === tr.id)
        .sort((a, b) => parseHoraMinutos(a.horaSalida) - parseHoraMinutos(b.horaSalida));

      let enViajeAhora: ViajeDiarioItem | null = null;
      if (esHoy) {
        viajesDelVehiculo.forEach((v) => {
          const s = parseHoraMinutos(v.horaSalida);
          let e = parseHoraMinutos(v.horaVuelta);
          if (e <= s) e += 1440;
          if (horaActualMin >= s && horaActualMin <= e) {
            enViajeAhora = v;
          }
        });
      }

      const segmentos: SegmentoHorario[] = [];
      let cursorMin = horaInicioTimeline * 60;
      const finDiaMin = horaFinTimeline * 60;

      viajesDelVehiculo.forEach((v) => {
        const s = parseHoraMinutos(v.horaSalida);
        let e = parseHoraMinutos(v.horaVuelta);
        if (e <= s) e += 1440;

        if (s > cursorMin) {
          segmentos.push({
            tipo: "LIBRE",
            horaInicio: `${String(Math.floor(cursorMin / 60)).padStart(2, "0")}:${String(
              cursorMin % 60
            ).padStart(2, "0")}`,
            horaFin: v.horaSalida,
            duracionMinutos: s - cursorMin,
          });
        }

        const ordenesDeViaje = ordenes.filter((o) => o.viajeDiarioId === v.id);
        const aprobados = ordenesDeViaje.filter((o) => o.estado === "ACEPTADA").length;

        segmentos.push({
          tipo: "OCUPADO",
          horaInicio: v.horaSalida,
          horaFin: v.horaVuelta,
          duracionMinutos: e - s,
          viaje: v,
          aprobados,
          solicitudesTotales: ordenesDeViaje.length,
        });

        cursorMin = Math.max(cursorMin, e);
      });

      if (cursorMin < finDiaMin) {
        segmentos.push({
          tipo: "LIBRE",
          horaInicio: `${String(Math.floor(cursorMin / 60)).padStart(2, "0")}:${String(
            cursorMin % 60
          ).padStart(2, "0")}`,
          horaFin: `${String(horaFinTimeline).padStart(2, "0")}:00`,
          duracionMinutos: finDiaMin - cursorMin,
        });
      }

      const minutosOcupados = viajesDelVehiculo.reduce((acc, v) => {
        const s = parseHoraMinutos(v.horaSalida);
        let e = parseHoraMinutos(v.horaVuelta);
        if (e <= s) e += 1440;
        return acc + (e - s);
      }, 0);

      return {
        transporte: tr,
        viajes: viajesDelVehiculo,
        enViajeAhora,
        segmentos,
        minutosOcupados,
      };
    });

    const ocupadosCount = vehiculosAMostrar.filter((t) =>
      viajesDeEstaFecha.some((v) => v.transporteId === t.id)
    ).length;

    return {
      fecha: f,
      esHoy,
      viajes: viajesDeEstaFecha,
      vehiculos: items,
      ocupadosCount,
      libresCount: vehiculosAMostrar.length - ocupadosCount,
      enViajeCount: items.filter((it) => it.enViajeAhora !== null).length,
    };
  };

  // Determinar qué fechas mostrar (una sola seleccionada o todas divididas)
  const fechasAMostrar = useMemo(() => {
    if (fechaSeleccionada === "todas") {
      // Filtrar fechas que tengan al menos 1 viaje, o hoy
      return listaFechas.filter((f) => f.total > 0 || f.fecha === hoyStr).map((f) => f.fecha);
    }
    return [fechaSeleccionada];
  }, [fechaSeleccionada, listaFechas, hoyStr]);

  const datosFechas = useMemo(() => {
    return fechasAMostrar.map((f) => construirCronogramaParaFecha(f));
  }, [fechasAMostrar, vehiculosAMostrar, viajesDiarios, ordenes, horaInicioTimeline, horaFinTimeline, duracionTotalMin, horaActualMin, hoyStr]);

  const totalVehiculos = transportes.length;

  return (
    <div
      style={{
        borderRadius: 14,
        border: "1.5px solid #cbd5e1",
        background: "#ffffff",
        overflow: "hidden",
        marginBottom: 22,
        boxShadow: "0 4px 14px rgba(0,0,0,0.04)",
      }}
    >
      {/* 1. ENCABEZADO MINIMALISTA CON RELOJ EN VIVO */}
      <div
        style={{
          padding: "12px 16px",
          background: "#ffffff",
          borderBottom: "1px solid #f1f5f9",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: "#dcfce7",
              color: "#166534",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#166534"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>
                Cronograma y Ocupación de Flota
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "1px 7px",
                  borderRadius: 6,
                  background: "#f1f5f9",
                  color: "#334155",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#16a34a",
                    display: "inline-block",
                  }}
                />
                {horaActualStr} hs (en vivo)
              </span>
            </div>
            <span style={{ fontSize: 11.5, color: "#64748b" }}>
              Ocupación horaria dividida por fecha · Los viajes de cada día se visualizan en su propia jornada
            </span>
          </div>
        </div>

        {/* CONTROLES GENERALES */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div
            style={{
              display: "inline-flex",
              background: "#f1f5f9",
              padding: 2,
              borderRadius: 8,
            }}
          >
            <button
              type="button"
              onClick={() => setModoVista("grafico")}
              style={{
                padding: "5px 12px",
                borderRadius: 6,
                border: "none",
                background: modoVista === "grafico" ? "#ffffff" : "transparent",
                color: modoVista === "grafico" ? "#0f172a" : "#64748b",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: modoVista === "grafico" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              }}
            >
              Línea de Tiempo
            </button>
            <button
              type="button"
              onClick={() => setModoVista("detallado")}
              style={{
                padding: "5px 12px",
                borderRadius: 6,
                border: "none",
                background: modoVista === "detallado" ? "#ffffff" : "transparent",
                color: modoVista === "detallado" ? "#0f172a" : "#64748b",
                fontSize: 11.5,
                fontWeight: 700,
                cursor: "pointer",
                boxShadow: modoVista === "detallado" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
              }}
            >
              Horarios Detallados
            </button>
          </div>

          <button
            type="button"
            onClick={() => setExpandido(!expandido)}
            style={{
              padding: "5px 10px",
              borderRadius: 6,
              border: "1px solid #e2e8f0",
              background: "#ffffff",
              color: "#64748b",
              fontSize: 11.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {expandido ? "Plegar ▲" : "Desplegar ▼"}
          </button>
        </div>
      </div>

      {expandido && (
        <div style={{ padding: "14px 16px" }}>
          {/* 2. SELECTOR MANUAL Y FLECHAS DE DÍA */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-start",
              flexWrap: "wrap",
              gap: 10,
              padding: "10px 14px",
              background: "#f8fafc",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              marginBottom: 14,
            }}
          >
            {/* SELECTOR MANUAL Y FLECHAS DE DÍA */}
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                onClick={() => cambiarDiaOffset(-1)}
                title="Día anterior"
                style={{
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontSize: 12,
                  color: "#334155",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                ◀
              </button>

              <input
                type="date"
                value={fechaSeleccionada === "todas" ? hoyStr : fechaSeleccionada}
                onChange={(e) => {
                  if (e.target.value) {
                    setFechaSeleccionada(e.target.value);
                  }
                }}
                style={{
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontSize: 12,
                  color: "#0f172a",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              />

              <button
                type="button"
                onClick={() => cambiarDiaOffset(1)}
                title="Día siguiente"
                style={{
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontSize: 12,
                  color: "#334155",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                ▶
              </button>
            </div>
          </div>

          {/* 3. FILTROS DE VEHÍCULO Y RANGO HORARIO */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 10,
              padding: "6px 4px",
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: 12, color: "#475569" }}>
              Mostrando flota para:{" "}
              <strong style={{ color: "#0f172a" }}>
                {fechaSeleccionada === "todas"
                  ? "Todas las fechas divididas"
                  : formatearTituloCompletoFecha(fechaSeleccionada, hoyStr, mananaStr)}
              </strong>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <select
                value={filtroVehiculoId}
                onChange={(e) => setFiltroVehiculoId(e.target.value)}
                style={{
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  fontSize: 11.5,
                  color: "#334155",
                  cursor: "pointer",
                }}
              >
                <option value="todos">Todos los vehículos ({transportes.length})</option>
                {transportes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.tipo} ({t.lugaresDisp} as.)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setRangoExtendido(!rangoExtendido)}
                style={{
                  padding: "4px 10px",
                  borderRadius: 6,
                  border: "1px solid #cbd5e1",
                  background: rangoExtendido ? "#f1f5f9" : "#ffffff",
                  fontSize: 11,
                  color: "#475569",
                  cursor: "pointer",
                }}
              >
                {rangoExtendido ? "Rango: 24 hs" : "Rango: 6 a 22 hs"}
              </button>
            </div>
          </div>

          {/* 4. RENDERIZADO DE LAS JORNADAS (CADA FECHA TIENE SU PROPIA LÍNEA TEMPORAL SEPARADA) */}
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {datosFechas.map((datosFecha) => {
              const { fecha, esHoy, vehiculos, ocupadosCount, libresCount, enViajeCount } = datosFecha;

              return (
                <div
                  key={fecha}
                  style={{
                    borderRadius: 10,
                    border: esHoy ? "1.5px solid #86efac" : "1px solid #e2e8f0",
                    background: "#ffffff",
                    padding: "12px 14px",
                    boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                  }}
                >
                  {/* BARRA DE TÍTULO DE LA JORNADA */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                      paddingBottom: 8,
                      marginBottom: 10,
                      borderBottom: "1px solid #f1f5f9",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ fontSize: 13.5, color: esHoy ? "#166534" : "#0f172a" }}>
                        📅 {formatearTituloCompletoFecha(fecha, hoyStr, mananaStr)}
                      </strong>
                      {esHoy && (
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "1px 6px",
                            borderRadius: 4,
                            background: "#dcfce7",
                            color: "#166534",
                          }}
                        >
                          HOY
                        </span>
                      )}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11.5, color: "#64748b" }}>
                      <span>
                        <strong style={{ color: ocupadosCount > 0 ? "#166534" : "#64748b" }}>{ocupadosCount}</strong>{" "}
                        vehículo(s) con viajes
                      </span>
                      <span>•</span>
                      <span>
                        <strong style={{ color: "#2563eb" }}>{libresCount}</strong> libre(s)
                      </span>
                      {esHoy && enViajeCount > 0 && (
                        <>
                          <span>•</span>
                          <span style={{ color: "#b45309", fontWeight: 700 }}>
                            {enViajeCount} en viaje ahora
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* VISTA GANTT */}
                  {modoVista === "grafico" && (
                    <div style={{ overflowX: "auto" }}>
                      <div style={{ minWidth: 800 }}>
                        {/* CABECERA HORARIA */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            borderBottom: "1px solid #e2e8f0",
                            paddingBottom: 4,
                            marginBottom: 8,
                          }}
                        >
                          <div
                            style={{
                              width: 170,
                              flexShrink: 0,
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#64748b",
                              textTransform: "uppercase",
                              letterSpacing: "0.4px",
                            }}
                          >
                            Vehículo
                          </div>
                          <div
                            style={{
                              flex: 1,
                              display: "flex",
                              justifyContent: "space-between",
                              position: "relative",
                            }}
                          >
                            {horasLabels.map((hl) => (
                              <span
                                key={hl}
                                style={{
                                  fontSize: 10,
                                  fontWeight: 600,
                                  color: "#94a3b8",
                                  textAlign: "center",
                                  transform: "translateX(-50%)",
                                }}
                              >
                                {hl}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* FILAS DE CADA VEHÍCULO EN ESTA FECHA */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                          {vehiculos.map((item) => {
                            const { transporte: tr, viajes, enViajeAhora } = item;
                            const tieneViajes = viajes.length > 0;

                            return (
                              <div
                                key={tr.id}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  padding: "4px 8px",
                                  borderRadius: 8,
                                  background: tieneViajes ? "#ffffff" : "#fcfcfd",
                                  border: "1px solid #f1f5f9",
                                }}
                              >
                                {/* INFO DEL VEHÍCULO */}
                                <div
                                  style={{
                                    width: 170,
                                    flexShrink: 0,
                                    paddingRight: 10,
                                  }}
                                >
                                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <strong
                                      style={{
                                        fontSize: 12.5,
                                        color: "#1e293b",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        whiteSpace: "nowrap",
                                      }}
                                      title={tr.tipo}
                                    >
                                      {tr.tipo}
                                    </strong>
                                    <span style={{ fontSize: 11, color: "#94a3b8" }}>
                                      ({tr.lugaresDisp} as.)
                                    </span>
                                  </div>

                                  <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                                    {enViajeAhora ? (
                                      <span
                                        style={{
                                          fontSize: 9.5,
                                          fontWeight: 700,
                                          padding: "1px 5px",
                                          borderRadius: 4,
                                          background: "#fef3c7",
                                          color: "#92400e",
                                        }}
                                      >
                                        En viaje ahora
                                      </span>
                                    ) : tieneViajes ? (
                                      <span style={{ fontSize: 10, color: "#166534", fontWeight: 600 }}>
                                        {viajes.length} viaje(s) el {fecha.split("-").slice(1).reverse().join("/")}
                                      </span>
                                    ) : (
                                      <span style={{ fontSize: 10, color: "#94a3b8" }}>
                                        Libre toda esta jornada
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* PISTA HORARIA GANTT */}
                                <div
                                  style={{
                                    flex: 1,
                                    position: "relative",
                                    height: 38,
                                    background: "#f8fafc",
                                    borderRadius: 6,
                                    border: "1px solid #e2e8f0",
                                    overflow: "hidden",
                                  }}
                                >
                                  {/* LÍNEAS DE GUÍA HORARIA */}
                                  {horasLabels.map((_, idx) => {
                                    const leftPct = (idx / (horasLabels.length - 1)) * 100;
                                    return (
                                      <div
                                        key={idx}
                                        style={{
                                          position: "absolute",
                                          left: `${leftPct}%`,
                                          top: 0,
                                          bottom: 0,
                                          width: 1,
                                          background: "#f1f5f9",
                                          pointerEvents: "none",
                                        }}
                                      />
                                    );
                                  })}

                                  {/* LÍNEA ROJA DE HORA ACTUAL (SOLO VISIBLE SI ES LA JORNADA DE HOY) */}
                                  {esHoy && mostrarLineaHoraActual && (
                                    <div
                                      style={{
                                        position: "absolute",
                                        left: `${porcentajeHoraActual}%`,
                                        top: 0,
                                        bottom: 0,
                                        width: 1.5,
                                        background: "#dc2626",
                                        zIndex: 10,
                                        pointerEvents: "none",
                                      }}
                                    />
                                  )}

                                  {!tieneViajes ? (
                                    <div
                                      style={{
                                        width: "100%",
                                        height: "100%",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        color: "#94a3b8",
                                        fontSize: 11,
                                        fontStyle: "italic",
                                      }}
                                    >
                                      Disponible en base
                                    </div>
                                  ) : (
                                    viajes.map((v) => {
                                      const s = parseHoraMinutos(v.horaSalida);
                                      let e = parseHoraMinutos(v.horaVuelta);
                                      if (e <= s) e += 1440;

                                      const leftPct = Math.max(
                                        0,
                                        ((s - horaInicioTimeline * 60) / duracionTotalMin) * 100
                                      );
                                      const widthPct = Math.max(
                                        3,
                                        Math.min(100 - leftPct, ((e - s) / duracionTotalMin) * 100)
                                      );

                                      const esExclusivo = Boolean(v.esExclusivo);
                                      const ordenesDeViaje = ordenes.filter((o) => o.viajeDiarioId === v.id);
                                      const aprobados = ordenesDeViaje.filter((o) => o.estado === "ACEPTADA").length;
                                      const isHover = viajeHoverId === v.id;

                                      return (
                                        <div
                                          key={v.id}
                                          onClick={() => {
                                            if (onSeleccionarViaje) {
                                              onSeleccionarViaje(v.id);
                                            }
                                          }}
                                          onMouseEnter={() => setViajeHoverId(v.id)}
                                          onMouseLeave={() => setViajeHoverId(null)}
                                          style={{
                                            position: "absolute",
                                            left: `${leftPct}%`,
                                            width: `${widthPct}%`,
                                            top: 3,
                                            bottom: 3,
                                            borderRadius: 5,
                                            background: esExclusivo ? "#7e22ce" : "#166534",
                                            color: "#ffffff",
                                            padding: "2px 6px",
                                            cursor: "pointer",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            gap: 4,
                                            overflow: "hidden",
                                            zIndex: isHover ? 12 : 5,
                                            boxShadow: isHover
                                              ? "0 2px 6px rgba(0,0,0,0.2)"
                                              : "0 1px 2px rgba(0,0,0,0.08)",
                                            fontSize: 10.5,
                                          }}
                                          title={`${v.partida} → ${v.destino} (${v.horaSalida} a ${v.horaVuelta} hs) - Fecha: ${v.fecha || hoyStr}`}
                                        >
                                          <span
                                            style={{
                                              fontWeight: 700,
                                              whiteSpace: "nowrap",
                                              overflow: "hidden",
                                              textOverflow: "ellipsis",
                                            }}
                                          >
                                            {v.horaSalida}-{v.horaVuelta} {v.destino}
                                          </span>
                                          <span
                                            style={{
                                              fontSize: 9,
                                              background: "rgba(0,0,0,0.3)",
                                              padding: "1px 4px",
                                              borderRadius: 3,
                                              flexShrink: 0,
                                            }}
                                          >
                                            {aprobados}/{tr.lugaresDisp}
                                          </span>
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* VISTA DETALLADA */}
                  {modoVista === "detallado" && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {vehiculos.map((item) => {
                        const { transporte: tr, segmentos } = item;

                        return (
                          <div
                            key={tr.id}
                            style={{
                              borderRadius: 8,
                              border: "1px solid #e2e8f0",
                              background: "#ffffff",
                              padding: "8px 12px",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                marginBottom: 6,
                              }}
                            >
                              <strong style={{ fontSize: 13, color: "#0f172a" }}>{tr.tipo}</strong>
                              <span style={{ fontSize: 11, color: "#64748b" }}>{tr.lugaresDisp} asientos</span>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                              {segmentos.map((seg, idx) => {
                                const esOcupado = seg.tipo === "OCUPADO";
                                const esExcl = Boolean(seg.viaje?.esExclusivo);

                                return (
                                  <div
                                    key={idx}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      padding: "4px 8px",
                                      borderRadius: 6,
                                      background: esOcupado ? (esExcl ? "#faf5ff" : "#f0fdf4") : "#f8fafc",
                                      border: esOcupado
                                        ? esExcl
                                          ? "1px solid #e9d5ff"
                                          : "1px solid #bbf7d0"
                                        : "1px solid #f1f5f9",
                                      fontSize: 11.5,
                                    }}
                                  >
                                    <span style={{ fontWeight: 600, color: "#334155" }}>
                                      {seg.horaInicio} a {seg.horaFin} hs ({formatearMinutos(seg.duracionMinutos)})
                                    </span>

                                    {esOcupado && seg.viaje ? (
                                      <span style={{ color: esExcl ? "#7e22ce" : "#166534", fontWeight: 600 }}>
                                        {esExcl ? "Exclusivo" : "Programado"}: {seg.viaje.destino} ({seg.aprobados}/
                                        {tr.lugaresDisp})
                                      </span>
                                    ) : (
                                      <span style={{ color: "#64748b", display: "inline-flex", alignItems: "center", gap: 6 }}>
                                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#22c55e" }} />
                                        Disponible en base
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 5. REFERENCIAS DISCRETAS */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              marginTop: 14,
              paddingTop: 10,
              borderTop: "1px solid #f1f5f9",
              fontSize: 11,
              color: "#64748b",
              flexWrap: "wrap",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: "#166534" }} />
              Viaje Programado
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: "#7e22ce" }} />
              Viaje Exclusivo
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: "#f8fafc", border: "1px solid #cbd5e1" }} />
              Disponible en cochera
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 8, height: 2, background: "#dc2626" }} />
              Hora actual (solo en la jornada de hoy)
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
