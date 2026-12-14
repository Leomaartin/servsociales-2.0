"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import type { ViajeDiarioItem, OrdenItem, TransporteItem } from "../lib/store";
import {
  COOPERATIVA_ZARATE,
  calcularDistanciaKm,
  optimizarRutaMasCorta,
  parsearLinkGoogleMaps,
  formatearPuntoPartida,
} from "../lib/geo-utils";

interface ModuloHojaDeRutaProps {
  viajesDiarios: ViajeDiarioItem[];
  ordenes: OrdenItem[];
  transportes: TransporteItem[];
  viajeSeleccionadoIdInicial?: number | null;
  onGuardarOrden: (viajeId: number, nuevasOrdenes: OrdenItem[]) => Promise<void>;
  onActualizarCoordenadas: (
    ordenId: number,
    lat: number,
    lng: number,
    direccion?: string
  ) => Promise<void>;
}

// Formateador de fecha institucional en español
function formatearFechaDetallada(fechaStr?: string): { diaSemana: string; fechaFormateada: string; esHoy: boolean } {
  const hoyStr = new Date().toISOString().slice(0, 10);
  const fStr = (fechaStr || hoyStr).trim();
  const esHoy = fStr === hoyStr;

  try {
    const [y, m, d] = fStr.split("-").map(Number);
    if (!y || !m || !d) {
      return { diaSemana: "Fecha programada", fechaFormateada: fStr, esHoy };
    }
    const fecha = new Date(y, m - 1, d);
    const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const diaSemana = dias[fecha.getDay()] || "Día";
    const fechaFormateada = `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
    return { diaSemana, fechaFormateada, esHoy };
  } catch {
    return { diaSemana: "Fecha programada", fechaFormateada: fStr, esHoy };
  }
}

export default function ModuloHojaDeRuta({
  viajesDiarios,
  ordenes,
  transportes,
  viajeSeleccionadoIdInicial,
  onGuardarOrden,
  onActualizarCoordenadas,
}: ModuloHojaDeRutaProps) {
  // Filtro de texto o fecha para la lista superior
  const [filtroTextoViaje, setFiltroTextoViaje] = useState("");
  const [filtroFechaElegida, setFiltroFechaElegida] = useState<string>("todas");
  const [filtroModalidadViaje, setFiltroModalidadViaje] = useState<"todos" | "programados" | "exclusivos">("todos");

  // Lista de todos los viajes con sus pasajeros confirmados y cálculos de cupos
  const todosLosViajesCalculados = useMemo(() => {
    return viajesDiarios.map((v) => {
      const confirmados = ordenes.filter(
        (o) => o.viajeDiarioId === v.id && o.estado === "ACEPTADA"
      );
      const pendientes = ordenes.filter(
        (o) => o.viajeDiarioId === v.id && o.estado === "PENDIENTE"
      );
      const tr = transportes.find((t) => t.id === v.transporteId);
      const capacidad = tr ? tr.lugaresDisp : 4;
      const ocupados = confirmados.reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
      const libres = Math.max(0, capacidad - ocupados);

      const fechaInfo = formatearFechaDetallada(v.fecha);

      return {
        viaje: v,
        transporte: tr,
        confirmados,
        pendientes,
        capacidad,
        ocupados,
        libres,
        fechaInfo,
      };
    }).sort((a, b) => {
      // Ordenar por fecha y luego por hora de salida
      const fa = a.viaje.fecha || "9999-99-99";
      const fb = b.viaje.fecha || "9999-99-99";
      if (fa !== fb) return fa.localeCompare(fb);
      return (a.viaje.horaSalida || "").localeCompare(b.viaje.horaSalida || "");
    });
  }, [viajesDiarios, ordenes, transportes]);

  // Selección del viaje activo a visualizar y optimizar
  const [viajeIdSeleccionado, setViajeIdSeleccionado] = useState<number | null>(() => {
    if (viajeSeleccionadoIdInicial) return viajeSeleccionadoIdInicial;
    const primeroConGente = todosLosViajesCalculados.find((vc) => vc.confirmados.length > 0);
    if (primeroConGente) return primeroConGente.viaje.id;
    return viajesDiarios[0]?.id ?? null;
  });

  // Si cambia la prop inicial, actualizar selección
  useEffect(() => {
    if (viajeSeleccionadoIdInicial) {
      setViajeIdSeleccionado(viajeSeleccionadoIdInicial);
    }
  }, [viajeSeleccionadoIdInicial]);

  const viajeActivoObj = useMemo(() => {
    return viajesDiarios.find((v) => v.id === viajeIdSeleccionado) || null;
  }, [viajesDiarios, viajeIdSeleccionado]);

  const transporteActivo = useMemo(() => {
    if (!viajeActivoObj) return null;
    return transportes.find((t) => t.id === viajeActivoObj.transporteId) || null;
  }, [viajeActivoObj, transportes]);

  // Pasajeros confirmados del viaje seleccionado
  const pasajerosOriginales = useMemo(() => {
    if (!viajeIdSeleccionado) return [];
    return ordenes.filter(
      (o) => o.viajeDiarioId === viajeIdSeleccionado && o.estado === "ACEPTADA"
    );
  }, [ordenes, viajeIdSeleccionado]);

  // Lista local ordenada de pasajeros para interactividad en vivo
  const [listaPasajeros, setListaPasajeros] = useState<OrdenItem[]>([]);

  // Sincronizar lista al cambiar de viaje o de órdenes
  useEffect(() => {
    if (!viajeActivoObj) {
      setListaPasajeros([]);
      return;
    }

    const paradasSeq = viajeActivoObj.paradasOrdenadas || [];
    const copia = [...pasajerosOriginales];

    if (paradasSeq.length > 0) {
      copia.sort((a, b) => {
        const idxA = paradasSeq.indexOf(a.id);
        const idxB = paradasSeq.indexOf(b.id);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return (a.ordenParada ?? 999) - (b.ordenParada ?? 999);
      });
    } else {
      copia.sort((a, b) => (a.ordenParada ?? 999) - (b.ordenParada ?? 999));
    }

    setListaPasajeros(copia);
  }, [viajeActivoObj, pasajerosOriginales]);

  // Fechas únicas para el filtro rápido
  const fechasUnicas = useMemo(() => {
    const setF = new Set<string>();
    todosLosViajesCalculados.forEach((item) => {
      if (item.viaje.fecha) setF.add(item.viaje.fecha);
    });
    return Array.from(setF).sort();
  }, [todosLosViajesCalculados]);

  // Conteo rápido de modalidades
  const totalProgramados = useMemo(
    () => todosLosViajesCalculados.filter((item) => !item.viaje.esExclusivo).length,
    [todosLosViajesCalculados]
  );
  const totalExclusivos = useMemo(
    () => todosLosViajesCalculados.filter((item) => Boolean(item.viaje.esExclusivo)).length,
    [todosLosViajesCalculados]
  );

  // Viajes filtrados en la lista superior
  const viajesFiltrados = useMemo(() => {
    return todosLosViajesCalculados.filter((item) => {
      if (filtroModalidadViaje === "programados" && item.viaje.esExclusivo) return false;
      if (filtroModalidadViaje === "exclusivos" && !item.viaje.esExclusivo) return false;

      if (filtroFechaElegida !== "todas") {
        const f = item.viaje.fecha || new Date().toISOString().slice(0, 10);
        if (f !== filtroFechaElegida) return false;
      }
      if (filtroTextoViaje.trim()) {
        const q = filtroTextoViaje.toLowerCase();
        const textoBusqueda = `${item.viaje.destino} ${item.viaje.partida} ${item.transporte?.tipo || ""} ${item.viaje.horaSalida} ${item.fechaInfo.fechaFormateada}`.toLowerCase();
        if (!textoBusqueda.includes(q)) return false;
      }
      return true;
    });
  }, [todosLosViajesCalculados, filtroModalidadViaje, filtroFechaElegida, filtroTextoViaje]);

  // Referencias del mapa Leaflet
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);
  const polylineRef = useRef<any>(null);
  const markerManualRef = useRef<any>(null);
  const seccionMapaRef = useRef<HTMLDivElement | null>(null);

  const [leafletListo, setLeafletListo] = useState(false);
  const [trazandoRuta, setTrazandoRuta] = useState(false);
  const [distanciaTotalKm, setDistanciaTotalKm] = useState<string | null>(null);
  const [tiempoEstimadoMin, setTiempoEstimadoMin] = useState<number | null>(null);
  const [guardandoReorden, setGuardandoReorden] = useState(false);
  const [notificacion, setNotificacion] = useState<{ tipo: "ok" | "info" | "error"; texto: string } | null>(null);

  // Estados para Drag & Drop de pasajeros en la Hoja de Ruta
  const [draggedPasajeroId, setDraggedPasajeroId] = useState<number | null>(null);
  const [dragOverPasajeroId, setDragOverPasajeroId] = useState<number | null>(null);

  // Estados para marcado manual de ubicación en el mapa
  const [pasajeroMarcandoManual, setPasajeroMarcandoManual] = useState<OrdenItem | null>(null);
  const [coordManualTemporal, setCoordManualTemporal] = useState<{ lat: number; lng: number } | null>(null);
  const [direccionManualTemporal, setDireccionManualTemporal] = useState<string>("");
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);
  const [textoBusquedaManual, setTextoBusquedaManual] = useState("");
  const [guardandoPuntoManual, setGuardandoPuntoManual] = useState(false);

  // Cargar Leaflet dinámicamente si no está en el DOM
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    if ((window as any).L) {
      setLeafletListo(true);
      return;
    }

    const script = document.createElement("script");
    script.id = "leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => setLeafletListo(true);
    document.body.appendChild(script);
  }, []);

  // Inicializar instancia de mapa
  useEffect(() => {
    if (!leafletListo || !mapContainerRef.current || mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const map = L.map(mapContainerRef.current, {
      center: [COOPERATIVA_ZARATE.lat, COOPERATIVA_ZARATE.lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    // Click en mapa para ubicar manualmente
    map.on("click", (e: any) => {
      const { lat, lng } = e.latlng;
      setCoordManualTemporal({ lat, lng });
      geocodificarInversa(lat, lng);
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, [leafletListo]);

  // Geocodificación inversa centralizada
  const geocodificarInversa = async (lat: number, lng: number) => {
    try {
      setBuscandoDireccion(true);
      const res = await fetch(`/api/geocodificar?reverse=1&lat=${lat}&lng=${lng}`);
      if (res.ok) {
        const data = await res.json();
        if (data.sugerencias && data.sugerencias.length > 0) {
          setDireccionManualTemporal(data.sugerencias[0].direccionCompleta);
          return;
        }
      }
    } catch {
      // Ignorar
    } finally {
      setBuscandoDireccion(false);
    }
    setDireccionManualTemporal(`Punto en Zárate (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  };

  // Buscar dirección por texto centralizada
  const buscarDireccionTexto = async () => {
    const q = textoBusquedaManual.trim();
    if (!q) return;

    const parsed = parsearLinkGoogleMaps(q);
    if (parsed.lat != null && parsed.lng != null) {
      setCoordManualTemporal({ lat: parsed.lat, lng: parsed.lng });
      setDireccionManualTemporal(parsed.nombreSugerido || q);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.setView([parsed.lat, parsed.lng], 16);
      }
      return;
    }

    try {
      setBuscandoDireccion(true);
      const res = await fetch(`/api/geocodificar?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.sugerencias && data.sugerencias.length > 0) {
          const sug = data.sugerencias[0];
          setCoordManualTemporal({ lat: sug.lat, lng: sug.lng });
          setDireccionManualTemporal(sug.direccionCompleta);
          if (mapInstanceRef.current) {
            mapInstanceRef.current.setView([sug.lat, sug.lng], 16);
          }
          return;
        }
      }
      setNotificacion({
        tipo: "error",
        texto: "No se encontró la dirección exacta. Podés hacer click directamente en la calle en el mapa.",
      });
    } catch {
      setNotificacion({
        tipo: "error",
        texto: "Error de conexión al buscar la dirección.",
      });
    } finally {
      setBuscandoDireccion(false);
    }
  };

  // Dibujar trazado y marcadores en el mapa Leaflet
  useEffect(() => {
    if (!leafletListo || !mapInstanceRef.current || !layerGroupRef.current || !viajeActivoObj) return;
    const L = (window as any).L;
    if (!L) return;

    layerGroupRef.current.clearLayers();

    const puntosRuta: [number, number][] = [];

    // 1. Punto 0: Cooperativa Eléctrica de Zárate (Inicio de la salida)
    puntosRuta.push([COOPERATIVA_ZARATE.lat, COOPERATIVA_ZARATE.lng]);

    const iconoCEZ = L.divIcon({
      className: "pin-origen-cez",
      html: `
        <div style="display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 6px 14px; border-radius: 9999px; background: #15803d; color: #ffffff; font-weight: 800; font-size: 12px; border: 2px solid #ffffff; box-shadow: 0 4px 14px rgba(0,0,0,0.35); white-space: nowrap; width: auto; min-width: max-content; box-sizing: border-box; transform: translate(-50%, -50%);">
          <span style="font-size: 14px; line-height: 1; flex-shrink: 0;">🏢</span>
          <span style="line-height: 1.2; white-space: nowrap;">Inicio: CEZ Bolívar 602</span>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    L.marker([COOPERATIVA_ZARATE.lat, COOPERATIVA_ZARATE.lng], { icon: iconoCEZ })
      .addTo(layerGroupRef.current)
      .bindPopup(
        `<strong>Punto 0: Cooperativa Eléctrica de Zárate</strong><br/>${COOPERATIVA_ZARATE.direccion}<br/><em>Salida oficial de la flota</em>`
      );

    // 2. Paradas de los pasajeros en secuencia ordenada
    listaPasajeros.forEach((p, idx) => {
      const numParada = idx + 1;
      const tieneCoord = p.latRetiro != null && p.lngRetiro != null && !isNaN(Number(p.latRetiro));
      let lat = tieneCoord ? Number(p.latRetiro) : null;
      let lng = tieneCoord ? Number(p.lngRetiro) : null;

      if (lat == null || lng == null) {
        lat = COOPERATIVA_ZARATE.lat + (idx + 1) * 0.003;
        lng = COOPERATIVA_ZARATE.lng + (idx + 1) * 0.002;
      }

      puntosRuta.push([lat, lng]);

      const dist = calcularDistanciaKm(
        COOPERATIVA_ZARATE.lat,
        COOPERATIVA_ZARATE.lng,
        lat,
        lng
      );

      const colorPin = tieneCoord ? "#2563eb" : "#d97706";
      const iconoPasajero = L.divIcon({
        className: `pin-parada-${numParada}`,
        html: `
          <div style="background: ${colorPin}; color: #ffffff; width: 32px; height: 32px; border-radius: 50%; font-weight: 900; font-size: 13px; border: 2.5px solid #ffffff; box-shadow: 0 4px 10px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; position: relative;">
            ${numParada}
            ${!tieneCoord ? `<span style="position: absolute; top: -4px; right: -4px; background: #ef4444; width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid #ffffff;"></span>` : ""}
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      L.marker([lat, lng], { icon: iconoPasajero })
        .addTo(layerGroupRef.current)
        .bindPopup(`
          <div style="font-family: inherit; font-size: 12.5px;">
            <div style="font-weight: 800; color: ${colorPin}; margin-bottom: 3px;">
              Parada #${numParada} (${dist.toFixed(1)} km desde CEZ)
            </div>
            <strong>Pasajero:</strong> ${p.nombre}<br/>
            <strong>Domicilio:</strong> ${p.direccionRetiro || "Sin dirección fijada"}<br/>
            <strong>DNI:</strong> ${p.dni || "S/D"} · <strong>Tel:</strong> ${p.telefono || "S/D"}<br/>
            ${!tieneCoord ? `<div style="margin-top: 6px; padding: 3px 6px; background: #fef2f2; border: 1px solid #fca5a5; border-radius: 4px; color: #b91c1c; font-size: 11px; font-weight: 700;">⚠️ Ubicación aproximada. Marcar manualmente en el mapa.</div>` : ""}
            <div style="margin-top: 6px; padding: 3px 6px; background: #fef3c7; border-radius: 4px; color: #92400e; font-size: 11px; font-weight: 700;">
              ⏱️ Tolerancia: 10 minutos de espera
            </div>
          </div>
        `);
    });

    // 3. Destino Final del Viaje (con resolución inteligente de centros médicos si faltan coordenadas)
    let destLat = viajeActivoObj.destinoLat;
    let destLng = viajeActivoObj.destinoLng;
    if (destLat == null || destLng == null) {
      const destTexto = (viajeActivoObj.destino || "").toLowerCase();
      if (destTexto.includes("virgen del carmen")) {
        destLat = -34.1036;
        destLng = -59.0195;
      } else if (destTexto.includes("clinica") && destTexto.includes("carmen")) {
        destLat = -34.0965;
        destLng = -59.0268;
      } else if (destTexto.includes("san jose") || destTexto.includes("campana")) {
        destLat = -34.1672;
        destLng = -58.9593;
      } else if (destTexto.includes("garrahan")) {
        destLat = -34.6303;
        destLng = -58.3897;
      } else if (destTexto.includes("clinicas")) {
        destLat = -34.5986;
        destLng = -58.3986;
      } else if (destTexto.includes("posadas")) {
        destLat = -34.6318;
        destLng = -58.5833;
      } else if (destTexto.includes("roffo")) {
        destLat = -34.5966;
        destLng = -58.4984;
      } else if (destTexto.includes("rossi") || destTexto.includes("la plata")) {
        destLat = -34.9082;
        destLng = -57.9486;
      } else if (destTexto.includes("zárate") || destTexto.includes("zarate")) {
        destLat = -34.0982;
        destLng = -59.0281;
      } else {
        destLat = -34.6037;
        destLng = -58.3816;
      }
    }

    if (viajeActivoObj.destino) {
      const nombreDestinoCorto = viajeActivoObj.destino.split(",")[0].trim();
      const iconoDestino = L.divIcon({
        className: "pin-destino-final",
        html: `
          <div style="display: inline-flex; align-items: center; justify-content: center; gap: 7px; padding: 6px 14px; border-radius: 9999px; background: #dc2626; color: #ffffff; font-weight: 800; font-size: 12px; border: 2px solid #ffffff; box-shadow: 0 4px 14px rgba(220,38,38,0.4); white-space: nowrap; width: auto; min-width: max-content; box-sizing: border-box; transform: translate(-50%, -50%);">
            <span style="font-size: 14px; line-height: 1; flex-shrink: 0;">🏥</span>
            <span style="line-height: 1.2; white-space: nowrap;">Fin: ${nombreDestinoCorto}</span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      L.marker([destLat, destLng], { icon: iconoDestino })
        .addTo(layerGroupRef.current)
        .bindPopup(
          `<strong>Destino Final del Traslado</strong><br/>${viajeActivoObj.destino}<br/>Salida programada: ${viajeActivoObj.horaSalida} hs`
        );
    }

    // 4. Marcador temporal de marcación manual si está activo
    if (pasajeroMarcandoManual && coordManualTemporal) {
      const iconoManual = L.divIcon({
        className: "pin-manual-activo",
        html: `
          <div style="background: #eab308; color: #0f172a; width: 38px; height: 38px; border-radius: 50%; font-weight: 900; font-size: 14px; border: 3px solid #ffffff; box-shadow: 0 0 16px rgba(234, 179, 8, 0.8), 0 4px 10px rgba(0,0,0,0.3); display: flex; align-items: center; justify-content: center; animation: pulse 1.5s infinite;">
            📍
          </div>
        `,
        iconSize: [38, 38],
        iconAnchor: [19, 19],
      });

      const mManual = L.marker([coordManualTemporal.lat, coordManualTemporal.lng], {
        icon: iconoManual,
        draggable: true,
      })
        .addTo(layerGroupRef.current)
        .bindPopup(`
          <strong>📍 Domicilio de ${pasajeroMarcandoManual.nombre}</strong><br/>
          ${direccionManualTemporal || "Arrastrá este pin o hacé click en la calle"}
        `)
        .openPopup();

      mManual.on("dragend", () => {
        const pos = mManual.getLatLng();
        setCoordManualTemporal({ lat: pos.lat, lng: pos.lng });
        geocodificarInversa(pos.lat, pos.lng);
      });

      markerManualRef.current = mManual;
    }

    // 5. Trazado de ruta por calles reales de Zárate vía OSRM
    if (polylineRef.current) {
      polylineRef.current.remove();
    }

    const paradasZarate = puntosRuta.slice(0, listaPasajeros.length + 1);

    if (paradasZarate.length >= 2) {
      setTrazandoRuta(true);
      const osrmCoords = paradasZarate.map(([lat, lng]) => `${lng},${lat}`).join(";");
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${osrmCoords}?overview=full&geometries=geojson`;

      fetch(osrmUrl)
        .then((res) => res.json())
        .then((data) => {
          if (!mapInstanceRef.current || !layerGroupRef.current) return;
          if (polylineRef.current) polylineRef.current.remove();

          if (data?.routes?.[0]?.geometry?.coordinates) {
            const streetCoords = data.routes[0].geometry.coordinates.map(
              ([lng, lat]: [number, number]) => [lat, lng]
            );

            polylineRef.current = L.polyline(streetCoords, {
              color: "#16a34a",
              weight: 5,
              opacity: 0.9,
              lineJoin: "round",
            }).addTo(layerGroupRef.current);

            if (data.routes[0].distance) {
              setDistanciaTotalKm((data.routes[0].distance / 1000).toFixed(1));
            }
            if (data.routes[0].duration) {
              setTiempoEstimadoMin(Math.round(data.routes[0].duration / 60));
            }

            const bounds = L.latLngBounds(paradasZarate);
            mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50] });
          } else {
            polylineRef.current = L.polyline(paradasZarate, {
              color: "#16a34a",
              weight: 4,
              opacity: 0.85,
              dashArray: "6, 8",
            }).addTo(layerGroupRef.current);

            const bounds = L.latLngBounds(paradasZarate);
            mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50] });
          }
        })
        .catch(() => {
          if (!mapInstanceRef.current || !layerGroupRef.current) return;
          if (polylineRef.current) polylineRef.current.remove();
          polylineRef.current = L.polyline(paradasZarate, {
            color: "#16a34a",
            weight: 4,
            opacity: 0.85,
            dashArray: "6, 8",
          }).addTo(layerGroupRef.current);

          const bounds = L.latLngBounds(paradasZarate);
          mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50] });
        })
        .finally(() => {
          setTrazandoRuta(false);
        });
    } else {
      mapInstanceRef.current.setView([COOPERATIVA_ZARATE.lat, COOPERATIVA_ZARATE.lng], 14);
    }
  }, [leafletListo, listaPasajeros, viajeActivoObj, pasajeroMarcandoManual, coordManualTemporal]);

  // Generar link oficial para abrir en Google Maps con waypoints
  const generarGoogleMapsUrl = () => {
    if (!viajeActivoObj) return "#";
    const origen = `${COOPERATIVA_ZARATE.lat},${COOPERATIVA_ZARATE.lng}`;
    const destino = viajeActivoObj.destinoLat && viajeActivoObj.destinoLng
      ? `${viajeActivoObj.destinoLat},${viajeActivoObj.destinoLng}`
      : encodeURIComponent(viajeActivoObj.destino);

    const waypoints = listaPasajeros
      .map((p) => {
        if (p.latRetiro != null && p.lngRetiro != null && !isNaN(Number(p.latRetiro))) {
          return `${p.latRetiro},${p.lngRetiro}`;
        }
        if (p.direccionRetiro && p.direccionRetiro.trim()) {
          return encodeURIComponent(`${p.direccionRetiro.trim()}, Zarate`);
        }
        return null;
      })
      .filter(Boolean) as string[];

    if (waypoints.length === 0) {
      return `https://www.google.com/maps/dir/?api=1&origin=${origen}&destination=${destino}&travelmode=driving`;
    }

    const waypointsStr = waypoints.join("|");
    return `https://www.google.com/maps/dir/?api=1&origin=${origen}&destination=${destino}&waypoints=${waypointsStr}&travelmode=driving`;
  };

  // Acción: Optimizar ruta más corta
  const handleOptimizarRutaCorta = async () => {
    if (!viajeActivoObj || listaPasajeros.length <= 1) return;

    setGuardandoReorden(true);
    try {
      const rutaOptima = optimizarRutaMasCorta(listaPasajeros, COOPERATIVA_ZARATE);
      setListaPasajeros(rutaOptima);

      await onGuardarOrden(viajeActivoObj.id, rutaOptima);

      setNotificacion({
        tipo: "ok",
        texto: "Ruta optimizada con éxito: Las paradas fueron ordenadas para recorrer la menor distancia partiendo desde la Cooperativa.",
      });
      setTimeout(() => setNotificacion(null), 4500);
    } catch {
      setNotificacion({
        tipo: "error",
        texto: "Error al guardar la ruta optimizada.",
      });
    } finally {
      setGuardandoReorden(false);
    }
  };

  // Acción: Mover parada manualmente hacia arriba o abajo
  const handleMoverParada = async (idxOrigen: number, direccion: "arriba" | "abajo") => {
    if (!viajeActivoObj) return;
    const idxDestino = direccion === "arriba" ? idxOrigen - 1 : idxOrigen + 1;
    if (idxDestino < 0 || idxDestino >= listaPasajeros.length) return;

    const copia = [...listaPasajeros];
    const [elemento] = copia.splice(idxOrigen, 1);
    copia.splice(idxDestino, 0, elemento);

    setListaPasajeros(copia);
    setGuardandoReorden(true);
    try {
      await onGuardarOrden(viajeActivoObj.id, copia);
    } finally {
      setGuardandoReorden(false);
    }
  };

  // Iniciar modo de marcado manual
  const iniciarMarcadoManual = (pasajero: OrdenItem) => {
    setPasajeroMarcandoManual(pasajero);
    setTextoBusquedaManual(pasajero.direccionRetiro || "");
    setDireccionManualTemporal(pasajero.direccionRetiro || "");

    const latInit = pasajero.latRetiro != null && !isNaN(Number(pasajero.latRetiro))
      ? Number(pasajero.latRetiro)
      : COOPERATIVA_ZARATE.lat;
    const lngInit = pasajero.lngRetiro != null && !isNaN(Number(pasajero.lngRetiro))
      ? Number(pasajero.lngRetiro)
      : COOPERATIVA_ZARATE.lng;

    setCoordManualTemporal({ lat: latInit, lng: lngInit });

    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([latInit, lngInit], 15);
    }

    if (seccionMapaRef.current) {
      seccionMapaRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Guardar ubicación manual
  const handleGuardarPuntoManual = async () => {
    if (!pasajeroMarcandoManual || !coordManualTemporal) return;

    setGuardandoPuntoManual(true);
    try {
      const direccionFinal = direccionManualTemporal.trim() || pasajeroMarcandoManual.direccionRetiro || "Domicilio fijado en mapa";

      await onActualizarCoordenadas(
        pasajeroMarcandoManual.id,
        coordManualTemporal.lat,
        coordManualTemporal.lng,
        direccionFinal
      );

      setListaPasajeros((prev) =>
        prev.map((p) =>
          p.id === pasajeroMarcandoManual.id
            ? {
                ...p,
                latRetiro: coordManualTemporal.lat,
                lngRetiro: coordManualTemporal.lng,
                direccionRetiro: direccionFinal,
              }
            : p
        )
      );

      setNotificacion({
        tipo: "ok",
        texto: `Ubicación guardada para ${pasajeroMarcandoManual.nombre}.`,
      });
      setTimeout(() => setNotificacion(null), 3500);

      setPasajeroMarcandoManual(null);
      setCoordManualTemporal(null);
    } catch {
      setNotificacion({
        tipo: "error",
        texto: "Error al guardar el punto en el servidor.",
      });
    } finally {
      setGuardandoPuntoManual(false);
    }
  };

  const cantConUbicacion = listaPasajeros.filter(
    (p) => p.latRetiro != null && p.lngRetiro != null && !isNaN(Number(p.latRetiro))
  ).length;
  const cantSinUbicacion = listaPasajeros.length - cantConUbicacion;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* =========================================================================
          LO PRIMERO QUE APARECE: LISTA CON TODOS LOS VIAJES DISPONIBLES Y LA FECHA
          ========================================================================= */}
      <div
        className="card-alive"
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
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  color: "#166534",
                  fontSize: 11,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                📅 CRONOGRAMA DE TRASLADOS
              </span>
              <span style={{ fontSize: 12, color: "#64748b", fontWeight: 600 }}>
                Cooperativa Eléctrica de Zárate
              </span>
            </div>

            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 900, color: "#0f172a" }}>
              Viajes Disponibles y Programados por Fecha ({viajesFiltrados.length})
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 13.5, color: "#64748b" }}>
              Seleccioná un viaje de la lista para trazar el mapa interactivo de paradas, calcular la ruta más corta desde la Cooperativa y abrir el recorrido en Google Maps.
            </p>
          </div>

          {/* Buscador y filtros rápidos de modalidad y fecha */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            {/* Selector de Modalidad */}
            <div style={{ display: "inline-flex", background: "#f1f5f9", padding: 3, borderRadius: 10, border: "1px solid #cbd5e1" }}>
              <button
                type="button"
                onClick={() => setFiltroModalidadViaje("todos")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 7,
                  border: "none",
                  background: filtroModalidadViaje === "todos" ? "#ffffff" : "transparent",
                  color: filtroModalidadViaje === "todos" ? "#0f172a" : "#64748b",
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: "pointer",
                  boxShadow: filtroModalidadViaje === "todos" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                }}
              >
                Todos ({todosLosViajesCalculados.length})
              </button>
              <button
                type="button"
                onClick={() => setFiltroModalidadViaje("programados")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 7,
                  border: "none",
                  background: filtroModalidadViaje === "programados" ? "#166534" : "transparent",
                  color: filtroModalidadViaje === "programados" ? "#ffffff" : "#64748b",
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: "pointer",
                  boxShadow: filtroModalidadViaje === "programados" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                }}
              >
                🚌 Programados ({totalProgramados})
              </button>
              <button
                type="button"
                onClick={() => setFiltroModalidadViaje("exclusivos")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 7,
                  border: "none",
                  background: filtroModalidadViaje === "exclusivos" ? "#7e22ce" : "transparent",
                  color: filtroModalidadViaje === "exclusivos" ? "#ffffff" : "#64748b",
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: "pointer",
                  boxShadow: filtroModalidadViaje === "exclusivos" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                }}
              >
                ⭐ Exclusivos ({totalExclusivos})
              </button>
            </div>

            {fechasUnicas.length > 0 && (
              <select
                value={filtroFechaElegida}
                onChange={(e) => setFiltroFechaElegida(e.target.value)}
                style={{
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: "#0f172a",
                  background: "#ffffff",
                }}
              >
                <option value="todas">Todas las fechas ({viajesDiarios.length})</option>
                {fechasUnicas.map((f) => {
                  const info = formatearFechaDetallada(f);
                  return (
                    <option key={f} value={f}>
                      {info.diaSemana} {info.fechaFormateada} {info.esHoy ? "(Hoy)" : ""}
                    </option>
                  );
                })}
              </select>
            )}

            <input
              type="text"
              placeholder="Buscar por destino, horario o vehículo..."
              value={filtroTextoViaje}
              onChange={(e) => setFiltroTextoViaje(e.target.value)}
              style={{
                padding: "8px 14px",
                borderRadius: 10,
                border: "1px solid #cbd5e1",
                fontSize: 12.5,
                minWidth: 240,
              }}
            />
          </div>
        </div>

        {/* GRILLA / LISTA VISUAL DE TODOS LOS VIAJES DISPONIBLES */}
        {viajesFiltrados.length === 0 ? (
          <div
            style={{
              padding: "36px 20px",
              textAlign: "center",
              background: "#f8fafc",
              borderRadius: 14,
              border: "1.5px dashed #cbd5e1",
              color: "#64748b",
            }}
          >
            <div style={{ fontSize: 28, marginBottom: 8 }}>🚐</div>
            <strong style={{ fontSize: 15, color: "#0f172a", display: "block" }}>
              No se encontraron viajes con los filtros seleccionados
            </strong>
            <span style={{ fontSize: 13, color: "#64748b" }}>
              Cambiá el filtro de fecha o el texto de búsqueda para ver más viajes disponibles.
            </span>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: 16,
            }}
          >
            {viajesFiltrados.map((item) => {
              const { viaje, transporte, confirmados, capacidad, ocupados, libres, fechaInfo } = item;
              const esSeleccionado = viaje.id === viajeIdSeleccionado;

              return (
                <div
                  key={viaje.id}
                  onClick={() => {
                    setViajeIdSeleccionado(viaje.id);
                    if (seccionMapaRef.current) {
                      seccionMapaRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                    }
                  }}
                  className="interactive-card"
                  style={{
                    borderRadius: 16,
                    borderTop: esSeleccionado
                      ? (viaje.esExclusivo ? "2.5px solid #9333ea" : "2.5px solid #16a34a")
                      : "1.5px solid #e2e8f0",
                    borderRight: esSeleccionado
                      ? (viaje.esExclusivo ? "2.5px solid #9333ea" : "2.5px solid #16a34a")
                      : "1.5px solid #e2e8f0",
                    borderBottom: esSeleccionado
                      ? (viaje.esExclusivo ? "2.5px solid #9333ea" : "2.5px solid #16a34a")
                      : "1.5px solid #e2e8f0",
                    borderLeft: viaje.esExclusivo
                      ? "5px solid #9333ea"
                      : (esSeleccionado ? "5px solid #16a34a" : "4px solid #16a34a"),
                    background: esSeleccionado
                      ? (viaje.esExclusivo ? "linear-gradient(180deg, #faf5ff 0%, #ffffff 100%)" : "linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%)")
                      : "#ffffff",
                    padding: "16px 18px",
                    cursor: "pointer",
                    boxShadow: esSeleccionado
                      ? (viaje.esExclusivo ? "0 8px 24px rgba(147, 51, 234, 0.14)" : "0 8px 24px rgba(22, 101, 52, 0.12)")
                      : "0 2px 8px rgba(0,0,0,0.03)",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 12,
                    position: "relative",
                    transition: "all 0.2s ease",
                  }}
                >
                  <div>
                    {/* CABECERA DE LA TARJETA: FECHA BIEN VISIBLE */}
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 10,
                        paddingBottom: 8,
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 10px",
                          borderRadius: 8,
                          background: fechaInfo.esHoy ? "#fef3c7" : "#f1f5f9",
                          border: `1px solid ${fechaInfo.esHoy ? "#fde68a" : "#e2e8f0"}`,
                          color: fechaInfo.esHoy ? "#92400e" : "#0f172a",
                          fontSize: 12,
                          fontWeight: 800,
                        }}
                      >
                        <span>📅</span>
                        <span>
                          {fechaInfo.diaSemana} {fechaInfo.fechaFormateada}
                        </span>
                        {fechaInfo.esHoy && (
                          <span
                            style={{
                              background: "#eab308",
                              color: "#0f172a",
                              padding: "1px 5px",
                              borderRadius: 4,
                              fontSize: 10,
                              fontWeight: 900,
                            }}
                          >
                            HOY
                          </span>
                        )}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {viaje.esExclusivo ? (
                          <span
                            style={{
                              padding: "3px 8px",
                              borderRadius: 6,
                              fontSize: 10.5,
                              fontWeight: 800,
                              background: "#faf5ff",
                              color: "#7e22ce",
                              border: "1px solid #d8b4fe",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            ⭐ EXCLUSIVO
                          </span>
                        ) : (
                          <span
                            style={{
                              padding: "3px 8px",
                              borderRadius: 6,
                              fontSize: 10.5,
                              fontWeight: 800,
                              background: "#f0fdf4",
                              color: "#166534",
                              border: "1px solid #bbf7d0",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 3,
                            }}
                          >
                            🚌 PROGRAMADO
                          </span>
                        )}
                        <span
                          style={{
                            padding: "3px 8px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            background: "#f1f5f9",
                            color: "#475569",
                          }}
                        >
                          {transporte ? transporte.tipo : "Vehículo"}
                        </span>
                      </div>
                    </div>

                    {/* HORARIO Y TRAYECTO */}
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#166534", marginBottom: 2 }}>
                        ⏰ Salida: {viaje.horaSalida} hs → Regreso: {viaje.horaVuelta} hs
                      </div>
                      <div style={{ fontSize: 15, fontWeight: 900, color: "#0f172a", lineHeight: 1.3 }}>
                        {formatearPuntoPartida(viaje.partida)}
                      </div>
                      <div style={{ fontSize: 13, color: "#64748b", marginTop: 2 }}>
                        → <strong>{viaje.destino}</strong>
                      </div>
                    </div>

                    {/* ESTADO DE OCUPACIÓN Y PASAJEROS CONFIRMADOS */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: confirmados.length > 0 ? "#f0fdf4" : "#f8fafc",
                        border: `1px solid ${confirmados.length > 0 ? "#bbf7d0" : "#e2e8f0"}`,
                        fontSize: 12,
                      }}
                    >
                      <span style={{ fontWeight: 800, color: confirmados.length > 0 ? "#166534" : "#64748b" }}>
                        👥 {confirmados.length} {confirmados.length === 1 ? "pasajero confirmado" : "pasajeros confirmados"}
                      </span>
                      <span style={{ color: "#475569", fontWeight: 600 }}>
                        {libres} de {capacidad} libres
                      </span>
                    </div>
                  </div>

                  {/* PIE DE TARJETA: INDICADOR ACTIVO O BOTÓN DE SELECCIÓN */}
                  <div style={{ paddingTop: 4 }}>
                    {esSeleccionado ? (
                      <div
                        style={{
                          width: "100%",
                          padding: "7px 12px",
                          borderRadius: 8,
                          background: "#166534",
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: 800,
                          textAlign: "center",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                          boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
                        }}
                      >
                        <span>✓</span>
                        <span>Recorrido activo en mapa ↓</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViajeIdSeleccionado(viaje.id);
                          if (seccionMapaRef.current) {
                            seccionMapaRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                          }
                        }}
                        style={{
                          width: "100%",
                          padding: "7px 12px",
                          borderRadius: 8,
                          border: "1.5px solid #16a34a",
                          background: "#ffffff",
                          color: "#166534",
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                          transition: "all 0.15s ease",
                        }}
                      >
                        <span>🗺️</span>
                        <span>Ver Hoja de Ruta y Mapa →</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* NOTIFICACIÓN TOAST */}
      {notificacion && (
        <div
          style={{
            padding: "12px 18px",
            borderRadius: 12,
            background: notificacion.tipo === "ok" ? "#f0fdf4" : "#fef2f2",
            border: `1.5px solid ${notificacion.tipo === "ok" ? "#86efac" : "#fca5a5"}`,
            color: notificacion.tipo === "ok" ? "#166534" : "#991b1b",
            fontSize: 13.5,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span>{notificacion.tipo === "ok" ? "✓" : "⚠️"}</span>
            <span>{notificacion.texto}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotificacion(null)}
            style={{
              background: "transparent",
              border: "none",
              color: "inherit",
              fontSize: 15,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>
      )}

      {/* =========================================================================
          SECCIÓN DEL RECORRIDO DEL VIAJE SELECCIONADO (MAPA + SECUENCIA DE PARADAS)
          ========================================================================= */}
      <div ref={seccionMapaRef} style={{ scrollMarginTop: 80 }}>
        {viajeActivoObj ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {/* BARRA DE ACCIONES PRINCIPALES: OPTIMIZAR RUTA Y GOOGLE MAPS */}
            <div
              style={{
                background: "linear-gradient(135deg, #166534 0%, #15803d 100%)",
                borderRadius: 18,
                padding: "18px 24px",
                color: "#ffffff",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
                boxShadow: "0 8px 24px rgba(22, 101, 52, 0.2)",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 3 }}>
                  <span
                    style={{
                      background: "#fde047",
                      color: "#0f172a",
                      padding: "2px 8px",
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 900,
                      textTransform: "uppercase",
                    }}
                  >
                    {transporteActivo ? transporteActivo.tipo : "Vehículo"}
                  </span>
                  <span
                    style={{
                      background: "rgba(255,255,255,0.2)",
                      padding: "2px 8px",
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    📅 {formatearFechaDetallada(viajeActivoObj.fecha).diaSemana} {formatearFechaDetallada(viajeActivoObj.fecha).fechaFormateada}
                  </span>
                  <strong style={{ fontSize: 16, color: "#ffffff" }}>
                    {formatearPuntoPartida(viajeActivoObj.partida)} → {viajeActivoObj.destino}
                  </strong>
                </div>

                <div style={{ fontSize: 13, color: "rgba(255,255,255,0.9)" }}>
                  Salida: <strong>{viajeActivoObj.horaSalida} hs</strong> · Regreso: <strong>{viajeActivoObj.horaVuelta} hs</strong>
                  {distanciaTotalKm && (
                    <span style={{ marginLeft: 10, color: "#fde047", fontWeight: 800 }}>
                      ({distanciaTotalKm} km en Zárate {tiempoEstimadoMin ? `· ~${tiempoEstimadoMin} min aprox` : ""})
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                {/* BOTÓN 1: OPTIMIZAR RUTA MÁS CORTA AUTOMÁTICA (TSP) */}
                <button
                  type="button"
                  onClick={handleOptimizarRutaCorta}
                  disabled={guardandoReorden || listaPasajeros.length <= 1}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    padding: "10px 18px",
                    borderRadius: 10,
                    background: "#fde047",
                    border: "none",
                    color: "#0f172a",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: guardandoReorden || listaPasajeros.length <= 1 ? "not-allowed" : "pointer",
                    boxShadow: "0 4px 14px rgba(0,0,0,0.18)",
                    opacity: guardandoReorden || listaPasajeros.length <= 1 ? 0.7 : 1,
                    transition: "all 0.15s ease",
                  }}
                  title="Calcula automáticamente el orden que recorre la menor distancia partiendo desde la Cooperativa"
                >
                  <span>⚡</span>
                  <span>{guardandoReorden ? "Calculando..." : "Optimizar Ruta Más Corta"}</span>
                </button>

                {/* BOTÓN 2: ABRIR EN GOOGLE MAPS MULTIPARADA */}
                <a
                  href={generarGoogleMapsUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 7,
                    padding: "10px 18px",
                    borderRadius: 10,
                    background: "#ffffff",
                    border: "none",
                    color: "#166534",
                    fontWeight: 800,
                    fontSize: 13,
                    textDecoration: "none",
                    boxShadow: "0 4px 14px rgba(0,0,0,0.18)",
                    transition: "all 0.15s ease",
                  }}
                  title="Abre la navegación paso a paso con todas las paradas en Google Maps oficial"
                >
                  <span>🗺️</span>
                  <span>Abrir Recorrido en Google Maps</span>
                </a>
              </div>
            </div>

            {/* CONTENEDOR: MAPA INTERACTIVO A LA IZQUIERDA Y SECUENCIA DE PARADAS A LA DERECHA */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1.3fr 1fr",
                gap: 20,
                alignItems: "start",
              }}
            >
              {/* COLUMNA IZQUIERDA: MAPA INTERACTIVO */}
              <div
                style={{
                  background: "#ffffff",
                  borderRadius: 18,
                  border: "1.5px solid #dce8df",
                  overflow: "hidden",
                  boxShadow: "0 6px 18px rgba(0,0,0,0.04)",
                  position: "relative",
                  minHeight: 520,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {/* BANNER FLOTANTE: MODO MARCADO MANUAL SI ESTÁ ACTIVO */}
                {pasajeroMarcandoManual && (
                  <div
                    style={{
                      padding: "12px 18px",
                      background: "#fffbeb",
                      borderBottom: "2px solid #fde047",
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      zIndex: 1000,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 18 }}>📍</span>
                        <div>
                          <strong style={{ fontSize: 13, color: "#92400e" }}>
                            Modo Marcación Manual: {pasajeroMarcandoManual.nombre}
                          </strong>
                          <div style={{ fontSize: 11.5, color: "#78350f" }}>
                            Dirección original: &quot;{pasajeroMarcandoManual.direccionRetiro || "Sin dirección fijada"}&quot;
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setPasajeroMarcandoManual(null);
                            setCoordManualTemporal(null);
                          }}
                          style={{
                            padding: "5px 12px",
                            borderRadius: 8,
                            border: "1px solid #cbd5e1",
                            background: "#ffffff",
                            color: "#475569",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Cancelar
                        </button>

                        <button
                          type="button"
                          onClick={handleGuardarPuntoManual}
                          disabled={!coordManualTemporal || guardandoPuntoManual}
                          style={{
                            padding: "6px 14px",
                            borderRadius: 8,
                            border: "none",
                            background: "#16a34a",
                            color: "#ffffff",
                            fontSize: 12.5,
                            fontWeight: 800,
                            cursor: !coordManualTemporal || guardandoPuntoManual ? "not-allowed" : "pointer",
                            boxShadow: "0 2px 6px rgba(22, 101, 52, 0.3)",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span>💾</span>
                          <span>{guardandoPuntoManual ? "Guardando..." : "Guardar Ubicación"}</span>
                        </button>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="text"
                        placeholder="Buscar calle y altura en Zárate o pegar link de Maps..."
                        value={textoBusquedaManual}
                        onChange={(e) => setTextoBusquedaManual(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            buscarDireccionTexto();
                          }
                        }}
                        style={{
                          flex: 1,
                          padding: "7px 12px",
                          borderRadius: 8,
                          border: "1px solid #cbd5e1",
                          fontSize: 12.5,
                        }}
                      />
                      <button
                        type="button"
                        onClick={buscarDireccionTexto}
                        disabled={buscandoDireccion}
                        style={{
                          padding: "7px 14px",
                          borderRadius: 8,
                          border: "1px solid #16a34a",
                          background: "#16a34a",
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: buscandoDireccion ? "not-allowed" : "pointer",
                        }}
                      >
                        {buscandoDireccion ? "Buscando..." : "Buscar"}
                      </button>
                    </div>

                    {coordManualTemporal && (
                      <div style={{ fontSize: 11.5, color: "#166534", fontWeight: 700 }}>
                        ✓ Punto seleccionado: {direccionManualTemporal} ({coordManualTemporal.lat.toFixed(5)}, {coordManualTemporal.lng.toFixed(5)})
                      </div>
                    )}
                  </div>
                )}

                {/* CONTENEDOR DEL MAPA LEAFLET */}
                <div style={{ position: "relative", width: "100%", height: "100%", minHeight: 480, flex: 1 }}>
                  <div ref={mapContainerRef} style={{ width: "100%", height: "100%", minHeight: 480 }} />

                  <div
                    style={{
                      position: "absolute",
                      bottom: 12,
                      left: 12,
                      zIndex: 400,
                      background: "rgba(255, 255, 255, 0.94)",
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: "#1e293b",
                      boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <span>🟢 CEZ (Salida)</span>
                    <span>→</span>
                    <span>🔵 Paradas en Zárate</span>
                    <span>→</span>
                    <span>🔴 Destino</span>
                    {trazandoRuta && (
                      <span style={{ color: "#16a34a", fontSize: 11 }}>
                        (Trazando por calles reales...)
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* COLUMNA DERECHA: LISTA DE PARADAS EN SECUENCIA REORDENABLE */}
              <div
                style={{
                  background: "#ffffff",
                  borderRadius: 18,
                  border: "1.5px solid #dce8df",
                  padding: "20px 20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                  boxShadow: "0 6px 18px rgba(0,0,0,0.04)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0f172a" }}>
                      Secuencia de Recorrido ({listaPasajeros.length} {listaPasajeros.length === 1 ? "parada" : "paradas"})
                    </h3>
                    <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                      {cantSinUbicacion > 0 ? (
                        <span style={{ color: "#b91c1c", fontWeight: 700 }}>
                          ⚠️ {cantSinUbicacion} {cantSinUbicacion === 1 ? "pasajero requiere" : "pasajeros requieren"} marcar punto en el mapa
                        </span>
                      ) : (
                        <span style={{ color: "#166534", fontWeight: 700 }}>
                          ✓ Todos los puntos ubicados en el mapa
                        </span>
                      )}
                    </div>
                  </div>

                  {guardandoReorden && (
                    <span style={{ fontSize: 11, color: "#16a34a", fontWeight: 800 }}>
                      Guardando orden...
                    </span>
                  )}
                </div>

                {/* PARADA 0: COOPERATIVA ELÉCTRICA DE ZÁRATE */}
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 12,
                    background: "#f0fdf4",
                    border: "1.5px solid #86efac",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      background: "#16a34a",
                      color: "#ffffff",
                      fontSize: 12,
                      fontWeight: 900,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    0
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#166534", textTransform: "uppercase" }}>
                      SALIDA OFICIAL DE LA UNIDAD
                    </div>
                    <strong style={{ fontSize: 13, color: "#0f172a", display: "block" }}>
                      🏢 Cooperativa Eléctrica de Zárate
                    </strong>
                    <span style={{ fontSize: 11.5, color: "#475569" }}>
                      {COOPERATIVA_ZARATE.direccion}
                    </span>
                  </div>
                </div>

                {/* LISTADO DE PASAJEROS CONFIRMADOS */}
                {listaPasajeros.length === 0 ? (
                  <div
                    style={{
                      padding: "30px 18px",
                      textAlign: "center",
                      background: "#f8fafc",
                      borderRadius: 12,
                      border: "1.5px dashed #cbd5e1",
                      color: "#64748b",
                      fontSize: 13,
                    }}
                  >
                    No hay pasajeros confirmados para este viaje.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {listaPasajeros.length > 1 && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: "#166534",
                          background: "#f0fdf4",
                          padding: "6px 12px",
                          borderRadius: 8,
                          border: "1px solid #bbf7d0",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontWeight: 700,
                        }}
                      >
                        <span>🖐️</span>
                        <span>
                          Podés <strong>agarrar y arrastrar</strong> a los pasajeros de la lista para acomodar el orden del recorrido a tu gusto, o usar las flechas ▲ ▼.
                        </span>
                      </div>
                    )}

                    {listaPasajeros.map((p, idx) => {
                      const num = idx + 1;
                      const tieneCoord = p.latRetiro != null && p.lngRetiro != null && !isNaN(Number(p.latRetiro));
                      const dist = tieneCoord
                        ? calcularDistanciaKm(
                            COOPERATIVA_ZARATE.lat,
                            COOPERATIVA_ZARATE.lng,
                            Number(p.latRetiro),
                            Number(p.lngRetiro)
                          )
                        : null;

                      const esElMarcado = pasajeroMarcandoManual?.id === p.id;
                      const estaArrastrado = draggedPasajeroId === p.id;
                      const estaSobreEl = dragOverPasajeroId === p.id;

                      return (
                        <div
                          key={p.id}
                          draggable={listaPasajeros.length > 1}
                          onDragStart={(e) => {
                            setDraggedPasajeroId(p.id);
                            e.dataTransfer.setData("text/plain", String(p.id));
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                            if (dragOverPasajeroId !== p.id) {
                              setDragOverPasajeroId(p.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverPasajeroId === p.id) {
                              setDragOverPasajeroId(null);
                            }
                          }}
                          onDrop={async (e) => {
                            e.preventDefault();
                            const sourceId = draggedPasajeroId || Number(e.dataTransfer.getData("text/plain"));
                            setDraggedPasajeroId(null);
                            setDragOverPasajeroId(null);
                            if (!sourceId || sourceId === p.id || !viajeActivoObj) return;

                            const idxSource = listaPasajeros.findIndex((item) => item.id === sourceId);
                            const idxTarget = listaPasajeros.findIndex((item) => item.id === p.id);
                            if (idxSource !== -1 && idxTarget !== -1 && idxSource !== idxTarget) {
                              const copia = [...listaPasajeros];
                              const [moved] = copia.splice(idxSource, 1);
                              copia.splice(idxTarget, 0, moved);
                              setListaPasajeros(copia);
                              setGuardandoReorden(true);
                              try {
                                await onGuardarOrden(viajeActivoObj.id, copia);
                                setNotificacion({
                                  tipo: "ok",
                                  texto: "✓ Nuevo orden de paradas guardado y ruta recalculada.",
                                });
                              } catch {
                                setNotificacion({ tipo: "error", texto: "No se pudo guardar el nuevo orden de paradas." });
                              } finally {
                                setGuardandoReorden(false);
                              }
                            }
                          }}
                          onDragEnd={() => {
                            setDraggedPasajeroId(null);
                            setDragOverPasajeroId(null);
                          }}
                          style={{
                            padding: "12px 14px",
                            borderRadius: 12,
                            background: estaSobreEl ? "#f0fdf4" : (esElMarcado ? "#fffbeb" : "#ffffff"),
                            borderTop: estaSobreEl ? "3px solid #16a34a" : (esElMarcado ? "2px solid #eab308" : (tieneCoord ? "1.5px solid #e2e8f0" : "1.5px solid #fca5a5")),
                            borderRight: esElMarcado ? "2px solid #eab308" : (tieneCoord ? "1.5px solid #e2e8f0" : "1.5px solid #fca5a5"),
                            borderBottom: esElMarcado ? "2px solid #eab308" : (tieneCoord ? "1.5px solid #e2e8f0" : "1.5px solid #fca5a5"),
                            borderLeft: estaSobreEl ? "5px solid #16a34a" : (tieneCoord ? "4px solid #2563eb" : "4px solid #d97706"),
                            opacity: estaArrastrado ? 0.35 : 1,
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            boxShadow: "0 2px 6px rgba(0,0,0,0.03)",
                            cursor: listaPasajeros.length > 1 ? "grab" : "default",
                            transition: "background 0.2s, opacity 0.2s",
                          }}
                        >
                          {/* Manija de arrastre (grip) */}
                          {listaPasajeros.length > 1 && (
                            <div
                              style={{
                                cursor: "grab",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#94a3b8",
                                userSelect: "none",
                                fontSize: 16,
                                lineHeight: 1,
                                padding: "2px 2px",
                              }}
                              title="Agarrá y arrastrá para acomodar el orden de parada"
                            >
                              ⋮⋮
                            </div>
                          )}
                          <div
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: "50%",
                              background: tieneCoord ? "#2563eb" : "#d97706",
                              color: "#ffffff",
                              fontSize: 12,
                              fontWeight: 900,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexShrink: 0,
                            }}
                            title={`Parada #${num} en el recorrido`}
                          >
                            {num}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <strong style={{ fontSize: 13.5, color: "#0f172a" }}>
                                {p.nombre}
                              </strong>
                              {p.acompanante && (
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 800,
                                    background: "#dcfce7",
                                    color: "#166534",
                                    padding: "1px 5px",
                                    borderRadius: 4,
                                  }}
                                >
                                  +1 Acomp.
                                </span>
                              )}
                            </div>

                            <div
                              style={{
                                fontSize: 12,
                                color: tieneCoord ? "#15803d" : "#b91c1c",
                                fontWeight: 700,
                                marginTop: 2,
                              }}
                            >
                              📍 {p.direccionRetiro || "Sin dirección fijada"}
                            </div>

                            <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                              {dist != null ? `a ${dist.toFixed(1)} km de la Cooperativa` : "Ubicación pendiente"} · Tel: {p.telefono || "S/D"}
                            </div>

                            <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 6 }}>
                              {!tieneCoord ? (
                                <button
                                  type="button"
                                  onClick={() => iniciarMarcadoManual(p)}
                                  style={{
                                    padding: "4px 9px",
                                    borderRadius: 6,
                                    border: "1px solid #f59e0b",
                                    background: "#fef3c7",
                                    color: "#92400e",
                                    fontSize: 11,
                                    fontWeight: 800,
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                  }}
                                >
                                  <span>📍</span>
                                  <span>Marcar punto en el mapa</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => iniciarMarcadoManual(p)}
                                  style={{
                                    padding: "3px 8px",
                                    borderRadius: 6,
                                    border: "1px solid #cbd5e1",
                                    background: "#f8fafc",
                                    color: "#475569",
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  Ajustar punto
                                </button>
                              )}
                            </div>
                          </div>

                          <div style={{ display: "flex", flexDirection: "column", gap: 3, flexShrink: 0 }}>
                            <button
                              type="button"
                              onClick={() => handleMoverParada(idx, "arriba")}
                              disabled={idx === 0 || guardandoReorden}
                              style={{
                                width: 26,
                                height: 22,
                                borderRadius: 4,
                                border: "1px solid #cbd5e1",
                                background: idx === 0 ? "#f1f5f9" : "#ffffff",
                                color: idx === 0 ? "#94a3b8" : "#0f172a",
                                cursor: idx === 0 ? "not-allowed" : "pointer",
                                fontSize: 10,
                                fontWeight: 800,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                              title="Mover parada antes"
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoverParada(idx, "abajo")}
                              disabled={idx === listaPasajeros.length - 1 || guardandoReorden}
                              style={{
                                width: 26,
                                height: 22,
                                borderRadius: 4,
                                border: "1px solid #cbd5e1",
                                background: idx === listaPasajeros.length - 1 ? "#f1f5f9" : "#ffffff",
                                color: idx === listaPasajeros.length - 1 ? "#94a3b8" : "#0f172a",
                                cursor: idx === listaPasajeros.length - 1 ? "not-allowed" : "pointer",
                                fontSize: 10,
                                fontWeight: 800,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                              title="Mover parada después"
                            >
                              ▼
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* PARADA FINAL: DESTINO DEL VIAJE */}
                <div
                  style={{
                    marginTop: 6,
                    padding: "10px 14px",
                    borderRadius: 12,
                    background: "#fef2f2",
                    border: "1.5px solid #fca5a5",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      background: "#dc2626",
                      color: "#ffffff",
                      fontSize: 12,
                      fontWeight: 900,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    ✓
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: "#dc2626", textTransform: "uppercase" }}>
                      DESTINO FINAL DEL TRASLADO
                    </div>
                    <strong style={{ fontSize: 13, color: "#0f172a", display: "block" }}>
                      🏥 {viajeActivoObj.destino}
                    </strong>
                    <span style={{ fontSize: 11.5, color: "#64748b" }}>
                      Finalización del recorrido de pasajeros
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: "40px 24px",
              textAlign: "center",
              background: "#ffffff",
              borderRadius: 20,
              border: "1.5px solid #dce8df",
              color: "#64748b",
            }}
          >
            No hay ningún viaje seleccionado. Hacé click en cualquiera de los viajes de la lista superior para visualizar su hoja de ruta.
          </div>
        )}
      </div>
    </div>
  );
}
