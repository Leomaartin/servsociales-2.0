"use client";

import React, { useEffect, useRef, useState } from "react";
import { esSalidaADomicilio, formatearPuntoPartida } from "../lib/geo-utils";

interface Coordenada {
  lat: number;
  lng: number;
}

interface MapaGoogleProps {
  partida: string;
  destino: string;
  horaSalida?: string;
  altura?: number;
  partidaCoord?: Coordenada;
  destinoCoord?: Coordenada;
}

// Coordenadas fijas de referencia rápida
const COORDENADAS_CONOCIDAS: Record<string, Coordenada> = {
  zarate: { lat: -34.0981, lng: -59.0286 },
  "virgen del carmen": { lat: -34.1036, lng: -59.0195 },
  "del carmen": { lat: -34.1036, lng: -59.0195 },
  "clinica del carmen": { lat: -34.0965, lng: -59.0268 },
  "clínica del carmen": { lat: -34.0965, lng: -59.0268 },
  cooperativa: { lat: -34.0972, lng: -59.0245 },
  "terminal zarate": { lat: -34.1045, lng: -59.0358 },
  "terminal de zarate": { lat: -34.1045, lng: -59.0358 },
  "terminal de ómnibus": { lat: -34.1045, lng: -59.0358 },
  "plaza mitre": { lat: -34.0981, lng: -59.0286 },
  lima: { lat: -34.0451, lng: -59.1965 },
  campana: { lat: -34.1672, lng: -58.9593 },
  "san jose": { lat: -34.1672, lng: -58.9593 },
  escobar: { lat: -34.3772, lng: -58.7581 },
  fleni: { lat: -34.3772, lng: -58.7581 },
  pilar: { lat: -34.4557, lng: -58.8648 },
  austral: { lat: -34.4557, lng: -58.8648 },
  caba: { lat: -34.6037, lng: -58.3816 },
  clinicas: { lat: -34.5986, lng: -58.4002 },
  garrahan: { lat: -34.6308, lng: -58.3921 },
  italiano: { lat: -34.6062, lng: -58.4243 },
  finochietto: { lat: -34.5989, lng: -58.4042 },
  ludovica: { lat: -34.9272, lng: -57.9405 },
  aleman: { lat: -34.5888, lng: -58.4005 },
  guemes: { lat: -34.5986, lng: -58.4194 },
  otamendi: { lat: -34.5981, lng: -58.4036 },
  recoleta: { lat: -34.5885, lng: -58.3934 },
  belgrano: { lat: -34.5627, lng: -58.4564 },
  almagro: { lat: -34.6097, lng: -58.4206 },
  palermo: { lat: -34.5833, lng: -58.4167 },
  laplata: { lat: -34.9214, lng: -57.9545 },
  "la plata": { lat: -34.9214, lng: -57.9545 },
};

function estimarCoordenada(texto: string, porDefecto: Coordenada): Coordenada {
  if (!texto) return porDefecto;
  const t = texto.toLowerCase();
  for (const [clave, coord] of Object.entries(COORDENADAS_CONOCIDAS)) {
    if (t.includes(clave)) return coord;
  }
  return porDefecto;
}

