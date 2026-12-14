"use client";

import React, { useEffect, useRef, useState } from "react";

export interface Coordenada {
  lat: number;
  lng: number;
}

interface ResultadoBusqueda {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  name?: string;
  address?: {
    road?: string;
    house_number?: string;
    suburb?: string;
    city?: string;
    town?: string;
    state?: string;
  };
}

interface MapaTrayectoProps {
  editable?: boolean;
  partidaNombre?: string;
  destinoNombre?: string;
  partidaCoord?: Coordenada | null;
  destinoCoord?: Coordenada | null;
  onChangePartida?: (coord: Coordenada, direccionSugerida?: string) => void;
  onChangeDestino?: (coord: Coordenada, direccionSugerida?: string) => void;
  altura?: number;
}

// Centro por defecto: Zárate, Provincia de Buenos Aires
export const CENTRO_ZARATE: Coordenada = { lat: -34.0981, lng: -59.0286 };

function formatearNombreResultado(item: ResultadoBusqueda): string {
  const addr = item.address;
  const calle = addr?.road || item.name || "";
  const altura = addr?.house_number ? ` ${addr.house_number}` : "";
  const localidad = addr?.city || addr?.town || addr?.suburb || "";
  if (calle && localidad) {
    return `${calle}${altura}, ${localidad}`;
  }
  const partes = item.display_name.split(",").map((p) => p.trim());
  return partes.slice(0, 3).join(", ");
}

