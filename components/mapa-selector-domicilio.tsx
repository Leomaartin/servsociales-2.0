"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { COOPERATIVA_ZARATE } from "../lib/geo-utils";

export interface Coordenada {
  lat: number;
  lng: number;
}

export interface SugerenciaDireccionItem {
  id: string;
  direccionCompleta: string;
  calle: string;
  altura: string;
  barrio?: string;
  localidad: string;
  provincia: string;
  lat: number;
  lng: number;
  fuente?: string;
}

interface MapaSelectorDomicilioProps {
  direccionInicial?: string;
  coordInicial?: Coordenada | null;
  onSelect: (coord: Coordenada, direccionTexto: string, validada?: boolean) => void;
  altura?: number;
  requerido?: boolean;
}

export default function MapaSelectorDomicilio({
  direccionInicial = "",
  coordInicial = null,
  onSelect,
  altura = 440,
  requerido = true,
}: MapaSelectorDomicilioProps) {
  const inlineMapSlotRef = useRef<HTMLDivElement | null>(null);
  const fullscreenMapSlotRef = useRef<HTMLDivElement | null>(null);
  const leafletHostElRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  const [leafletListo, setLeafletListo] = useState(false);
  const [textoBusqueda, setTextoBusqueda] = useState(direccionInicial);
  const [sugerencias, setSugerencias] = useState<SugerenciaDireccionItem[]>([]);
  const [mostrarDropdown, setMostrarDropdown] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [geocodificandoInversa, setGeocodificandoInversa] = useState(false);
  const [obteniendoGPS, setObteniendoGPS] = useState(false);
  const [coordSeleccionada, setCoordSeleccionada] = useState<Coordenada | null>(coordInicial);
  const [ubicacionValidada, setUbicacionValidada] = useState<boolean>(Boolean(coordInicial));
  const [expandido, setExpandido] = useState(false);

  // 1. Cargar Leaflet dinámicamente si no está en el DOM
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

  // 2. Cerrar dropdown al hacer click afuera
  useEffect(() => {
    const handleClickAfuera = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setMostrarDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickAfuera);
    return () => document.removeEventListener("mousedown", handleClickAfuera);
  }, []);

  // Recalcular tamaño del mapa y reubicar contenedor Leaflet entre vista normal y pantalla completa (Portal)
  useEffect(() => {
    if (expandido) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    const hostEl = leafletHostElRef.current;
    const targetSlot = expandido ? fullscreenMapSlotRef.current : inlineMapSlotRef.current;
    if (hostEl && targetSlot && hostEl.parentElement !== targetSlot) {
      targetSlot.appendChild(hostEl);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && expandido) {
        setExpandido(false);
      }
    };
    if (expandido) {
      window.addEventListener("keydown", handleKeyDown);
    }

    const t1 = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 60);
    const t2 = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 220);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [expandido, leafletListo]);

  // 3. Crear icono limpio para el pin de retiro
  const crearIconoRetiro = () => {
    const L = (window as any).L;
    if (!L) return null;
    return L.divIcon({
      className: "custom-pin-retiro-afiliado",
      html: `
        <div style="background: #166534; color: #ffffff; width: 38px; height: 38px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; border: 3px solid #ffffff; box-shadow: 0 5px 16px rgba(22,101,52,0.45); cursor: grab;">
          <div style="width: 11px; height: 11px; border-radius: 50%; background: #ffffff; transform: rotate(45deg);"></div>
        </div>
      `,
      iconSize: [38, 38],
      iconAnchor: [19, 38],
    });
  };

  // 4. Posicionar o mover marcador en el mapa (sin popups molestos tapando calles)
  const colocarMarcador = (lat: number, lng: number) => {
    if (!mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const icono = crearIconoRetiro();

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      if (icono) markerRef.current.setIcon(icono);
    } else {
      const marker = L.marker([lat, lng], {
        icon: icono,
        draggable: true,
      }).addTo(mapInstanceRef.current);

      marker.on("dragend", async (ev: any) => {
        const pos = ev.target.getLatLng();
        handlePuntoMovido(pos.lat, pos.lng);
      });

      markerRef.current = marker;
    }
  };

  // 5. Inicializar Mapa Leaflet en un nodo DOM persistente (para poder moverlo al portal sin recrear el mapa)
  useEffect(() => {
    if (!leafletListo || mapInstanceRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    const targetSlot = expandido ? fullscreenMapSlotRef.current : inlineMapSlotRef.current;
    if (!targetSlot) return;

    if (!leafletHostElRef.current) {
      const el = document.createElement("div");
      el.style.width = "100%";
      el.style.height = "100%";
      leafletHostElRef.current = el;
    }
    if (leafletHostElRef.current.parentElement !== targetSlot) {
      targetSlot.appendChild(leafletHostElRef.current);
    }

    let initCoord: [number, number] = [COOPERATIVA_ZARATE.lat, COOPERATIVA_ZARATE.lng];
    let tieneUbicacionPrevia = false;

    if (coordInicial) {
      initCoord = [coordInicial.lat, coordInicial.lng];
      tieneUbicacionPrevia = true;
    } else {
      try {
        const saved = localStorage.getItem("cez_domicilio_guardado");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.coord?.lat && parsed?.coord?.lng && parsed?.texto) {
            initCoord = [parsed.coord.lat, parsed.coord.lng];
            setTextoBusqueda(parsed.texto);
            setCoordSeleccionada(parsed.coord);
            setUbicacionValidada(true);
            onSelect(parsed.coord, parsed.texto, true);
            tieneUbicacionPrevia = true;
          }
        }
      } catch {}
    }

    const map = L.map(leafletHostElRef.current, {
      center: initCoord,
      zoom: tieneUbicacionPrevia ? 16 : 15,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    mapInstanceRef.current = map;

    if (tieneUbicacionPrevia) {
      colocarMarcador(initCoord[0], initCoord[1]);
    }

    // Click en cualquier calle del mapa para mover o fijar el pin
    map.on("click", (e: any) => {
      const { lat, lng } = e.latlng;
      handlePuntoMovido(lat, lng);
    });

    // Asegurar tamaño correcto tras renderizar
    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, [leafletListo]);

  // Sincronizar si cambian las props iniciales desde el padre
  useEffect(() => {
    if (direccionInicial && direccionInicial !== textoBusqueda) {
      setTextoBusqueda(direccionInicial);
    }
    if (
      coordInicial &&
      (!coordSeleccionada ||
        coordInicial.lat !== coordSeleccionada.lat ||
        coordInicial.lng !== coordSeleccionada.lng)
    ) {
      setCoordSeleccionada(coordInicial);
      setUbicacionValidada(true);
      if (mapInstanceRef.current) {
        colocarMarcador(coordInicial.lat, coordInicial.lng);
        mapInstanceRef.current.setView([coordInicial.lat, coordInicial.lng], 16);
      }
    }
  }, [direccionInicial, coordInicial]);

  // 6. Geocodificación inversa al hacer clic o arrastrar el pin
  const handlePuntoMovido = async (lat: number, lng: number) => {
    setCoordSeleccionada({ lat, lng });
    colocarMarcador(lat, lng);

    try {
      setGeocodificandoInversa(true);
      const res = await fetch(`/api/geocodificar?reverse=1&lat=${lat}&lng=${lng}`);
      if (res.ok) {
        const data = await res.json();
        if (data.sugerencias && data.sugerencias.length > 0) {
          const sug = data.sugerencias[0];
          setTextoBusqueda(sug.direccionCompleta);
          setUbicacionValidada(true);
          onSelect({ lat, lng }, sug.direccionCompleta, true);

          try {
            localStorage.setItem(
              "cez_domicilio_guardado",
              JSON.stringify({ texto: sug.direccionCompleta, coord: { lat, lng } })
            );
          } catch {}
          return;
        }
      }
    } catch (err) {
      console.warn("Error en geocodificación inversa:", err);
    } finally {
      setGeocodificandoInversa(false);
    }

    const textoFallback = `Punto en Zárate (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    setTextoBusqueda(textoFallback);
    setUbicacionValidada(true);
    onSelect({ lat, lng }, textoFallback, true);

    try {
      localStorage.setItem(
        "cez_domicilio_guardado",
        JSON.stringify({ texto: textoFallback, coord: { lat, lng } })
      );
    } catch {}
  };

  // 7. Buscador con Autocompletado en tiempo real (debounced)
  useEffect(() => {
    const q = textoBusqueda.trim();
    if (q.length < 3 || ubicacionValidada) {
      setSugerencias([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setBuscando(true);
        const res = await fetch(`/api/geocodificar?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.sugerencias && data.sugerencias.length > 0) {
            setSugerencias(data.sugerencias);
            setMostrarDropdown(true);
          } else {
            setSugerencias([]);
          }
        }
      } catch (err) {
        console.warn("Error en autocompletado:", err);
      } finally {
        setBuscando(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [textoBusqueda, ubicacionValidada]);

  // 8. Seleccionar sugerencia del dropdown
  const handleSeleccionarSugerencia = (sug: SugerenciaDireccionItem) => {
    setTextoBusqueda(sug.direccionCompleta);
    setCoordSeleccionada({ lat: sug.lat, lng: sug.lng });
    setUbicacionValidada(true);
    setMostrarDropdown(false);
    setSugerencias([]);

    onSelect({ lat: sug.lat, lng: sug.lng }, sug.direccionCompleta, true);

    try {
      localStorage.setItem(
        "cez_domicilio_guardado",
        JSON.stringify({ texto: sug.direccionCompleta, coord: { lat: sug.lat, lng: sug.lng } })
      );
    } catch {}

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([sug.lat, sug.lng], 17, { duration: 1 });
      colocarMarcador(sug.lat, sug.lng);
    }
  };

  // 9. Geolocalización por GPS del dispositivo
  const handleMiUbicacionActual = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      alert("Tu navegador no soporta geolocalización por GPS.");
      return;
    }
    setObteniendoGPS(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setObteniendoGPS(false);
        const { latitude, longitude } = pos.coords;
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 17, { duration: 1 });
        }
        handlePuntoMovido(latitude, longitude);
      },
      () => {
        setObteniendoGPS(false);
        alert("No se pudo obtener tu ubicación actual. Comprobá los permisos de GPS de tu navegador.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // 10. Cambiar texto en el input manualmente
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nuevoTexto = e.target.value;
    setTextoBusqueda(nuevoTexto);
    setUbicacionValidada(false);
    onSelect(
      coordSeleccionada || { lat: COOPERATIVA_ZARATE.lat, lng: COOPERATIVA_ZARATE.lng },
      nuevoTexto,
      false
    );
  };

  const renderBarraBusqueda = () => (
    <div ref={searchContainerRef} style={{ position: "relative", width: "100%" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "stretch", flexWrap: "wrap" }}>
        <div style={{ position: "relative", flex: "1 1 220px", minWidth: 200 }}>
          <span
            style={{
              position: "absolute",
              left: 13,
              top: "50%",
              transform: "translateY(-50%)",
              color: ubicacionValidada ? "#166534" : "#64748b",
              display: "inline-flex",
              pointerEvents: "none",
            }}
          >
            {ubicacionValidada ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            )}
          </span>

          <input
            type="text"
            required={requerido}
            className="form-input"
            value={textoBusqueda}
            onChange={handleInputChange}
            onFocus={() => {
              if (sugerencias.length > 0) setMostrarDropdown(true);
            }}
            placeholder="Escribí tu calle y altura (ej: San Martín 450)..."
            style={{
              paddingLeft: 38,
              paddingRight: textoBusqueda ? 36 : 12,
              borderColor: ubicacionValidada ? "#16a34a" : "#cbd5e1",
              background: ubicacionValidada ? "#f0fdf4" : "#ffffff",
              fontWeight: 600,
              color: "#0f172a",
              transition: "border-color 0.2s ease, background 0.2s ease",
            }}
          />

          {buscando || geocodificandoInversa ? (
            <span
              style={{
                position: "absolute",
                right: 12,
                top: "50%",
                transform: "translateY(-50%)",
                width: 15,
                height: 15,
                borderRadius: "50%",
                border: "2px solid #16a34a",
                borderRightColor: "transparent",
                animation: "spinSlow 0.6s linear infinite",
              }}
            />
          ) : textoBusqueda ? (
            <button
              type="button"
              onClick={() => {
                setTextoBusqueda("");
                setCoordSeleccionada(null);
                setUbicacionValidada(false);
                setSugerencias([]);
                if (markerRef.current && mapInstanceRef.current) {
                  mapInstanceRef.current.removeLayer(markerRef.current);
                  markerRef.current = null;
                }
              }}
              style={{
                position: "absolute",
                right: 10,
                top: "50%",
                transform: "translateY(-50%)",
                background: "#e2e8f0",
                border: "none",
                borderRadius: "50%",
                width: 22,
                height: 22,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 800,
                color: "#475569",
                cursor: "pointer",
              }}
              title="Borrar dirección"
            >
              ✕
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleMiUbicacionActual}
          disabled={obteniendoGPS}
          style={{
            padding: "0 13px",
            minHeight: 42,
            background: "#ffffff",
            border: "1.5px solid #cbd5e1",
            borderRadius: 10,
            color: "#166534",
            fontWeight: 700,
            fontSize: 12.5,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
          title="Usar mi ubicación actual"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            <circle cx="12" cy="12" r="7" />
          </svg>
          <span>{obteniendoGPS ? "Ubicando..." : "Mi ubicación actual"}</span>
        </button>
      </div>

      {/* Sugerencias desplegables limpias */}
      {mostrarDropdown && sugerencias.length > 0 && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 2000,
            background: "#ffffff",
            borderRadius: 12,
            border: "1px solid #cbd5e1",
            boxShadow: "0 12px 28px rgba(15, 23, 42, 0.14)",
            overflow: "hidden",
          }}
        >
          <div style={{ maxHeight: 220, overflowY: "auto" }}>
            {sugerencias.map((sug) => (
              <button
                key={sug.id}
                type="button"
                onClick={() => handleSeleccionarSugerencia(sug)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 14px",
                  background: "transparent",
                  border: "none",
                  borderBottom: "1px solid #f1f5f9",
                  textAlign: "left",
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = "#f8fafc")}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: "#0f172a" }}>
                    {sug.calle} {sug.altura}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#64748b" }}>
                    {sug.barrio ? `${sug.barrio}, ` : ""}
                    {sug.localidad}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          width: "100%",
        }}
      >
        {!expandido && renderBarraBusqueda()}

        {/* MAPA AMPLIO Y COMPLETAMENTE DESPEJADO (SIN CARTELES ENCIMA) */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: altura,
            minHeight: 400,
            borderRadius: 14,
            overflow: "hidden",
            border: ubicacionValidada ? "2px solid #16a34a" : "1.5px solid #cbd5e1",
            boxShadow: "0 4px 16px rgba(15, 23, 42, 0.06)",
          }}
        >
          <div ref={inlineMapSlotRef} style={{ width: "100%", height: "100%" }} />

          {/* Botón discreto para abrir el mapa en pantalla completa (zIndex > controles Leaflet 1000) */}
          <button
            type="button"
            onClick={() => setExpandido(true)}
            title="Ampliar mapa en pantalla completa"
            style={{
              position: "absolute",
              top: 10,
              right: 10,
              zIndex: 1200,
              background: "rgba(255, 255, 255, 0.96)",
              color: "#0f172a",
              border: "1px solid #cbd5e1",
              borderRadius: 10,
              padding: "7px 11px",
              fontSize: 12,
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
              boxShadow: "0 2px 10px rgba(15, 23, 42, 0.14)",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
            <span>Ampliar</span>
          </button>
        </div>

        {/* Línea sutil de estado debajo del mapa (fuera del mapa) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            fontSize: 12,
            color: ubicacionValidada ? "#166534" : "#64748b",
            fontWeight: ubicacionValidada ? 600 : 500,
            padding: "0 2px",
          }}
        >
          <span>
            {ubicacionValidada
              ? "✓ Punto marcado en el mapa. Podés arrastrarlo si querés ajustarlo."
              : "Tocá tu ubicación en el mapa o buscala por calle y altura."}
          </span>
        </div>
      </div>

      {/* OVERLAY EN PORTAL DIRECTO EN document.body PARA PANTALLA COMPLETA REAL EN CELULAR */}
      {expandido && typeof document !== "undefined"
        ? createPortal(
            <div
              style={{
                position: "fixed",
                inset: 0,
                width: "100vw",
                height: "100dvh",
                zIndex: 999999,
                background: "#ffffff",
                display: "flex",
                flexDirection: "column",
                paddingTop: "max(12px, env(safe-area-inset-top))",
                paddingBottom: "max(12px, env(safe-area-inset-bottom))",
                paddingLeft: 12,
                paddingRight: 12,
                gap: 10,
                boxSizing: "border-box",
              }}
            >
              {/* Barra superior fija siempre visible para cerrar en celular */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexShrink: 0,
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 800, color: "#184e2c" }}>
                  Ubicación en mapa
                </span>
                <button
                  type="button"
                  onClick={() => setExpandido(false)}
                  style={{
                    minHeight: 40,
                    padding: "0 16px",
                    background: "#166534",
                    border: "none",
                    borderRadius: 10,
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: 13.5,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    boxShadow: "0 2px 8px rgba(22, 101, 52, 0.25)",
                  }}
                >
                  <span>✕ Cerrar mapa</span>
                </button>
              </div>

              {renderBarraBusqueda()}

              <div
                style={{
                  position: "relative",
                  width: "100%",
                  flex: 1,
                  minHeight: 0,
                  borderRadius: 14,
                  overflow: "hidden",
                  border: ubicacionValidada ? "2px solid #16a34a" : "1.5px solid #cbd5e1",
                }}
              >
                <div ref={fullscreenMapSlotRef} style={{ width: "100%", height: "100%" }} />

                <button
                  type="button"
                  onClick={() => setExpandido(false)}
                  title="Salir de pantalla completa"
                  style={{
                    position: "absolute",
                    top: 10,
                    right: 10,
                    zIndex: 1200,
                    background: "rgba(255, 255, 255, 0.96)",
                    color: "#0f172a",
                    border: "1px solid #cbd5e1",
                    borderRadius: 10,
                    padding: "8px 12px",
                    fontSize: 12.5,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    cursor: "pointer",
                    boxShadow: "0 2px 10px rgba(15, 23, 42, 0.18)",
                  }}
                >
                  <span>Reducir</span>
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexShrink: 0,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: ubicacionValidada ? "#166534" : "#64748b",
                    fontWeight: ubicacionValidada ? 700 : 500,
                    flex: "1 1 180px",
                  }}
                >
                  {ubicacionValidada
                    ? "✓ Punto marcado en el mapa."
                    : "Tocá tu domicilio en el mapa o buscalo arriba."}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandido(false)}
                  style={{
                    minHeight: 42,
                    padding: "0 18px",
                    background: "#0f172a",
                    border: "none",
                    borderRadius: 10,
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  ✓ Listo
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