// Función auxiliar para determinar si un destino está dentro del casco de Zárate
function esDestinoEnZarate(destinoTexto: string, coordDestino: Coordenada): boolean {
  const d = (destinoTexto || "").toLowerCase().trim();

  // Lugares claramente de las afueras / otras ciudades / hospitales fuera de Zárate
  const afuerasKeywords = [
    "caba",
    "capital",
    "la plata",
    "laplata",
    "campana",
    "san jose",
    "san josé",
    "pilar",
    "escobar",
    "fleni",
    "austral",
    "clinicas",
    "clínicas",
    "garrahan",
    "italiano",
    "finochietto",
    "ludovica",
    "aleman",
    "alemán",
    "guemes",
    "güemes",
    "otamendi",
    "recoleta",
    "palermo",
    "belgrano",
    "almagro",
    "san isidro",
    "vicente lopez",
    "vicente lópez",
    "tigre",
    "san fernando",
    "moron",
    "morón",
    "buenos aires",
  ];
  for (const kw of afuerasKeywords) {
    if (d.includes(kw)) return false;
  }

  // Lugares explícitamente identificados de Zárate
  const zarateKeywords = [
    "zárate",
    "zarate",
    "virgen del carmen",
    "clínica del carmen",
    "clinica del carmen",
    "cooperativa",
    "plaza mitre",
    "terminal zárate",
    "terminal zarate",
    "lima",
  ];
  for (const kw of zarateKeywords) {
    if (d.includes(kw)) return true;
  }

  // Comprobar distancia geodésica a Zárate centro (-34.0981, -59.0286)
  const dLat = (coordDestino.lat - -34.0981) * (Math.PI / 180);
  const dLng = (coordDestino.lng - -59.0286) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(-34.0981 * (Math.PI / 180)) *
      Math.cos(coordDestino.lat * (Math.PI / 180)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const distKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return distKm <= 10;
}

export default function MapaGoogle({
  partida,
  destino,
  horaSalida,
  altura = 380,
  partidaCoord,
  destinoCoord,
}: MapaGoogleProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const polylineRef = useRef<any>(null);
  const casingRef = useRef<any>(null);

  const [distanciaKm, setDistanciaKm] = useState<string | null>(null);
  const [duracionTexto, setDuracionTexto] = useState<string | null>(null);
  const [esRutaPorCalles, setEsRutaPorCalles] = useState(false);
  const [cargandoRuta, setCargandoRuta] = useState(false);
  const [leafletCargado, setLeafletCargado] = useState(false);

  // Normalizar nombres para Google Maps asegurando que Google Maps encuentre la ciudad de Zárate sin fallar
  const normalizarUbicacion = (texto: string) => {
    if (!texto) return "Zárate, Buenos Aires, Argentina";
    const limpio = texto.trim();
    const lower = limpio.toLowerCase();

    // Si es retiro a domicilio o Zárate general/gral, el punto de salida en Google Maps es simplemente la ciudad de Zárate
    if (
      lower.includes("domicilio") ||
      lower.includes("general") ||
      lower.includes("gral") ||
      lower.includes("convenir") ||
      lower.includes("puerta")
    ) {
      return "Zárate, Buenos Aires, Argentina";
    }

    if (lower.includes("zárate") || lower.includes("zarate")) {
      return `${limpio}, Buenos Aires, Argentina`;
    }
    if (lower.includes("caba") || lower.includes("buenos aires")) {
      return `${limpio}, Argentina`;
    }
    return `${limpio}, Buenos Aires, Argentina`;
  };

  const origenNorm = normalizarUbicacion(partida);
  const destinoNorm = normalizarUbicacion(destino);
  const partidaTextoLimpio = formatearPuntoPartida(partida);

  const coordA =
    partidaCoord ||
    estimarCoordenada(partida, { lat: -34.0981, lng: -59.0286 });
  const coordB =
    destinoCoord ||
    estimarCoordenada(destino, { lat: -34.6037, lng: -58.3816 });

  // Detección: si hay retiro puerta a puerta y el lugar queda en Zárate,
  // solo se marca el punto de destino sin trazar un camino ficticio.
  const esPuertaAPuerta = esSalidaADomicilio(partida);
  const esDestinoLocalZarate = esDestinoEnZarate(destino, coordB);
  const soloDestinoPunto = esPuertaAPuerta && esDestinoLocalZarate;

  // URL para abrir directamente en la aplicación nativa de Google Maps usando las coordenadas exactas
  const appGoogleMapsUrl = soloDestinoPunto
    ? `https://www.google.com/maps/dir/?api=1&destination=${coordB.lat},${coordB.lng}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        origenNorm
      )}&destination=${coordB.lat},${coordB.lng}&travelmode=driving`;

  const searchDestinoUrl = `https://www.google.com/maps/search/?api=1&query=${coordB.lat},${coordB.lng}`;

  // Cargar Leaflet dinámicamente para el visor interactivo sin bloqueo de iframe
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
      setLeafletCargado(true);
      return;
    }

    const script = document.createElement("script");
    script.id = "leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => setLeafletCargado(true);
    document.body.appendChild(script);
  }, []);

  // Inicializar el mapa
  useEffect(() => {
    if (!leafletCargado || !mapContainerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    // Icono B (Rojo Google Maps)
    const iconB = L.divIcon({
      className: "custom-pin-b",
      html: `
        <div style="
          width: 34px;
          height: 34px;
          border-radius: 50% 50% 50% 0;
          background: #ea4335;
          transform: rotate(-45deg);
          border: 2px solid #ffffff;
          box-shadow: 0 4px 12px rgba(0,0,0,0.35);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <span style="transform: rotate(45deg); color: #fff; font-weight: 900; font-size: 13px;">B</span>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 34],
      popupAnchor: [0, -34],
    });

    // CASO 1: RETIRO PUERTA A PUERTA CON DESTINO EN ZÁRATE
    // La salida de origen fija no existe (es Zárate en general a convenir).
    // Solo se ubica el punto del destino y se centra el mapa allí con zoom cercano.
    if (soloDestinoPunto) {
      const map = L.map(mapContainerRef.current).setView([coordB.lat, coordB.lng], 15);
      mapInstanceRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap · Google Maps Navigation",
        maxZoom: 19,
      }).addTo(map);

      const markerB = L.marker([coordB.lat, coordB.lng], { icon: iconB }).addTo(map);
      markerB
        .bindPopup(
          `
          <div style="font-family: inherit; font-size: 13px; line-height: 1.45; min-width: 180px;">
            <strong style="color: #0f172a; font-size: 13.5px; display: block; margin-bottom: 4px;">
              📍 ${destino || "Destino en Zárate"}
            </strong>
            <span style="font-size: 11px; color: #166534; background: #dcfce7; border: 1px solid #bbf7d0; padding: 2px 7px; border-radius: 4px; font-weight: 700; display: inline-block; margin-bottom: 5px;">
              🚐 Retiro puerta a puerta
            </span>
            <div style="color: #475569; font-size: 11.5px;">
              El móvil retira a los pasajeros por sus domicilios en Zárate y los traslada directamente a este destino.
            </div>
          </div>
        `
        )
        .openPopup();

      setCargandoRuta(false);
      setEsRutaPorCalles(false);
      setDistanciaKm(null);
      setDuracionTexto(null);

      return () => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }
      };
    }

    // CASO 2: TRAYECTO VIAL COMPLETO (Hacia hospitales en las afueras o con punto de salida fijo)
    const map = L.map(mapContainerRef.current).setView(
      [(coordA.lat + coordB.lat) / 2, (coordA.lng + coordB.lng) / 2],
      10
    );
    mapInstanceRef.current = map;

    // Capa de mapa limpia tipo Google Maps
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap · Google Maps Navigation",
      maxZoom: 19,
    }).addTo(map);

    // Icono A (Verde)
    const iconA = L.divIcon({
      className: "custom-pin-a",
      html: `
        <div style="
          width: 32px;
          height: 32px;
          border-radius: 50% 50% 50% 0;
          background: #16a34a;
          transform: rotate(-45deg);
          border: 2px solid #ffffff;
          box-shadow: 0 4px 10px rgba(0,0,0,0.3);
          display: flex;
          align-items: center;
          justify-content: center;
        ">
          <span style="transform: rotate(45deg); color: #fff; font-weight: 900; font-size: 13px;">A</span>
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      popupAnchor: [0, -32],
    });

    const markerA = L.marker([coordA.lat, coordA.lng], { icon: iconA }).addTo(map);
    markerA.bindPopup(
      `<strong>${
        esPuertaAPuerta ? "Zona de Partida (A - Zárate):" : "Punto de Partida (A):"
      }</strong><br/>${partidaTextoLimpio}`
    );

    const markerB = L.marker([coordB.lat, coordB.lng], { icon: iconB }).addTo(map);
    markerB.bindPopup(`<strong>Destino de Llegada (B):</strong><br/>${destino || "Destino"}`);

    // 1. Trazado inicial de respaldo mientras consulta el trazado vial
    const latlngsInicial = [
      [coordA.lat, coordA.lng],
      [coordB.lat, coordB.lng],
    ];
    const initialLine = L.polyline(latlngsInicial, {
      color: "#2563eb",
      weight: 4,
      opacity: 0.5,
      dashArray: "6, 6",
    }).addTo(map);
    polylineRef.current = initialLine;

    // Ajustar zoom inicial para encuadrar ambos puntos
    const bounds = L.latLngBounds([
      [coordA.lat, coordA.lng],
      [coordB.lat, coordB.lng],
    ]);
    map.fitBounds(bounds, { padding: [50, 50] });

    // 2. Trazado REAL POR CALLES Y RUTAS (Panamericana, RN9, Avenidas) vía OSRM
    setCargandoRuta(true);
    let cancelado = false;

    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${coordA.lng},${coordA.lat};${coordB.lng},${coordB.lat}?overview=full&geometries=geojson`;

    fetch(osrmUrl)
      .then((res) => {
        if (!res.ok) throw new Error("OSRM error " + res.status);
        return res.json();
      })
      .then((data) => {
        if (cancelado || !mapInstanceRef.current) return;
        if (data.routes && data.routes.length > 0 && data.routes[0].geometry?.coordinates) {
          const rawCoords = data.routes[0].geometry.coordinates;
          const streetCoords: [number, number][] = rawCoords.map(([lng, lat]: [number, number]) => [lat, lng]);

          // Limpiar polilíneas previas
          if (polylineRef.current) {
            map.removeLayer(polylineRef.current);
            polylineRef.current = null;
          }
          if (casingRef.current) {
            map.removeLayer(casingRef.current);
            casingRef.current = null;
          }

          // Casing exterior (borde azul oscuro para realce de calles)
          const casing = L.polyline(streetCoords, {
            color: "#1e3a8a",
            weight: 7,
            opacity: 0.75,
            lineJoin: "round",
            lineCap: "round",
          }).addTo(map);
          casingRef.current = casing;

          // Línea principal de calles (azul vivo navegación Google Maps)
          const streetLine = L.polyline(streetCoords, {
            color: "#1a73e8",
            weight: 5,
            opacity: 1,
            lineJoin: "round",
            lineCap: "round",
          }).addTo(map);
          polylineRef.current = streetLine;

          map.fitBounds(streetLine.getBounds(), { padding: [45, 45] });

          const distM = data.routes[0].distance;
          const durS = data.routes[0].duration;

          if (distM) {
            const km = Math.round(distM / 1000);
            setDistanciaKm(String(km));
          }

          if (durS) {
            const minTotal = Math.round(durS / 60);
            if (minTotal >= 60) {
              const h = Math.floor(minTotal / 60);
              const m = minTotal % 60;
              setDuracionTexto(`${h} h ${m > 0 ? `${m} min` : ""}`);
            } else {
              setDuracionTexto(`${minTotal} min`);
            }
          }

          setEsRutaPorCalles(true);
        }
      })
      .catch((err) => {
        console.warn("Ruta por calles no disponible en OSRM, manteniendo cálculo geodésico:", err);
        // Fallback a cálculo Haversine
        const dLat = (coordB.lat - coordA.lat) * (Math.PI / 180);
        const dLng = (coordB.lng - coordA.lng) * (Math.PI / 180);
        const aDist =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos(coordA.lat * (Math.PI / 180)) *
            Math.cos(coordB.lat * (Math.PI / 180)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
        const cDist = 2 * Math.atan2(Math.sqrt(aDist), Math.sqrt(1 - aDist));
        const km = Math.round(6371 * cDist * 1.25);
        setDistanciaKm(String(km));
      })
      .finally(() => {
        if (!cancelado) setCargandoRuta(false);
      });

    return () => {
      cancelado = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [leafletCargado, partida, destino, partidaCoord, destinoCoord, soloDestinoPunto, esPuertaAPuerta]);

  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14 }}>
      {/* BARRA SUPERIOR DE GOOGLE MAPS */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          padding: "12px 16px",
          background: "#ffffff",
          borderRadius: 14,
          border: "1px solid #cbd5e1",
          boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: "#ffffff",
              border: "1.5px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
              flexShrink: 0,
            }}
          >
            {/* Icono Google Maps */}
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
                fill="#EA4335"
              />
              <circle cx="12" cy="9" r="3" fill="#ffffff" />
            </svg>
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <strong style={{ fontSize: 14, color: "#0f172a" }}>Google Maps Integrado</strong>
              <span
                style={{
                  fontSize: 10.5,
                  padding: "1px 6px",
                  borderRadius: 4,
                  background: soloDestinoPunto
                    ? "#dcfce7"
                    : esRutaPorCalles
                    ? "#dbeafe"
                    : "#dcfce7",
                  color: soloDestinoPunto
                    ? "#166534"
                    : esRutaPorCalles
                    ? "#1e40af"
                    : "#166534",
                  fontWeight: 800,
                }}
              >
                {soloDestinoPunto
                  ? "📍 DESTINO LOCAL EN ZÁRATE"
                  : esRutaPorCalles
                  ? "🛣️ TRAYECTO VIAL APROXIMADO"
                  : "100% OPERATIVO"}
              </span>
            </div>
            <span style={{ fontSize: 12, color: "#475569" }}>
              {soloDestinoPunto ? (
                <>
                  <strong style={{ color: "#166534" }}>Retiro puerta a puerta en Zárate</strong> · Sin origen fijo, el mapa enfoca directamente el punto de llegada en Zárate.
                </>
              ) : esRutaPorCalles && distanciaKm ? (
                <strong style={{ color: "#1e40af" }}>
                  Trayecto vial {esPuertaAPuerta ? "desde Zárate" : ""}: ~{distanciaKm} km{duracionTexto ? ` (${duracionTexto} aprox.)` : ""} ·{" "}
                </strong>
              ) : distanciaKm ? (
                `Distancia vial estimada: ~${distanciaKm} km · `
              ) : (
                ""
              )}
              {!soloDestinoPunto &&
                (cargandoRuta ? (
                  <span style={{ color: "#0284c7" }}>Calculando trazado vial por calles...</span>
                ) : (
                  "Visualizá el trayecto y abrí en tu celular con 1 clic"
                ))}
            </span>
          </div>
        </div>

        {/* BOTÓN PROMINENTE PARA ABRIR DIRECTAMENTE EN GOOGLE MAPS APP */}
        <a
          href={appGoogleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-alive-primary"
          style={{
            padding: "9px 18px",
            fontSize: 13,
            textDecoration: "none",
            gap: 7,
          }}
          title={
            soloDestinoPunto
              ? "Abrir navegación hacia el destino en Google Maps"
              : "Abrir este trayecto en la app de Google Maps en tu dispositivo"
          }
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
          <span>{soloDestinoPunto ? "Ir al destino en Maps ↗" : "Abrir en Google Maps ↗"}</span>
        </a>
      </div>

      {/* ITINERARIO VISUAL RÁPIDO */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 10,
          fontSize: 12.5,
        }}
      >
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "#16a34a",
              color: "#ffffff",
              fontSize: 12,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {soloDestinoPunto ? "🚐" : "A"}
          </span>
          <div style={{ overflow: "hidden" }}>
            <span
              style={{
                fontSize: 10.5,
                color: "#166534",
                fontWeight: 800,
                textTransform: "uppercase",
                display: "block",
              }}
            >
              {soloDestinoPunto
                ? "SALIDA A DOMICILIO"
                : esPuertaAPuerta
                ? "SALIDA DESDE ZÁRATE"
                : "PUNTO DE SALIDA"}
            </span>
            <strong
              style={{
                color: "#0f172a",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                display: "block",
              }}
            >
              {partidaTextoLimpio}
            </strong>
          </div>
        </div>

        <div
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "#ea4335",
              color: "#ffffff",
              fontSize: 12,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {soloDestinoPunto ? "📍" : "B"}
          </span>
          <div style={{ overflow: "hidden" }}>
            <span
              style={{
                fontSize: 10.5,
                color: "#991b1b",
                fontWeight: 800,
                textTransform: "uppercase",
                display: "block",
              }}
            >
              DESTINO DEL VIAJE {horaSalida ? `(${horaSalida} HS)` : ""}
            </span>
            <strong
              style={{
                color: "#0f172a",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                display: "block",
              }}
            >
              {destino}
            </strong>
          </div>
        </div>
      </div>

      {/* VISOR INTERACTIVO EN TIEMPO REAL (SIN BLOQUEO DE IFRAME) */}
      <div
        ref={mapContainerRef}
        style={{
          width: "100%",
          height: altura,
          borderRadius: 16,
          border: "1.5px solid #cbd5e1",
          background: "#e2e8f0",
          boxShadow: "0 6px 18px rgba(0,0,0,0.08)",
          zIndex: 1,
        }}
      />

      {/* PIE CON ACCIONES Y NAVEGACIÓN DIRECTA */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          padding: "8px 4px",
        }}
      >
        <div style={{ fontSize: 12, color: "#64748b" }}>
          💡{" "}
          {soloDestinoPunto ? (
            <>
              Al pulsar <strong>&ldquo;Ir al destino en Maps&rdquo;</strong>, podés iniciar la navegación directa hacia el destino desde tu ubicación.
            </>
          ) : (
            <>
              Al pulsar <strong>&ldquo;Abrir en Google Maps&rdquo;</strong>, la app en tu teléfono trazará el recorrido paso a paso con tráfico en vivo.
            </>
          )}
        </div>
        <a
          href={searchDestinoUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: 12.5,
            color: "#166534",
            fontWeight: 700,
            textDecoration: "none",
          }}
        >
          Buscar este destino en Google Maps ↗
        </a>
      </div>
    </div>
  );
}
