"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ViajeDiarioItem, OrdenItem } from "../lib/store";
import {
  COOPERATIVA_ZARATE,
  calcularDistanciaKm,
  ordenarOrdenesPorDistancia,
} from "../lib/geo-utils";

interface MapaRecorridoModalProps {
  viaje: ViajeDiarioItem;
  pasajeros: OrdenItem[];
  onClose: () => void;
  onGuardarOrden?: (nuevasOrdenes: OrdenItem[]) => Promise<void>;
}

export default function MapaRecorridoModal({
  viaje,
  pasajeros,
  onClose,
  onGuardarOrden,
}: MapaRecorridoModalProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);
  const polylineRef = useRef<any>(null);

  const [listaPasajeros, setListaPasajeros] = useState<OrdenItem[]>(() =>
    ordenarOrdenesPorDistancia(pasajeros)
  );
  const [leafletListo, setLeafletListo] = useState(false);
  const [guardandoReorden, setGuardandoReorden] = useState(false);
  const [trazandoRutaReal, setTrazandoRutaReal] = useState(false);
  const [distanciaTotalKm, setDistanciaTotalKm] = useState<string | null>(null);
  const [tiempoEstimadoMin, setTiempoEstimadoMin] = useState<number | null>(null);

  // Carga asíncrona de Leaflet si aún no existe en el DOM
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

  // Generar URL oficial para abrir en Google Maps con múltiples paradas (waypoints)
  const generarGoogleMapsUrl = () => {
    const origen = `${COOPERATIVA_ZARATE.nombre}, ${COOPERATIVA_ZARATE.direccion}`;
    const destino = viaje.destino;

    const waypoints = listaPasajeros
      .map((p) => {
        if (p.direccionRetiro && p.direccionRetiro.trim()) {
          return `${p.direccionRetiro.trim()}, Zárate`;
        }
        if (p.latRetiro != null && p.lngRetiro != null) {
          return `${p.latRetiro},${p.lngRetiro}`;
        }
        return null;
      })
      .filter(Boolean) as string[];

    if (waypoints.length === 0) {
      return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        origen
      )}&destination=${encodeURIComponent(destino)}&travelmode=driving`;
    }

    const waypointsStr = waypoints.map((w) => encodeURIComponent(w)).join("|");
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
      origen
    )}&destination=${encodeURIComponent(
      destino
    )}&waypoints=${waypointsStr}&travelmode=driving`;
  };

  // Inicialización del mapa Leaflet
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

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, [leafletListo]);

  // Dibujar y trazar la RUTA REAL POR CALLES (utilizando OSRM para seguir las calles y avenidas reales)
  useEffect(() => {
    if (!leafletListo || !mapInstanceRef.current || !layerGroupRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    layerGroupRef.current.clearLayers();

    const puntosRuta: [number, number][] = [];

    // 1. Punto de Origen: Cooperativa Eléctrica de Zárate (Punto 0)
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
        `<strong>Punto 0: Cooperativa Eléctrica de Zárate</strong><br/>${COOPERATIVA_ZARATE.direccion}<br/><em>Salida de la flota</em>`
      );

    // 2. Paradas ordenadas de los pasajeros en sus domicilios
    listaPasajeros.forEach((p, idx) => {
      const numParada = idx + 1;
      let lat = p.latRetiro;
      let lng = p.lngRetiro;

      if (lat == null || lng == null) {
        lat = COOPERATIVA_ZARATE.lat + (idx + 1) * 0.0035;
        lng = COOPERATIVA_ZARATE.lng + (idx + 1) * 0.0025;
      }

      puntosRuta.push([lat, lng]);

      const dist = calcularDistanciaKm(
        COOPERATIVA_ZARATE.lat,
        COOPERATIVA_ZARATE.lng,
        lat,
        lng
      );

      const iconoPasajero = L.divIcon({
        className: `pin-parada-${numParada}`,
        html: `
          <div style="background: #2563eb; color: #ffffff; width: 30px; height: 30px; border-radius: 50%; font-weight: 900; font-size: 13px; border: 2.5px solid #ffffff; box-shadow: 0 4px 10px rgba(37,99,235,0.4); display: flex; align-items: center; justify-content: center;">
            ${numParada}
          </div>
        `,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      L.marker([lat, lng], { icon: iconoPasajero })
        .addTo(layerGroupRef.current)
        .bindPopup(`
          <div style="font-family: inherit; font-size: 12.5px;">
            <div style="font-weight: 800; color: #1e40af; margin-bottom: 2px;">
              Parada #${numParada} (${dist.toFixed(1)} km desde CEZ)
            </div>
            <strong>Pasajero:</strong> ${p.nombre}<br/>
            <strong>Domicilio:</strong> ${p.direccionRetiro || "Domicilio en Zárate"}<br/>
            <strong>Teléfono:</strong> ${p.telefono || "Sin registrar"}<br/>
            <div style="margin-top: 6px; padding: 3px 6px; background: #fef3c7; border-radius: 4px; color: #92400e; font-size: 11px; font-weight: 700;">
              ⏱️ Tolerancia: 10 minutos de espera
            </div>
          </div>
        `);
    });

    // 3. Punto de Destino Final del Viaje
    let destLat = viaje.destinoLat;
    let destLng = viaje.destinoLng;
    if (destLat == null || destLng == null) {
      destLat = -34.1036;
      destLng = -59.0195;
    }
    puntosRuta.push([destLat, destLng]);

    const nombreDestinoCorto = viaje.destino.split(",")[0].trim();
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
        `<strong>Destino Final</strong><br/>${viaje.destino}<br/>Llegada prevista: ${viaje.horaSalida} hs aprox.`
      );

    // 4. TRAZADO DE RECORRIDO REAL POR CALLES VÍA OSRM
    if (polylineRef.current) {
      polylineRef.current.remove();
    }

    setTrazandoRutaReal(true);
    const osrmCoords = puntosRuta.map(([lat, lng]) => `${lng},${lat}`).join(";");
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

          // Polilínea verde institucional siguiendo las calles reales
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

          const bounds = L.latLngBounds(streetCoords);
          mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40] });
        } else {
          // Fallback en caso de que OSRM no tenga retorno
          polylineRef.current = L.polyline(puntosRuta, {
            color: "#16a34a",
            weight: 4,
            opacity: 0.85,
            dashArray: "6, 8",
          }).addTo(layerGroupRef.current);

          const bounds = L.latLngBounds(puntosRuta);
          mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40] });
        }
      })
      .catch(() => {
        if (!mapInstanceRef.current || !layerGroupRef.current) return;
        if (polylineRef.current) polylineRef.current.remove();
        polylineRef.current = L.polyline(puntosRuta, {
          color: "#16a34a",
          weight: 4,
          opacity: 0.85,
          dashArray: "6, 8",
        }).addTo(layerGroupRef.current);

        const bounds = L.latLngBounds(puntosRuta);
        mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40] });
      })
      .finally(() => {
        setTrazandoRutaReal(false);
      });
  }, [leafletListo, listaPasajeros, viaje]);

  // Funciones para reordenar las paradas (Subir / Bajar)
  const moverParada = async (indiceOrigen: number, direccion: "arriba" | "abajo") => {
    const indiceDestino = direccion === "arriba" ? indiceOrigen - 1 : indiceOrigen + 1;
    if (indiceDestino < 0 || indiceDestino >= listaPasajeros.length) return;

    const nuevaLista = [...listaPasajeros];
    const [elemento] = nuevaLista.splice(indiceOrigen, 1);
    nuevaLista.splice(indiceDestino, 0, elemento);

    setListaPasajeros(nuevaLista);

    if (onGuardarOrden) {
      setGuardandoReorden(true);
      try {
        await onGuardarOrden(nuevaLista);
      } finally {
        setGuardandoReorden(false);
      }
    }
  };

  return (
    <div
      className="modal-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2500,
        background: "rgba(15, 23, 42, 0.72)",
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
          maxWidth: 960,
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
          borderRadius: 20,
          border: "2px solid #16a34a",
          boxShadow: "0 25px 60px rgba(0,0,0,0.35)",
          overflow: "hidden",
        }}
      >
        {/* Cabecera del Modal */}
        <div
          style={{
            padding: "16px 22px",
            background: "linear-gradient(135deg, #166534 0%, #15803d 100%)",
            color: "#ffffff",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 800,
                color: "#fef08a",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span>🧭 RECORRIDO REAL POR CALLES</span>
              <span
                style={{
                  background: "#eab308",
                  color: "#0f172a",
                  padding: "1px 6px",
                  borderRadius: 4,
                  fontSize: 10,
                }}
              >
                ⏱️ Tolerancia 10 min
              </span>
            </div>
            <h2 style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 800, color: "#ffffff" }}>
              Itinerario: {viaje.partida} → {viaje.destino}
            </h2>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.88)", marginTop: 2 }}>
              Salida: <strong>{viaje.horaSalida} hs</strong> · Partida oficial desde Cooperativa Eléctrica Zárate
              {distanciaTotalKm && (
                <span style={{ marginLeft: 8, color: "#fef08a", fontWeight: 700 }}>
                  ({distanciaTotalKm} km {tiempoEstimadoMin ? `· ~${tiempoEstimadoMin} min` : ""})
                </span>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {/* Botón para abrir directamente la navegación en Google Maps */}
            <a
              href={generarGoogleMapsUrl()}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "8px 16px",
                borderRadius: 10,
                background: "#ffffff",
                color: "#166534",
                fontWeight: 800,
                fontSize: 13,
                textDecoration: "none",
                boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                transition: "all 0.2s ease",
              }}
            >
              <span>🗺️</span>
              <span>Abrir en Google Maps</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              style={{
                background: "rgba(255,255,255,0.2)",
                border: "none",
                color: "#ffffff",
                width: 34,
                height: 34,
                borderRadius: "50%",
                cursor: "pointer",
                fontWeight: 800,
                fontSize: 16,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              title="Cerrar ventana"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Cuerpo del Modal: Mapa interactivo a la izquierda/arriba y lista de paradas reordenables */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1.25fr 1fr",
            gap: 0,
            flex: 1,
            minHeight: 440,
            overflow: "hidden",
          }}
        >
          {/* Contenedor del Mapa Leaflet */}
          <div style={{ position: "relative", width: "100%", height: "100%", minHeight: 400 }}>
            <div
              ref={mapContainerRef}
              style={{ width: "100%", height: "100%" }}
            />
            <div
              style={{
                position: "absolute",
                bottom: 12,
                left: 12,
                zIndex: 500,
                background: "rgba(255, 255, 255, 0.95)",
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
              }}
            >
              <span>🟢 CEZ → 🔵 Paradas Domicilios → 🔴 Destino Final</span>
              {trazandoRutaReal && (
                <span style={{ color: "#166534", fontSize: 11 }}>
                  (Trazando calles reales...)
                </span>
              )}
            </div>
          </div>

          {/* Panel lateral con la lista de paradas y controles de reordenamiento */}
          <div
            style={{
              padding: "16px 18px",
              background: "#f8fafc",
              borderLeft: "1px solid #e2e8f0",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <strong style={{ fontSize: 14, color: "#0f172a" }}>
                Secuencia de Retiro ({listaPasajeros.length} {listaPasajeros.length === 1 ? "pasajero" : "pasajeros"})
              </strong>
              {guardandoReorden && (
                <span style={{ fontSize: 11, color: "#16a34a", fontWeight: 700 }}>
                  Guardando nuevo orden...
                </span>
              )}
            </div>

            <p style={{ margin: 0, fontSize: 12, color: "#64748b" }}>
              Ordenados desde el más cercano al más lejano de la Cooperativa. Podés cambiar el orden con los botones ▲ / ▼.
            </p>

            {/* Parada 0: Cooperativa */}
            <div
              style={{
                padding: "8px 12px",
                borderRadius: 10,
                background: "#f0fdf4",
                border: "1.5px solid #86efac",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  background: "#166534",
                  color: "#ffffff",
                  fontSize: 11,
                  fontWeight: 900,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                0
              </div>
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: 12.5, color: "#166534", display: "block" }}>
                  🏢 Partida: Cooperativa Eléctrica de Zárate
                </strong>
                <span style={{ fontSize: 11, color: "#475569" }}>{COOPERATIVA_ZARATE.direccion}</span>
              </div>
            </div>

            {/* Lista de pasajeros a retirar */}
            {listaPasajeros.length === 0 ? (
              <div
                style={{
                  padding: 20,
                  textAlign: "center",
                  color: "#64748b",
                  fontSize: 13,
                  background: "#ffffff",
                  borderRadius: 10,
                  border: "1px dashed #cbd5e1",
                }}
              >
                Aún no hay pasajeros confirmados para este viaje a domicilio.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {listaPasajeros.map((p, idx) => {
                  const num = idx + 1;
                  const dist =
                    p.latRetiro != null && p.lngRetiro != null
                      ? calcularDistanciaKm(
                          COOPERATIVA_ZARATE.lat,
                          COOPERATIVA_ZARATE.lng,
                          p.latRetiro,
                          p.lngRetiro
                        )
                      : null;

                  return (
                    <div
                      key={p.id}
                      style={{
                        padding: "10px 12px",
                        borderRadius: 10,
                        background: "#ffffff",
                        border: "1.5px solid #e2e8f0",
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        boxShadow: "0 1px 4px rgba(0,0,0,0.03)",
                      }}
                    >
                      <div
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: "50%",
                          background: "#2563eb",
                          color: "#ffffff",
                          fontSize: 12,
                          fontWeight: 900,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {num}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <strong style={{ fontSize: 13, color: "#0f172a" }}>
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
                            fontSize: 11.5,
                            color: "#166534",
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={p.direccionRetiro || "Domicilio en Zárate"}
                        >
                          📍 {p.direccionRetiro || "Domicilio a coordinar en Zárate"}
                        </div>

                        <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>
                          {dist != null ? `a ${dist.toFixed(1)} km de la Cooperativa` : "En Zárate"} · Tel: {p.telefono || "S/D"}
                        </div>
                      </div>

                      {/* Botones para reordenar la parada */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <button
                          type="button"
                          onClick={() => moverParada(idx, "arriba")}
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
                          onClick={() => moverParada(idx, "abajo")}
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

            {/* Parada Final: Destino */}
            <div
              style={{
                marginTop: "auto",
                padding: "8px 12px",
                borderRadius: 10,
                background: "#fef2f2",
                border: "1.5px solid #fca5a5",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  background: "#dc2626",
                  color: "#ffffff",
                  fontSize: 11,
                  fontWeight: 900,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ✓
              </div>
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: 12.5, color: "#991b1b", display: "block" }}>
                  🏥 Destino Final: {viaje.destino}
                </strong>
                <span style={{ fontSize: 11, color: "#64748b" }}>Conclusión del recorrido</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