export default function MapaTrayecto({
  editable = false,
  partidaNombre,
  destinoNombre,
  partidaCoord,
  destinoCoord,
  onChangePartida,
  onChangeDestino,
  altura = 300,
}: MapaTrayectoProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerPartidaRef = useRef<any>(null);
  const markerDestinoRef = useRef<any>(null);
  const routeLineRef = useRef<any>(null);

  const [modoMarcado, setModoMarcado] = useState<"partida" | "destino">("partida");
  const modoMarcadoRef = useRef<"partida" | "destino">("partida");
  const [distanciaKm, setDistanciaKm] = useState<string | null>(null);
  const [leafletListo, setLeafletListo] = useState(false);
  const [agrandado, setAgrandado] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const esPantallaCompleta = isFullscreen || agrandado;

  const togglePantallaCompleta = async () => {
    try {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } else if (wrapperRef.current?.requestFullscreen) {
        await wrapperRef.current.requestFullscreen();
      } else {
        setAgrandado((prev) => !prev);
      }
    } catch {
      setAgrandado((prev) => !prev);
    }
  };

  // Estado para la barra de búsqueda de direcciones
  const [busquedaTexto, setBusquedaTexto] = useState("");
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);
  const [resultadosBusqueda, setResultadosBusqueda] = useState<ResultadoBusqueda[]>([]);
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null);

  useEffect(() => {
    modoMarcadoRef.current = modoMarcado;
  }, [modoMarcado]);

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

    const existingScript = document.getElementById("leaflet-js") as HTMLScriptElement | null;
    if (existingScript) {
      if ((window as any).L) {
        setLeafletListo(true);
      } else {
        existingScript.addEventListener("load", () => setLeafletListo(true));
      }
      return;
    }

    const script = document.createElement("script");
    script.id = "leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => setLeafletListo(true);
    script.onerror = () => {
      const fallbackScript = document.createElement("script");
      fallbackScript.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js";
      fallbackScript.onload = () => setLeafletListo(true);
      document.body.appendChild(fallbackScript);
    };
    document.body.appendChild(script);
  }, []);

  // Inicializar el mapa centrado en Zárate
  useEffect(() => {
    if (!leafletListo || !mapContainerRef.current || mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const centroInicial = partidaCoord || destinoCoord || CENTRO_ZARATE;
    const map = L.map(mapContainerRef.current).setView(
      [centroInicial.lat, centroInicial.lng],
      14
    );

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    if (editable) {
      map.on("click", async (e: any) => {
        const { lat, lng } = e.latlng;
        const coord = {
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        };

        let nombreLugar: string | undefined;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coord.lat}&lon=${coord.lng}`
          );
          if (res.ok) {
            const data = await res.json();
            const road = data?.address?.road || data?.address?.suburb || data?.name;
            const number = data?.address?.house_number || "";
            const city = data?.address?.city || data?.address?.town || "";
            if (road) {
              nombreLugar = `${road}${number ? " " + number : ""}${city ? `, ${city}` : ""}`;
            }
          }
        } catch {
          // Ignorar fallo de geocodificación
        }

        if (modoMarcadoRef.current === "partida") {
          onChangePartida?.(coord, nombreLugar);
          setModoMarcado("destino");
        } else {
          onChangeDestino?.(coord, nombreLugar);
        }
      });
    }

    mapInstanceRef.current = map;

    setTimeout(() => map.invalidateSize(), 80);
    setTimeout(() => map.invalidateSize(), 250);
    setTimeout(() => map.invalidateSize(), 600);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [leafletListo, editable]);

  // Sincronizar estado con el evento nativo de fullscreen del navegador
  useEffect(() => {
    const handleFsChange = () => {
      const fsActivo = Boolean(document.fullscreenElement);
      setIsFullscreen(fsActivo);
      if (!fsActivo) {
        setAgrandado(false);
      }
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 60);
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 200);
      setTimeout(() => mapInstanceRef.current?.invalidateSize(), 500);
    };

    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
    };
  }, []);

  // Recalcular tamaño de Leaflet al agrandar o achicar el mapa (pantalla completa)
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    const t1 = setTimeout(() => mapInstanceRef.current?.invalidateSize(), 60);
    const t2 = setTimeout(() => mapInstanceRef.current?.invalidateSize(), 200);
    const t3 = setTimeout(() => mapInstanceRef.current?.invalidateSize(), 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [esPantallaCompleta]);

  // Permitir cerrar la pantalla completa con la tecla Escape
  useEffect(() => {
    if (!esPantallaCompleta) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
        setAgrandado(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [esPantallaCompleta]);

  // Actualizar marcadores y línea de ruta
  useEffect(() => {
    if (!leafletListo || !mapInstanceRef.current) return;
    const L = (window as any).L;
    const map = mapInstanceRef.current;

    if (markerPartidaRef.current) {
      map.removeLayer(markerPartidaRef.current);
      markerPartidaRef.current = null;
    }
    if (markerDestinoRef.current) {
      map.removeLayer(markerDestinoRef.current);
      markerDestinoRef.current = null;
    }
    if (routeLineRef.current) {
      map.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }

    const iconPartida = L.divIcon({
      className: "",
      html: `<div style="background:#184e2c;color:#d4e137;font-weight:800;font-size:12px;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:3px solid #ffffff;box-shadow:0 3px 8px rgba(0,0,0,0.3);">A</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    const iconDestino = L.divIcon({
      className: "",
      html: `<div style="background:#d4e137;color:#184e2c;font-weight:800;font-size:12px;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:3px solid #184e2c;box-shadow:0 3px 8px rgba(0,0,0,0.3);">B</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });

    if (partidaCoord) {
      markerPartidaRef.current = L.marker([partidaCoord.lat, partidaCoord.lng], {
        icon: iconPartida,
      })
        .addTo(map)
        .bindPopup(`<strong>Partida:</strong> ${partidaNombre || "Punto A"}`);
    }

    if (destinoCoord) {
      markerDestinoRef.current = L.marker([destinoCoord.lat, destinoCoord.lng], {
        icon: iconDestino,
      })
        .addTo(map)
        .bindPopup(`<strong>Llegada:</strong> ${destinoNombre || "Punto B"}`);
    }

    if (partidaCoord && destinoCoord) {
      fetch(
        `https://router.project-osrm.org/route/v1/driving/${partidaCoord.lng},${partidaCoord.lat};${destinoCoord.lng},${destinoCoord.lat}?overview=full&geometries=geojson`
      )
        .then((r) => r.json())
        .then((data) => {
          if (!mapInstanceRef.current) return;
          if (routeLineRef.current) {
            map.removeLayer(routeLineRef.current);
          }
          const route = data?.routes?.[0];
          if (route?.geometry?.coordinates) {
            const latlngs = route.geometry.coordinates.map((c: [number, number]) => [
              c[1],
              c[0],
            ]);
            routeLineRef.current = L.polyline(latlngs, {
              color: "#1e7e45",
              weight: 5,
              opacity: 0.9,
            }).addTo(map);
            if (route.distance) {
              setDistanciaKm((route.distance / 1000).toFixed(1));
            }
            try {
              const bounds = routeLineRef.current.getBounds();
              if (bounds && (typeof bounds.isValid !== "function" || bounds.isValid())) {
                map.fitBounds(bounds, { padding: [36, 36] });
              }
            } catch {}
          } else {
            throw new Error("Sin geometría OSRM");
          }
        })
        .catch(() => {
          if (!mapInstanceRef.current) return;
          routeLineRef.current = L.polyline(
            [
              [partidaCoord.lat, partidaCoord.lng],
              [destinoCoord.lat, destinoCoord.lng],
            ],
            {
              color: "#1e7e45",
              weight: 4,
              dashArray: "8, 8",
            }
          ).addTo(map);
          try {
            const bounds = routeLineRef.current.getBounds();
            if (bounds && (typeof bounds.isValid !== "function" || bounds.isValid())) {
              map.fitBounds(bounds, { padding: [36, 36] });
            }
          } catch {}
        });
    } else if (partidaCoord) {
      map.setView([partidaCoord.lat, partidaCoord.lng], 14);
      setDistanciaKm(null);
    } else if (destinoCoord) {
      map.setView([destinoCoord.lat, destinoCoord.lng], 14);
      setDistanciaKm(null);
    } else {
      map.setView([CENTRO_ZARATE.lat, CENTRO_ZARATE.lng], 14);
      setDistanciaKm(null);
    }
  }, [leafletListo, partidaCoord, destinoCoord, partidaNombre, destinoNombre]);

  async function ejecutarBusquedaDireccion() {
    const q = busquedaTexto.trim();
    if (!q) return;

    setBuscandoDireccion(true);
    setErrorBusqueda(null);
    setResultadosBusqueda([]);

    try {
      // Si el usuario no especificó ciudad, probamos primero con Zárate y luego general en Argentina
      const incluyeCiudad = /zarate|zárate|campana|pilar|escobar|buenos aires|caba|capital|plata/i.test(q);
      const queryPrincipal = incluyeCiudad ? `${q}, Argentina` : `${q}, Zárate, Buenos Aires, Argentina`;

      let res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=ar&q=${encodeURIComponent(
          queryPrincipal
        )}`
      );
      let data: ResultadoBusqueda[] = res.ok ? await res.json() : [];

      if (!Array.isArray(data) || data.length === 0) {
        res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=ar&q=${encodeURIComponent(
            `${q}, Argentina`
          )}`
        );
        data = res.ok ? await res.json() : [];
      }

      if (!Array.isArray(data) || data.length === 0) {
        setErrorBusqueda("No se encontraron resultados para esa dirección.");
      } else {
        setResultadosBusqueda(data);
      }
    } catch {
      setErrorBusqueda("No se pudo conectar con el buscador de direcciones.");
    } finally {
      setBuscandoDireccion(false);
    }
  }

  function seleccionarResultado(item: ResultadoBusqueda) {
    const coord: Coordenada = {
      lat: Number(Number(item.lat).toFixed(6)),
      lng: Number(Number(item.lon).toFixed(6)),
    };
    const etiqueta = formatearNombreResultado(item);

    if (modoMarcado === "partida") {
      onChangePartida?.(coord, etiqueta);
      setModoMarcado("destino");
    } else {
      onChangeDestino?.(coord, etiqueta);
    }

    setResultadosBusqueda([]);
    setBusquedaTexto("");
  }

  const googleMapsUrl = (() => {
    const origin = partidaCoord
      ? `${partidaCoord.lat},${partidaCoord.lng}`
      : encodeURIComponent(partidaNombre ? `${partidaNombre}, Zárate` : "Zárate, Buenos Aires");
    const destination = destinoCoord
      ? `${destinoCoord.lat},${destinoCoord.lng}`
      : encodeURIComponent(destinoNombre || "Buenos Aires");
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=driving`;
  })();

  return (
    <div
      ref={wrapperRef}
      className={`mapa-fullscreen-root ${esPantallaCompleta ? "mapa-en-pantalla-completa" : ""}`}
      style={
        agrandado && !isFullscreen
          ? {
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              width: "100vw",
              height: "100dvh",
              zIndex: 999999,
              background: "#ffffff",
              display: "flex",
              flexDirection: "column",
              paddingTop: "env(safe-area-inset-top)",
              paddingBottom: "env(safe-area-inset-bottom)",
              paddingLeft: 0,
              paddingRight: 0,
              margin: 0,
              overflow: "hidden",
            }
          : {
              position: "relative",
              zIndex: 1,
              width: "100%",
            }
      }
    >
      <div
        style={{
          width: "100%",
          maxWidth: "100%",
          height: esPantallaCompleta ? "100%" : "auto",
          borderRadius: esPantallaCompleta ? 0 : 16,
          overflow: "hidden",
          border: esPantallaCompleta ? "none" : "1.5px solid #cfe0d4",
          background: "#ffffff",
          boxShadow: "none",
          display: "flex",
          flexDirection: "column",
          flex: esPantallaCompleta ? 1 : undefined,
          minHeight: 0,
        }}
      >
        {/* Barra superior de controles del mapa */}
        <div
          style={{
            padding: esPantallaCompleta ? "12px 20px" : "10px 14px",
            background: "#ffffff",
            borderBottom: "1px solid #dce8df",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexShrink: 0,
          }}
        >
          {editable ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#184e2c", marginRight: 4 }}>
                Marcando en mapa:
              </span>
              <button
                type="button"
                onClick={() => setModoMarcado("partida")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 999,
                  border: modoMarcado === "partida" ? "2px solid #184e2c" : "1px solid #cbd5e1",
                  background: modoMarcado === "partida" ? "#184e2c" : "#f8fafc",
                  color: modoMarcado === "partida" ? "#d4e137" : "#334155",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                A · Punto de Partida
              </button>
              <button
                type="button"
                onClick={() => setModoMarcado("destino")}
                style={{
                  padding: "6px 12px",
                  borderRadius: 999,
                  border: modoMarcado === "destino" ? "2px solid #184e2c" : "1px solid #cbd5e1",
                  background: modoMarcado === "destino" ? "#d4e137" : "#f8fafc",
                  color: "#184e2c",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                B · Punto de Llegada
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#184e2c" }}>
                Ruta proyectada: {partidaNombre || "Partida"} → {destinoNombre || "Destino"}
              </span>
              {distanciaKm && (
                <span
                  style={{
                    padding: "3px 10px",
                    borderRadius: 999,
                    background: "#e8f3ec",
                    color: "#1e7e45",
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  ~{distanciaKm} km
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={togglePantallaCompleta}
            style={{
              padding: "7px 14px",
              borderRadius: 8,
              border: esPantallaCompleta ? "1px solid #b91c1c" : "1px solid #184e2c",
              background: esPantallaCompleta ? "#dc2626" : "#f1f6f3",
              color: esPantallaCompleta ? "#ffffff" : "#184e2c",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              boxShadow: esPantallaCompleta ? "0 2px 8px rgba(220, 38, 38, 0.3)" : "none",
            }}
          >
            {esPantallaCompleta ? "✕ Salir de pantalla completa (Esc)" : "⛶ Pantalla completa"}
          </button>
        </div>

        {/* Barra de búsqueda de direcciones (solo en modo editable) */}
        {editable && (
          <div
            style={{
              padding: "10px 14px",
              background: "#f8fbf9",
              borderBottom: "1px solid #dce8df",
            }}
          >
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="text"
                value={busquedaTexto}
                onChange={(e) => setBusquedaTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    ejecutarBusquedaDireccion();
                  }
                }}
                placeholder={
                  modoMarcado === "partida"
                    ? "Buscar dirección para Punto de Partida (A) (ej: Justa Lima 400, Zárate)..."
                    : "Buscar dirección para Punto de Llegada (B) (ej: Hospital Virgen del Carmen)..."
                }
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: "1px solid #bdd5c4",
                  fontSize: 13,
                  background: "#ffffff",
                  color: "#184e2c",
                }}
              />
              <button
                type="button"
                onClick={ejecutarBusquedaDireccion}
                disabled={buscandoDireccion}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: "none",
                  background: "#184e2c",
                  color: "#d4e137",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {buscandoDireccion ? "Buscando..." : "Buscar"}
              </button>
            </div>

            {errorBusqueda && (
              <div
                style={{
                  marginTop: 6,
                  fontSize: 12,
                  color: "#991b1b",
                  fontWeight: 600,
                }}
              >
                {errorBusqueda}
              </div>
            )}

            {resultadosBusqueda.length > 0 && (
              <div
                style={{
                  marginTop: 8,
                  background: "#ffffff",
                  border: "1px solid #cfe0d4",
                  borderRadius: 10,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {resultadosBusqueda.map((item) => (
                  <button
                    key={item.place_id}
                    type="button"
                    onClick={() => seleccionarResultado(item)}
                    style={{
                      padding: "8px 12px",
                      textAlign: "left",
                      background: "transparent",
                      border: "none",
                      borderBottom: "1px solid #edf3ef",
                      fontSize: 12,
                      color: "#184e2c",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span>
                      <strong>{formatearNombreResultado(item)}</strong>
                      <span
                        style={{
                          display: "block",
                          fontSize: 11,
                          color: "#64748b",
                        }}
                      >
                        {item.display_name}
                      </span>
                    </span>
                    <span
                      style={{
                        padding: "3px 8px",
                        borderRadius: 999,
                        background: modoMarcado === "partida" ? "#184e2c" : "#d4e137",
                        color: modoMarcado === "partida" ? "#d4e137" : "#184e2c",
                        fontSize: 11,
                        fontWeight: 800,
                        whiteSpace: "nowrap",
                      }}
                    >
                      Usar como {modoMarcado === "partida" ? "Partida (A)" : "Llegada (B)"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Lienzo del mapa */}
        <div
          ref={mapContainerRef}
          className="mapa-canvas-fullscreen"
          style={{
            width: "100%",
            height: esPantallaCompleta ? "100%" : altura,
            flex: esPantallaCompleta ? "1 1 0%" : undefined,
            minHeight: 0,
            background: "#e8f0eb",
          }}
        />

        {/* Panel inferior para el cliente: enlace directo a Google Maps y aclaración referencial */}
        {!editable && (
          <div
            style={{
              padding: "12px 16px",
              background: "#f8fbf9",
              borderTop: "1px solid #dce8df",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              flexShrink: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "9px 18px",
                  borderRadius: 10,
                  background: "#184e2c",
                  color: "#ffffff",
                  fontWeight: 800,
                  fontSize: 13,
                  textDecoration: "none",
                  boxShadow: "0 2px 8px rgba(24, 78, 44, 0.25)",
                  transition: "all 0.2s ease",
                }}
              >
                <span>🗺️</span>
                <span>Abrir recorrido en Google Maps ↗</span>
              </a>

              {distanciaKm && (
                <span style={{ fontSize: 12, color: "#1e7e45", fontWeight: 700 }}>
                  Distancia estimada: ~{distanciaKm} km
                </span>
              )}
            </div>

            <div
              style={{
                fontSize: 12,
                color: "#184e2c",
                lineHeight: 1.45,
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: 8,
                padding: "8px 12px",
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
              }}
            >
              <span style={{ fontSize: 14, flexShrink: 0, marginTop: 1 }}>ℹ️</span>
              <span>
                <strong>Aclaración sobre el recorrido:</strong> El trazado visualizado es una <u>aproximación referencial</u> y no es tal cual ese recorrido exacto. El trayecto real puede variar según el estado del tránsito o el criterio del chofer asignado para garantizar la seguridad del traslado.
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
