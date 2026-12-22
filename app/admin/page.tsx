"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import MapaTrayecto, { CENTRO_ZARATE, type Coordenada } from "../../components/mapa-trayecto";
import CronogramaFlotaHoy from "../../components/cronograma-flota-hoy";
import ModuloHojaDeRuta from "../../components/modulo-hoja-de-ruta";
import AdminTurnosMedicos from "../../components/admin-turnos-medicos";
import AdminAreasMedicas from "../../components/admin-areas-medicas";
import AdminBancoOrtopedico from "../../components/admin-banco-ortopedico";
import SelectorAreaGrande, { type AreaGestion } from "../../components/selector-area-grande";
import {
  COOPERATIVA_ZARATE,
  calcularDistanciaKm,
  ordenarOrdenesPorDistancia,
  esSalidaADomicilio,
  parsearLinkGoogleMaps,
  formatearPuntoPartida,
} from "../../lib/geo-utils";
import type {
  TransporteItem,
  ViajeDiarioItem,
  OrdenItem,
  ViajeRealizadoItem,
  UsuarioItem,
  DireccionRapidaItem,
  ViajeRecurrenteItem,
} from "../../lib/store";
import type { ArchivoImagen } from "../traslados/page";

interface PuntoRapido {
  nombre: string;
  etiquetaCorta: string;
  coord: Coordenada;
}

const SALIDAS_COMUNES: PuntoRapido[] = [
  {
    etiquetaCorta: "Zárate (Retiro a Domicilio)",
    nombre: "Zárate (Retiro a domicilio)",
    coord: { lat: -34.0981, lng: -59.0286 },
  },
  {
    etiquetaCorta: "Plaza Mitre (Zárate)",
    nombre: "Plaza Mitre, Zárate",
    coord: { lat: -34.0981, lng: -59.0286 },
  },
  {
    etiquetaCorta: "Cooperativa Eléctrica CEZ",
    nombre: "Cooperativa Eléctrica de Zárate (Bolívar 602)",
    coord: { lat: -34.0972, lng: -59.0245 },
  },
  {
    etiquetaCorta: "Terminal Zárate",
    nombre: "Terminal de Ómnibus de Zárate",
    coord: { lat: -34.1045, lng: -59.0358 },
  },
  {
    etiquetaCorta: "Estación Tren Zárate",
    nombre: "Estación Zárate (Línea Mitre)",
    coord: { lat: -34.0998, lng: -59.0322 },
  },
  {
    etiquetaCorta: "Lima (Centro)",
    nombre: "Plaza Mitre, Lima (Partido de Zárate)",
    coord: { lat: -34.0451, lng: -59.1965 },
  },
];

const LLEGADAS_COMUNES: PuntoRapido[] = [
  {
    etiquetaCorta: "Hosp. Virgen del Carmen (Zárate)",
    nombre: "Hospital Virgen del Carmen, Zárate",
    coord: { lat: -34.1036, lng: -59.0195 },
  },
  {
    etiquetaCorta: "Clínica del Carmen (Zárate)",
    nombre: "Clínica Privada del Carmen, Zárate",
    coord: { lat: -34.0965, lng: -59.0268 },
  },
  {
    etiquetaCorta: "Hosp. San José (Campana)",
    nombre: "Hospital Municipal San José, Campana",
    coord: { lat: -34.1672, lng: -58.9593 },
  },
  {
    etiquetaCorta: "FLENI (Escobar)",
    nombre: "FLENI Sede Escobar, Ruta 9 Km 53",
    coord: { lat: -34.3772, lng: -58.7581 },
  },
  {
    etiquetaCorta: "Hosp. Austral (Pilar)",
    nombre: "Hospital Universitario Austral, Pilar",
    coord: { lat: -34.4557, lng: -58.8648 },
  },
  {
    etiquetaCorta: "Hosp. de Clínicas (CABA)",
    nombre: "Hospital de Clínicas José de San Martín, CABA",
    coord: { lat: -34.5986, lng: -58.4002 },
  },
  {
    etiquetaCorta: "Hosp. Garrahan (CABA)",
    nombre: "Hospital de Pediatría Garrahan, CABA",
    coord: { lat: -34.6308, lng: -58.3921 },
  },
];

function parsearImagenesOrden(raw: string): ArchivoImagen[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    if (raw.trim() && raw !== "[]") {
      return [{ nombre: raw, dataUrl: "" }];
    }
  }
  return [];
}

function badgeEstiloEstado(estado: string): { bg: string; color: string; label: string; border: string } {
  if (estado === "ACEPTADA") {
    return { bg: "#ecfdf5", color: "#065f46", border: "#a7f3d0", label: "Aceptada" };
  }
  if (estado === "RECHAZADA") {
    return { bg: "#fef2f2", color: "#991b1b", border: "#fecaca", label: "Rechazada" };
  }
  if (estado === "PASADO") {
    return { bg: "#f1f5f9", color: "#475569", border: "#cbd5e1", label: "Ya pasó" };
  }
  return { bg: "#eff6ff", color: "#1e40af", border: "#bfdbfe", label: "Pendiente" };
}

  function estiloCupo(libres: number, capacidad: number): { bg: string; color: string; border: string; label: string } {
    const ocupados = Math.max(0, capacidad - libres);
    if (libres === 0) {
      return {
        bg: "#fef2f2",
        color: "#991b1b",
        border: "#fecaca",
        label: `Completo (${capacidad}/${capacidad})`,
      };
    }
    if (libres === 1) {
      return {
        bg: "#fef2f2",
        color: "#dc2626",
        border: "#f87171",
        label: `¡1 libre! (${ocupados}/${capacidad})`,
      };
    }
    if (libres === 2) {
      return {
        bg: "#fefce8",
        color: "#854d0e",
        border: "#facc15",
        label: `2 libres (${ocupados}/${capacidad})`,
      };
    }
    return {
      bg: "#ecfdf5",
      color: "#065f46",
      border: "#a7f3d0",
      label: `${libres} de ${capacidad} libres`,
    };
  }

  function IconBus({ size = 24, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Carrocería Van / Trafic */}
        <path
          d="M4 19V9C4 7.34 5.34 6 7 6H21C22.66 6 24.12 7.15 24.78 8.68L26.6 13C27.47 13.35 28 14.18 28 15.12V20C28 20.55 27.55 21 27 21H25.8C25.38 19.26 23.84 18 22 18C20.16 18 18.62 19.26 18.2 21H13.8C13.38 19.26 11.84 18 10 18C8.16 18 6.62 19.26 6.2 21H5C4.45 21 4 20.55 4 20V19Z"
          fill={color === "currentColor" ? "#15803d" : color}
          fillOpacity="0.15"
          stroke={color}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Parabrisas y Ventanillas Panorámicas */}
        <path
          d="M6.5 9H11.5V14H6.5V9ZM13.5 9H18.5V14H13.5V9ZM20.5 9H22.8C23.5 9 24.1 9.4 24.4 10L25.8 14H20.5V9Z"
          fill={color}
          fillOpacity="0.35"
          stroke={color}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Luz delantera */}
        <path d="M26.5 16.5H28V18.5H26.5V16.5Z" fill="#eab308" />
        {/* Rueda Trasera */}
        <circle cx="10" cy="21.5" r="3" fill="#334155" stroke={color} strokeWidth="1.5" />
        <circle cx="10" cy="21.5" r="1.2" fill="#f8fafc" />
        {/* Rueda Delantera */}
        <circle cx="22" cy="21.5" r="3" fill="#334155" stroke={color} strokeWidth="1.5" />
        <circle cx="22" cy="21.5" r="1.2" fill="#f8fafc" />
        {/* Línea divisoria de puerta corrediza */}
        <line x1="12.5" y1="9" x2="12.5" y2="20.5" stroke={color} strokeWidth="1.2" strokeDasharray="1 1.5" />
      </svg>
    );
  }

  function IconCar({ size = 24, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Carrocería Sedan / Remís estilizado con cola redondeada */}
        <path
          d="M5.5 19.5V17C5.5 15.6 6.8 14.5 8.2 14.2L9.88 9.61C10.35 8.67 11.31 8.08 12.36 8.08H20.5C21.46 8.08 22.35 8.59 22.83 9.42L25.8 14.5L28.18 15.47C28.67 15.67 29 16.15 29 16.68V19.5C29 20.05 28.55 20.5 28 20.5H26.8C26.38 18.76 24.84 17.5 23 17.5C21.16 17.5 19.62 18.76 19.2 20.5H12.8C12.38 18.76 10.84 17.5 9 17.5C7.16 17.5 5.62 18.76 5.2 20.5H4C3.45 20.5 4 20.05 5.5 19.5Z"
          fill={color === "currentColor" ? "#16a34a" : color}
          fillOpacity="0.15"
          stroke={color}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Ventanillas delantera y trasera */}
        <path
          d="M10.7 14.5L12.5 9.8H15.5V14.5H10.7ZM17 14.5V9.8H20.2C20.6 9.8 21 10 21.2 10.4L23.6 14.5H17Z"
          fill={color}
          fillOpacity="0.35"
          stroke={color}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Foco delantero y trasero */}
        <path d="M27.2 16.8L28.8 17.4V18.6L27.2 18.6V16.8Z" fill="#eab308" />
        <path d="M3.2 16.8L4.5 16.8V18.5L3.2 18.5V16.8Z" fill="#ef4444" />
        {/* Rueda Trasera */}
        <circle cx="9" cy="20.5" r="3" fill="#334155" stroke={color} strokeWidth="1.5" />
        <circle cx="9" cy="20.5" r="1.2" fill="#f8fafc" />
        {/* Rueda Delantera */}
        <circle cx="23" cy="20.5" r="3" fill="#334155" stroke={color} strokeWidth="1.5" />
        <circle cx="23" cy="20.5" r="1.2" fill="#f8fafc" />
        {/* Manijas de puerta sutiles */}
        <line x1="13.5" y1="16.5" x2="15" y2="16.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        <line x1="18" y1="16.5" x2="19.5" y2="16.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  function IconStar({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    );
  }

  function IconTrash({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="3 6 5 6 21 6" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      </svg>
    );
  }

  function IconEdit({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
      </svg>
    );
  }

  function IconDownload({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
    );
  }

  function IconUser({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    );
  }

  function IconUsers({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }

  function IconUserPlus({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <line x1="20" y1="8" x2="20" y2="14" />
        <line x1="23" y1="11" x2="17" y2="11" />
      </svg>
    );
  }

  function IconCalendar({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    );
  }

  function IconEye({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }

  function IconLock({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    );
  }

  function IconCheck({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    );
  }

  function IconGripVertical({ size = 15, color = "currentColor" }: { size?: number; color?: string }) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
        <circle cx="9" cy="12" r="1.3" fill={color} />
        <circle cx="9" cy="5" r="1.3" fill={color} />
        <circle cx="9" cy="19" r="1.3" fill={color} />
        <circle cx="15" cy="12" r="1.3" fill={color} />
        <circle cx="15" cy="5" r="1.3" fill={color} />
        <circle cx="15" cy="19" r="1.3" fill={color} />
      </svg>
    );
  }

  function MiniMapaPreview({
    lat,
    lng,
    onChange,
  }: {
    lat: number;
    lng: number;
    onChange?: (lat: number, lng: number) => void;
  }) {
    const containerRef = React.useRef<HTMLDivElement | null>(null);
    const mapRef = React.useRef<any>(null);
    const markerRef = React.useRef<any>(null);

    React.useEffect(() => {
      if (!containerRef.current || typeof window === "undefined") return;
      const L = (window as any).L;
      if (!L) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current).setView([lat, lng], 16);
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);

      const iconPin = L.divIcon({
        className: "custom-preview-pin",
        html: `
          <div style="
            width: 32px;
            height: 32px;
            border-radius: 50% 50% 50% 0;
            background: #ea4335;
            transform: rotate(-45deg);
            border: 2px solid #ffffff;
            box-shadow: 0 4px 12px rgba(0,0,0,0.35);
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <span style="transform: rotate(45deg); color: #fff; font-weight: 900; font-size: 13px;">📍</span>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
      });

      const marker = L.marker([lat, lng], { icon: iconPin, draggable: true }).addTo(map);
      markerRef.current = marker;

      marker
        .bindPopup(
          "<strong>Ubicación exacta del destino</strong><br/>Podés arrastrar esta chincheta si querés ajustar la posición."
        )
        .openPopup();

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChange?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      map.on("click", (e: any) => {
        marker.setLatLng(e.latlng);
        onChange?.(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });

      setTimeout(() => map.invalidateSize(), 150);
      setTimeout(() => map.invalidateSize(), 400);

      return () => {
        if (mapRef.current) {
          mapRef.current.remove();
          mapRef.current = null;
        }
      };
    }, [lat, lng, onChange]);

    return (
      <div
        style={{
          marginTop: 10,
          borderRadius: 12,
          overflow: "hidden",
          border: "1.5px solid #cbd5e1",
          boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        }}
      >
        <div ref={containerRef} style={{ width: "100%", height: 175 }} />
        <div
          style={{
            padding: "6px 12px",
            background: "#f8fafc",
            borderTop: "1px solid #e2e8f0",
            fontSize: 11,
            color: "#475569",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          <span>👆 Podés arrastrar la chincheta o hacer clic para ajustar la posición</span>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#166534", fontWeight: 700, textDecoration: "none" }}
          >
            Verificar en Google Maps ↗
          </a>
        </div>
      </div>
    );
  }

  export default function AdminPage() {
    const [panelAreaAdmin, setPanelAreaAdmin] = useState<AreaGestion | null>(null);
    const [transportes, setTransportes] = useState<TransporteItem[]>([]);
    const [viajesDiarios, setViajesDiarios] = useState<ViajeDiarioItem[]>([]);
    const [ordenes, setOrdenes] = useState<OrdenItem[]>([]);
    const [usuarios, setUsuarios] = useState<UsuarioItem[]>([]);
    const [viajesRealizados, setViajesRealizados] = useState<ViajeRealizadoItem[]>([]);
    const [draggedOrdenId, setDraggedOrdenId] = useState<number | null>(null);
    const [dragOverOrdenId, setDragOverOrdenId] = useState<number | null>(null);
    const [mensajeViajes, setMensajeViajes] = useState<string | null>(null);
    const [cargando, setCargando] = useState(true);
    const [alerta, setAlerta] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
    const [diagnosticoSistema, setDiagnosticoSistema] = useState<{
      dbError: string | null;
      recurrentesDetalle: Record<number, string>;
    } | null>(null);

    // Menú y navegación por secciones operativas del rol Administrador
    const [seccionActiva, setSeccionActiva] = useState<"1" | "2" | "3" | "4" | "5" | "6" | "8" | "9" | "todas">("2");
    const [viajeHojaDeRutaId, setViajeHojaDeRutaId] = useState<number | null>(null);

    useEffect(() => {
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const sec = params.get("seccion");
        if (sec === "7") {
          window.location.replace("/monitoreo?tab=usuarios");
          return;
        }
        if (sec === "10") {
          window.location.replace("/monitoreo?tab=seguridad");
          return;
        }
        if (sec && ["1", "2", "3", "4", "5", "6", "8", "9", "todas"].includes(sec)) {
          setSeccionActiva(sec as any);
        }
      }
    }, []);

    // Estados para gestión de Direcciones Rápidas guardadas desde Google Maps
    const [direccionesRapidas, setDireccionesRapidas] = useState<DireccionRapidaItem[]>([]);
    const [modalNuevaDireccionRapida, setModalNuevaDireccionRapida] = useState(false);
    const [inputMapsUrlRapida, setInputMapsUrlRapida] = useState("");
    const [analizandoUrlRapida, setAnalizandoUrlRapida] = useState(false);
    const [nombreDireccionRapida, setNombreDireccionRapida] = useState("");
    const [detalleDireccionRapida, setDetalleDireccionRapida] = useState("");
    const [categoriaDireccionRapida, setCategoriaDireccionRapida] = useState("Hospital");
    const [latDireccionRapida, setLatDireccionRapida] = useState<number | null>(null);
    const [lngDireccionRapida, setLngDireccionRapida] = useState<number | null>(null);
    const [guardandoDireccionRapida, setGuardandoDireccionRapida] = useState(false);
    const [errorDireccionRapida, setErrorDireccionRapida] = useState<string | null>(null);
    const [filtroBusquedaRapida, setFiltroBusquedaRapida] = useState("");

    // Modal para ver información detallada del cliente
    const [ordenDetallada, setOrdenDetallada] = useState<OrdenItem | null>(null);

    // Modal para ver nómina de pasajeros del viaje de hoy (ojito)
    const [viajePasajerosModal, setViajePasajerosModal] = useState<ViajeDiarioItem | null>(null);

    // Modal para que el administrador inscriba manualmente a cualquier usuario/afiliado en un viaje
    const [viajeInscribirManual, setViajeInscribirManual] = useState<ViajeDiarioItem | null>(null);
    const [inscripcionNombre, setInscripcionNombre] = useState("");
    const [inscripcionDni, setInscripcionDni] = useState("");
    const [inscripcionTelefono, setInscripcionTelefono] = useState("");
    const [inscripcionDireccion, setInscripcionDireccion] = useState("");
    const [inscripcionNroSocio, setInscripcionNroSocio] = useState("");
    const [inscripcionGmail, setInscripcionGmail] = useState("");
    const [inscripcionMotivo, setInscripcionMotivo] = useState("Traslado médico programado");
    const [inscripcionAcomp, setInscripcionAcomp] = useState(false);
    const [busquedaAfiliadoAuto, setBusquedaAfiliadoAuto] = useState("");
    const [guardandoInscripcion, setGuardandoInscripcion] = useState(false);
    const [errorInscripcion, setErrorInscripcion] = useState<string | null>(null);

    function abrirModalInscripcion(viaje: ViajeDiarioItem) {
      setViajeInscribirManual(viaje);
      setInscripcionNombre("");
      setInscripcionDni("");
      setInscripcionTelefono("");
      setInscripcionDireccion(esSalidaADomicilio(viaje.partida) ? "Zárate (Retiro a domicilio)" : "");
      setInscripcionNroSocio("");
      setInscripcionGmail("");
      setInscripcionMotivo("Traslado médico programado");
      setInscripcionAcomp(false);
      setBusquedaAfiliadoAuto("");
      setErrorInscripcion(null);
    }

    function seleccionarUsuarioParaInscribir(u: UsuarioItem) {
      setInscripcionNombre(u.nombre || "");
      setInscripcionDni(u.dni || "");
      setInscripcionTelefono(u.telefono || "");
      setInscripcionDireccion(u.direccion || "");
      setInscripcionNroSocio(u.nroUsuario || "");
      setInscripcionGmail(u.gmail || "");
      setBusquedaAfiliadoAuto("");
    }

    async function handleConfirmarInscripcionManual(e: React.FormEvent) {
      e.preventDefault();
      if (!viajeInscribirManual) return;
      if (!inscripcionNombre.trim()) {
        setErrorInscripcion("El nombre y apellido del pasajero es obligatorio.");
        return;
      }

      setGuardandoInscripcion(true);
      setErrorInscripcion(null);

      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "inscribir_pasajero_manual",
            viajeDiarioId: viajeInscribirManual.id,
            nombre: inscripcionNombre,
            dni: inscripcionDni,
            telefono: inscripcionTelefono,
            direccionRetiro: inscripcionDireccion,
            nroUsuario: inscripcionNroSocio,
            gmail: inscripcionGmail,
            motivo: inscripcionMotivo,
            acompanante: inscripcionAcomp,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setErrorInscripcion(data.error || "Error al inscribir al pasajero en el viaje.");
          return;
        }

        if (data.viajesDiarios) setViajesDiarios(data.viajesDiarios);
        if (data.ordenes) setOrdenes(data.ordenes);

        setAlerta({
          tipo: "ok",
          texto: data.mensaje || `Pasajero ${inscripcionNombre} inscripto exitosamente.`,
        });

        setViajeInscribirManual(null);
      } catch {
        setErrorInscripcion("Error de red al intentar registrar la inscripción.");
      } finally {
        setGuardandoInscripcion(false);
      }
    }

    // Funciones para gestión de Direcciones Rápidas guardadas desde Google Maps
    async function handleAnalizarUrlMaps(url: string) {
      if (!url.trim()) return;
      setAnalizandoUrlRapida(true);
      setErrorDireccionRapida(null);

      // 1. Análisis inmediato en el navegador (instantáneo)
      const parsedLocal = parsearLinkGoogleMaps(url);
      if (parsedLocal.lat != null && parsedLocal.lng != null) {
        setLatDireccionRapida(Number(parsedLocal.lat));
        setLngDireccionRapida(Number(parsedLocal.lng));
      }
      if (parsedLocal.nombreSugerido && !nombreDireccionRapida) {
        setNombreDireccionRapida(parsedLocal.nombreSugerido);
      }

      // 2. Consulta al backend (para expandir URLs cortas tipo maps.app.goo.gl y validar datos)
      try {
        const res = await fetch("/api/admin/direcciones-rapidas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "parse_link", url }),
        });
        const data = await res.json();
        if (res.ok) {
          if (data.nombreSugerido && !nombreDireccionRapida) {
            setNombreDireccionRapida(data.nombreSugerido);
          }
          if (data.direccionSugerida && !detalleDireccionRapida) {
            setDetalleDireccionRapida(data.direccionSugerida);
          }
          if (data.lat != null && data.lng != null) {
            setLatDireccionRapida(Number(data.lat));
            setLngDireccionRapida(Number(data.lng));
          }
        } else if (parsedLocal.lat == null || parsedLocal.lng == null) {
          setErrorDireccionRapida(
            data.error ||
              "No se detectaron coordenadas en el link. Podés pegar las coordenadas directamente (ej: -34.10359, -59.01948) o verificar el link."
          );
        }
      } catch {
        if (parsedLocal.lat == null || parsedLocal.lng == null) {
          setErrorDireccionRapida(
            "Error de conexión al analizar el link. Podés pegar las coordenadas directamente (ej: -34.10359, -59.01948)."
          );
        }
      } finally {
        setAnalizandoUrlRapida(false);
      }
    }

    async function handleGuardarDireccionRapida(e: React.FormEvent) {
      e.preventDefault();
      if (!nombreDireccionRapida.trim()) {
        setErrorDireccionRapida("Debe ingresar un nombre para el lugar o centro médico.");
        return;
      }
      if (!inputMapsUrlRapida.trim()) {
        setErrorDireccionRapida("Debe ingresar el link de Google Maps.");
        return;
      }
      if (latDireccionRapida == null || lngDireccionRapida == null) {
        setErrorDireccionRapida("Debe analizar el link para obtener las coordenadas o ingresarlas.");
        return;
      }

      setGuardandoDireccionRapida(true);
      setErrorDireccionRapida(null);

      try {
        const res = await fetch("/api/admin/direcciones-rapidas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "crear",
            nombre: nombreDireccionRapida,
            direccion: detalleDireccionRapida,
            mapsUrl: inputMapsUrlRapida,
            lat: latDireccionRapida,
            lng: lngDireccionRapida,
            categoria: categoriaDireccionRapida,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setErrorDireccionRapida(data.error || "Error al guardar la dirección rápida.");
          return;
        }

        if (data.direccionesRapidas) {
          setDireccionesRapidas(data.direccionesRapidas);
        }

        setAlerta({ tipo: "ok", texto: data.mensaje || "Dirección rápida guardada con éxito." });
        setModalNuevaDireccionRapida(false);
        setInputMapsUrlRapida("");
        setNombreDireccionRapida("");
        setDetalleDireccionRapida("");
        setLatDireccionRapida(null);
        setLngDireccionRapida(null);
      } catch {
        setErrorDireccionRapida("Error al enviar la solicitud al servidor.");
      } finally {
        setGuardandoDireccionRapida(false);
      }
    }

    async function handleEliminarDireccionRapida(id: number) {
      if (!confirm("¿Está seguro de eliminar esta dirección rápida guardada?")) return;
      try {
        const res = await fetch("/api/admin/direcciones-rapidas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "eliminar", id }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAlerta({ tipo: "error", texto: data.error || "No se pudo eliminar la dirección." });
          return;
        }
        if (data.direccionesRapidas) {
          setDireccionesRapidas(data.direccionesRapidas);
        }
        setAlerta({ tipo: "ok", texto: "Dirección rápida eliminada." });
      } catch {
        setAlerta({ tipo: "error", texto: "Error de red al intentar eliminar la dirección." });
      }
    }

    async function handleRestaurarDireccionesSugeridas() {
      if (!confirm("¿Desea restaurar la lista sugerida de hospitales y centros médicos frecuentes?")) return;
      try {
        const res = await fetch("/api/admin/direcciones-rapidas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "restaurar_sugeridas" }),
        });
        const data = await res.json();
        if (data.direccionesRapidas) {
          setDireccionesRapidas(data.direccionesRapidas);
        }
        setAlerta({ tipo: "ok", texto: "Se restablecieron los destinos médicos frecuentes." });
      } catch {
        setAlerta({ tipo: "error", texto: "Error al restaurar los destinos." });
      }
    }

    // Modal para ver registro de viaje realizado
    const [viajeRealizadoDetalle, setViajeRealizadoDetalle] = useState<ViajeRealizadoItem | null>(null);

    // Modal de confirmación para marcar viaje como realizado y estado de animación
    const [viajeAConcluir, setViajeAConcluir] = useState<ViajeDiarioItem | null>(null);
    const [viajeAnimandoId, setViajeAnimandoId] = useState<number | null>(null);

    // Modal de confirmación para rechazar una solicitud
    const [ordenARechazar, setOrdenARechazar] = useState<OrdenItem | null>(null);
    const [motivoRechazoInput, setMotivoRechazoInput] = useState("");
    const [emailDestinoRechazo, setEmailDestinoRechazo] = useState("");
    const [procesandoRechazo, setProcesandoRechazo] = useState(false);
    const [procesandoAceptacionId, setProcesandoAceptacionId] = useState<number | null>(null);
    const [procesandoReubicarId, setProcesandoReubicarId] = useState<number | null>(null);

    function escapeHtml(str: string): string {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }

    // Descarga comprobante / ficha técnica imprimible del pasajero
    function descargarFichaTecnica(o: OrdenItem, viaje?: ViajeDiarioItem, transporte?: TransporteItem) {
      const fecha = o.fecha || viaje?.fecha || new Date().toISOString().slice(0, 10);
      const hora = o.horaSalida || viaje?.horaSalida || "-";
      const acompananteTexto = o.acompanante ? "Sí (2 asientos reservados)" : "No (1 asiento individual)";
      const direccionRetiro = o.direccionRetiro || o.partida || "Zárate";
      const destino = o.destino || viaje?.destino || "Centro de Atención Médica";
      const vehiculo = transporte?.tipo || "Unidad de Traslado CEZ";

      const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Ficha Técnica - Solicitud #${o.id}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; margin: 36px; color: #0f172a; line-height: 1.5; }
    .header { border-bottom: 2px solid #166534; padding-bottom: 14px; margin-bottom: 22px; display: flex; justify-content: space-between; align-items: flex-end; }
    .title { font-size: 20px; font-weight: 800; color: #166534; margin: 0; }
    .subtitle { font-size: 13px; color: #475569; margin: 3px 0 0; }
    .badge { background: #dcfce7; color: #166534; font-weight: 800; font-size: 12px; padding: 4px 10px; border-radius: 6px; border: 1px solid #bbf7d0; }
    .section-title { font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #334155; margin: 18px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .item { margin-bottom: 6px; }
    .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; display: block; margin-bottom: 2px; }
    .value { font-size: 13.5px; font-weight: 600; color: #0f172a; }
    .footer { margin-top: 36px; padding-top: 14px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #64748b; text-align: center; }
    @media print {
      body { margin: 16px; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">COOPERATIVA ELÉCTRICA DE ZÁRATE</h1>
      <p class="subtitle">Servicios Sociales · Ficha Técnica de Solicitud de Traslado</p>
    </div>
    <div>
      <span class="badge">ORDEN #${o.id} · ${o.estado}</span>
    </div>
  </div>

  <div class="section-title">1. Datos del Pasajero${o.esParaFamiliar ? " (Solicitado para un Familiar)" : ""}</div>
  ${
    o.esParaFamiliar
      ? `<div style="margin-bottom:12px;padding:10px 14px;border-radius:8px;background:#f5f3ff;border:1.5px solid #a78bfa;color:#4c1d95;font-size:13px;">
          <strong>⚠ Solicitud para otra persona (no para el titular):</strong>
          Solicitado por <strong>${escapeHtml(o.solicitanteNombre || "Usuario registrado")}</strong>${
            o.solicitanteDni ? ` (DNI ${escapeHtml(o.solicitanteDni)})` : ""
          }${o.solicitanteNroUsuario ? ` · N° ${escapeHtml(o.solicitanteNroUsuario)}` : ""}
          para su familiar (<strong>${escapeHtml(o.parentescoFamiliar || "Familiar")}</strong>).
        </div>`
      : ""
  }
  <div class="grid">
    <div class="item">
      <span class="label">${o.esParaFamiliar ? "Nombre y Apellido del Familiar (Pasajero)" : "Nombre y Apellido"}</span>
      <span class="value">${escapeHtml(o.nombre || "-")}</span>
    </div>
    <div class="item">
      <span class="label">DNI / Documento</span>
      <span class="value">${escapeHtml(o.dni || "-")}</span>
    </div>
    <div class="item">
      <span class="label">Nro. de Usuario / Socio</span>
      <span class="value">${escapeHtml(o.nroUsuario || "-")}</span>
    </div>
    <div class="item">
      <span class="label">Teléfono de Contacto</span>
      <span class="value">${escapeHtml(o.telefono || "-")}</span>
    </div>
    <div class="item">
      <span class="label">Modalidad de Cupo</span>
      <span class="value">${acompananteTexto}</span>
    </div>
    <div class="item">
      <span class="label">Motivo / Tratamiento</span>
      <span class="value">${escapeHtml(o.motivo || "-")}</span>
    </div>
  </div>

  <div class="section-title">2. Itinerario y Recorrido</div>
  <div class="grid">
    <div class="item">
      <span class="label">Fecha del Viaje</span>
      <span class="value">${fecha}</span>
    </div>
    <div class="item">
      <span class="label">Horario de Salida</span>
      <span class="value">${hora} hs</span>
    </div>
    <div class="item">
      <span class="label">Punto / Domicilio de Retiro</span>
      <span class="value">${escapeHtml(direccionRetiro)}</span>
    </div>
    <div class="item">
      <span class="label">Destino</span>
      <span class="value">${escapeHtml(destino)}</span>
    </div>
    <div class="item">
      <span class="label">Vehículo Asignado</span>
      <span class="value">${escapeHtml(vehiculo)}</span>
    </div>
    <div class="item">
      <span class="label">Orden de Parada en Itinerario</span>
      <span class="value">${o.ordenParada ? "Parada #" + o.ordenParada : "A convenir"}</span>
    </div>
  </div>

  <div class="footer">
    Cooperativa Eléctrica de Zárate · Emitido automáticamente el ${new Date().toLocaleDateString("es-AR")} a las ${new Date().toLocaleTimeString("es-AR")}.
  </div>

  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>`;

      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, "_blank");
      if (!win) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `ficha_tecnica_orden_${o.id}.html`;
        a.click();
      }
    }

    // Función para exportar la lista de pasajeros de un viaje a Excel (.csv con UTF-8 BOM)
    function exportarListaAExcel(viaje: ViajeDiarioItem, ordenes: OrdenItem[]) {
      const transporte = obtenerTransporte(viaje.transporteId);
      const nombreTransporte = transporte?.tipo || "Vehículo";

      const listaFinal = (() => {
        const paradas = viaje.paradasOrdenadas;
        if (paradas && paradas.length > 0) {
          const posMap = new Map<number, number>();
          paradas.forEach((id, idx) => posMap.set(id, idx));

          return [...ordenes].sort((a, b) => {
            const posA = posMap.has(a.id) ? posMap.get(a.id)! : 9999 + (a.ordenParada ?? a.id);
            const posB = posMap.has(b.id) ? posMap.get(b.id)! : 9999 + (b.ordenParada ?? b.id);
            return posA - posB;
          });
        }

        return [...ordenes].sort((a, b) => {
          const ordA = a.ordenParada != null ? a.ordenParada : 9999 + a.id;
          const ordB = b.ordenParada != null ? b.ordenParada : 9999 + b.id;
          return ordA - ordB;
        });
      })();

      if (listaFinal.length === 0) {
        alert("No hay pasajeros registrados en este viaje para exportar.");
        return;
      }

      const escapar = (val: any) => {
        if (val == null) return '""';
        const s = String(val).replace(/"/g, '""').trim();
        return `"${s}"`;
      };

      const encabezados = [
        "N° Orden",
        "Nombre del Pasajero",
        "DNI",
        "Teléfono",
        "Dirección de Retiro / Domicilio",
        "Destino",
        "Motivo / Servicio",
        "Estado",
        "Acompañante",
        "Horario Salida",
        "Vehículo"
      ];

      const filas = listaFinal.map((p, index) => {
        const ordenNum = index + 1;
        const nombre = p.nombre || "Sin nombre";
        const dni = p.dni || "-";
        const telefono = p.telefono || "-";
        const direccion = p.direccionRetiro || p.partida || viaje.partida || "Zárate";
        const destino = p.destino || viaje.destino || "Hospital Virgen del Carmen, Zárate";
        const motivo = p.motivo || "Traslado";
        const estado = p.estado || "PENDIENTE";
        const acomp = p.acompanante ? "Sí (2 lugares)" : "No (1 lugar)";
        const horario = viaje.horaSalida ? `${viaje.horaSalida} hs` : "-";

        return [
          escapar(ordenNum),
          escapar(nombre),
          escapar(dni),
          escapar(telefono),
          escapar(direccion),
          escapar(destino),
          escapar(motivo),
          escapar(estado),
          escapar(acomp),
          escapar(horario),
          escapar(nombreTransporte)
        ].join(";");
      });

      const BOM = "\uFEFF";
      const csvContent = BOM + "sep=;\r\n" + encabezados.map(escapar).join(";") + "\r\n" + filas.join("\r\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const fechaLimpia = (viaje.fecha || new Date().toISOString().slice(0, 10)).replace(/-/g, "");
      a.download = `Lista_Pasajeros_Viaje_${viaje.id}_${nombreTransporte}_${fechaLimpia}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    // Función para exportar la planilla completa de todos los viajes del día
    function exportarTodosLosViajesAExcel() {
      if (viajesDiarios.length === 0) {
        alert("No hay viajes diarios programados hoy para exportar.");
        return;
      }

      const escapar = (val: any) => {
        if (val == null) return '""';
        const s = String(val).replace(/"/g, '""').trim();
        return `"${s}"`;
      };

      const encabezados = [
        "Viaje #",
        "Vehículo",
        "Horario",
        "Orden Parada",
        "Nombre del Pasajero",
        "DNI",
        "Teléfono",
        "Dirección de Retiro / Domicilio",
        "Destino",
        "Motivo / Servicio",
        "Estado",
        "Acompañante"
      ];

      const filas: string[] = [];

      viajesDiarios.forEach((viaje, idxV) => {
        const transporte = obtenerTransporte(viaje.transporteId);
        const nombreTransporte = transporte?.tipo || "Vehículo";
        const ordenes = obtenerSolicitudesDeViaje(viaje.id);
        const listaFinal = (() => {
          const paradas = viaje.paradasOrdenadas;
          if (paradas && paradas.length > 0) {
            const posMap = new Map<number, number>();
            paradas.forEach((id, idx) => posMap.set(id, idx));

            return [...ordenes].sort((a, b) => {
              const posA = posMap.has(a.id) ? posMap.get(a.id)! : 9999 + (a.ordenParada ?? a.id);
              const posB = posMap.has(b.id) ? posMap.get(b.id)! : 9999 + (b.ordenParada ?? b.id);
              return posA - posB;
            });
          }

          return [...ordenes].sort((a, b) => {
            const ordA = a.ordenParada != null ? a.ordenParada : 9999 + a.id;
            const ordB = b.ordenParada != null ? b.ordenParada : 9999 + b.id;
            return ordA - ordB;
          });
        })();

        if (listaFinal.length === 0) {
          filas.push([
            escapar(idxV + 1),
            escapar(nombreTransporte),
            escapar(viaje.horaSalida ? `${viaje.horaSalida} hs` : "-"),
            escapar("-"),
            escapar("(Sin pasajeros asignados)"),
            escapar("-"),
            escapar("-"),
            escapar(viaje.partida),
            escapar(viaje.destino),
            escapar("-"),
            escapar("-"),
            escapar("-")
          ].join(";"));
        } else {
          listaFinal.forEach((p, idxP) => {
            filas.push([
              escapar(idxV + 1),
              escapar(nombreTransporte),
              escapar(viaje.horaSalida ? `${viaje.horaSalida} hs` : "-"),
              escapar(idxP + 1),
              escapar(p.nombre || "Sin nombre"),
              escapar(p.dni || "-"),
              escapar(p.telefono || "-"),
              escapar(p.direccionRetiro || p.partida || viaje.partida || "Zárate"),
              escapar(p.destino || viaje.destino || "Hospital"),
              escapar(p.motivo || "Traslado"),
              escapar(p.estado || "PENDIENTE"),
              escapar(p.acompanante ? "Sí (2 lugares)" : "No (1 lugar)")
            ].join(";"));
          });
        }
      });

      const BOM = "\uFEFF";
      const csvContent = BOM + "sep=;\r\n" + encabezados.map(escapar).join(";") + "\r\n" + filas.join("\r\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const fechaHoy = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      a.download = `Planilla_General_Viajes_Zarate_${fechaHoy}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    // Estado para controlar qué ficha de cliente está desplegada en Módulo 4
    const [ordenFichaAbiertaId, setOrdenFichaAbiertaId] = useState<number | null>(null);

    async function handleReordenarParadas(viajeId: number, nuevasOrdenes: OrdenItem[]) {
      const idsOrdenadas = nuevasOrdenes.map((o) => o.id);
      const posMap = new Map<number, number>();
      idsOrdenadas.forEach((id, idx) => posMap.set(id, idx + 1));

      // 1. ACTUALIZACIÓN OPTIMISTA INMEDIATA (0 ms de demora para el usuario)
      setViajesDiarios((prev) =>
        prev.map((v) => (v.id === viajeId ? { ...v, paradasOrdenadas: idsOrdenadas } : v))
      );

      setOrdenes((prev) =>
        prev.map((o) => {
          if (posMap.has(o.id)) {
            return { ...o, ordenParada: posMap.get(o.id)! };
          }
          return o;
        })
      );

      // 2. Persistir en background al servidor
      try {
        await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reordenar_paradas",
            viajeId,
            ordenIds: idsOrdenadas,
          }),
        });
      } catch (err) {
        console.error("Error al persistir reordenamiento:", err);
      }
    }

    async function handleActualizarCoordenadasOrden(
      ordenId: number,
      lat: number,
      lng: number,
      direccion?: string
    ) {
      // Actualización optimista inmediata en memoria
      setOrdenes((prev) =>
        prev.map((o) =>
          o.id === ordenId
            ? {
                ...o,
                latRetiro: lat,
                lngRetiro: lng,
                direccionRetiro: direccion != null ? direccion : o.direccionRetiro,
              }
            : o
        )
      );

      // Persistir al servidor
      try {
        await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "actualizar_coordenadas_orden",
            ordenId,
            lat,
            lng,
            direccion,
          }),
        });
      } catch (err) {
        console.error("Error al persistir coordenadas de orden:", err);
      }
    }

    // Modal y estados para "Crear viaje exclusivo" (Módulo 3)
    const [ordenParaViajeExclusivo, setOrdenParaViajeExclusivo] = useState<OrdenItem | null>(null);
    const [vehiculoExclusivoId, setVehiculoExclusivoId] = useState<number>(1);
    const [fechaExclusivo, setFechaExclusivo] = useState(new Date().toISOString().slice(0, 10));
    const [salidaExclusivo, setSalidaExclusivo] = useState("08:00");
    const [vueltaExclusivo, setVueltaExclusivo] = useState("12:00");
    const [partidaExclusivo, setPartidaExclusivo] = useState("");
    const [destinoExclusivo, setDestinoExclusivo] = useState("");
    const [destinoCoordExclusivo, setDestinoCoordExclusivo] = useState<{ lat: number; lng: number } | null>(null);
    const [mostrarDropdownDestinoExclusivo, setMostrarDropdownDestinoExclusivo] = useState(false);
    const [inputMapsUrlExclusivo, setInputMapsUrlExclusivo] = useState("");
    const [analizandoMapsExclusivo, setAnalizandoMapsExclusivo] = useState(false);
    const [errorMapsExclusivo, setErrorMapsExclusivo] = useState<string | null>(null);
    const [guardarEnDireccionesRapidasExclusivo, setGuardarEnDireccionesRapidasExclusivo] = useState(true);
    const [creandoExclusivo, setCreandoExclusivo] = useState(false);
    const [publicoEnWebExclusivo, setPublicoEnWebExclusivo] = useState(false);

    // Filtro para diferenciar viajes regulares vs exclusivos en Módulo 2
    const [filtroTipoViaje, setFiltroTipoViaje] = useState<"todos" | "programados" | "exclusivos">("todos");
    // Opción para definir si el nuevo viaje en Módulo 1 es exclusivo
    const [esExclusivoNuevoViaje, setEsExclusivoNuevoViaje] = useState(false);
    const [publicoEnWebNuevoViaje, setPublicoEnWebNuevoViaje] = useState(false);

    // Estados para vincular pasajero titular al viaje exclusivo (Módulo 1)
    const [usuarioExclusivoSeleccionadoId, setUsuarioExclusivoSeleccionadoId] = useState<string>("");
    const [pasajeroExclusivoGmail, setPasajeroExclusivoGmail] = useState("");
    const [pasajeroExclusivoNombre, setPasajeroExclusivoNombre] = useState("");
    const [pasajeroExclusivoDni, setPasajeroExclusivoDni] = useState("");
    const [pasajeroExclusivoTelefono, setPasajeroExclusivoTelefono] = useState("");
    const [pasajeroExclusivoAcompanante, setPasajeroExclusivoAcompanante] = useState(false);
    const [enviarEmailExclusivo, setEnviarEmailExclusivo] = useState(true);
    const [solicitarDatosExclusivo, setSolicitarDatosExclusivo] = useState(false);

    // Menús desplegables para lugares frecuentes en inputs
    const [mostrarDropdownPartida, setMostrarDropdownPartida] = useState(false);
    const [mostrarDropdownDestino, setMostrarDropdownDestino] = useState(false);

    function handleSeleccionarUsuarioExclusivo(val: string) {
      setUsuarioExclusivoSeleccionadoId(val);
      if (!val || val === "OTRO") {
        setPasajeroExclusivoGmail("");
        setPasajeroExclusivoNombre("");
        setPasajeroExclusivoDni("");
        setPasajeroExclusivoTelefono("");
        setPasajeroExclusivoAcompanante(false);
        return;
      }
      const u = usuarios.find((item) => item.id === Number(val));
      if (u) {
        setPasajeroExclusivoGmail(u.gmail);
        setPasajeroExclusivoNombre(u.nombre);
        // Buscar si tiene datos previos en órdenes anteriores (DNI, teléfono, acompañante)
        const ordenPrevia = ordenes.find(
          (o) =>
            (o.usuarioId && o.usuarioId === u.id) ||
            (o.gmail && o.gmail.toLowerCase().trim() === u.gmail.toLowerCase().trim())
        );
        if (ordenPrevia) {
          setPasajeroExclusivoDni(ordenPrevia.dni || "");
          setPasajeroExclusivoTelefono(ordenPrevia.telefono || "");
          setPasajeroExclusivoAcompanante(Boolean(ordenPrevia.acompanante));
        } else {
          setPasajeroExclusivoDni("");
          setPasajeroExclusivoTelefono("");
          setPasajeroExclusivoAcompanante(false);
        }
      }
    }

    // Guardar selección temporal de viaje para "Asignar a un viaje" en cada fila
    const [viajesAsignarStore, setViajesAsignarStore] = useState<Record<number, string>>({});

    function abrirModalRechazo(orden: OrdenItem) {
      setOrdenARechazar(orden);
      setMotivoRechazoInput("");
      setEmailDestinoRechazo(orden.gmail || "");
    }

    // Modal para administrar la flota de vehículos (CRUD)
    const [modalFlotaAbierto, setModalFlotaAbierto] = useState(false);
    const [editandoTransporteId, setEditandoTransporteId] = useState<number | null>(null);
    const [tipoTransporteInput, setTipoTransporteInput] = useState("");
    const [matriculaTransporteInput, setMatriculaTransporteInput] = useState("");
    const [capacidadTransporteInput, setCapacidadTransporteInput] = useState(4);
    const [guardandoFlota, setGuardandoFlota] = useState(false);
    const [vehiculoHistorialModal, setVehiculoHistorialModal] = useState<TransporteItem | null>(null);
    const [viajesRecurrentes, setViajesRecurrentes] = useState<ViajeRecurrenteItem[]>([]);
    const [vehiculoRecurrenteModal, setVehiculoRecurrenteModal] = useState<TransporteItem | null>(null);
    const [recEditandoId, setRecEditandoId] = useState<number | null>(null);
    const [recPartida, setRecPartida] = useState("Domicilio del afiliado (Retiro puerta a puerta)");
    const [recDestino, setRecDestino] = useState("");
    const [recHoraSalida, setRecHoraSalida] = useState("08:00");
    const [recHoraVuelta, setRecHoraVuelta] = useState("13:00");
    const [recDiasSemana, setRecDiasSemana] = useState<number[]>([1, 2, 3, 4, 5]);
    const [recPartidaCoord, setRecPartidaCoord] = useState<{ lat: number; lng: number } | null>(null);
    const [recDestinoCoord, setRecDestinoCoord] = useState<{ lat: number; lng: number } | null>(null);
    const [guardandoRecurrente, setGuardandoRecurrente] = useState(false);
    const [limpiandoViajesViejos, setLimpiandoViajesViejos] = useState(false);

    const DIAS_SEMANA_CONFIG: Array<{ num: number; corto: string; largo: string }> = [
      { num: 1, corto: "Lun", largo: "Lunes" },
      { num: 2, corto: "Mar", largo: "Martes" },
      { num: 3, corto: "Mié", largo: "Miércoles" },
      { num: 4, corto: "Jue", largo: "Jueves" },
      { num: 5, corto: "Vie", largo: "Viernes" },
      { num: 6, corto: "Sáb", largo: "Sábado" },
      { num: 0, corto: "Dom", largo: "Domingo" },
    ];

    function formatearDiasRecurrentes(dias: number[]): string {
      if (!dias || dias.length === 0) return "Sin días";
      if (dias.length === 7) return "Todos los días";
      const habiles = [1, 2, 3, 4, 5];
      if (dias.length === 5 && habiles.every((d) => dias.includes(d))) return "Lun a Vie";
      return DIAS_SEMANA_CONFIG.filter((d) => dias.includes(d.num))
        .map((d) => d.corto)
        .join(", ");
    }

    function abrirModalViajeDiario(t: TransporteItem) {
      setVehiculoRecurrenteModal(t);
      setRecEditandoId(null);
      setRecPartida("Zárate (Retiro a domicilio)");
      setRecDestino("");
      setRecHoraSalida("08:00");
      setRecHoraVuelta("13:00");
      setRecDiasSemana([1, 2, 3, 4, 5]);
      setRecPartidaCoord(null);
      setRecDestinoCoord(null);
      setMostrarDropdownRecPartida(false);
      setMostrarDropdownRecDestino(false);
    }

    function toggleDiaRecurrente(diaNum: number) {
      setRecDiasSemana((prev) =>
        prev.includes(diaNum) ? prev.filter((d) => d !== diaNum) : [...prev, diaNum]
      );
    }

    async function handleGuardarViajeRecurrente(e: React.FormEvent) {
      e.preventDefault();
      if (!vehiculoRecurrenteModal) return;
      if (recDiasSemana.length === 0) {
        setAlerta({ tipo: "error", texto: "Seleccioná al menos un día de Lunes a Domingo." });
        return;
      }
      if (!recPartida.trim() || !recDestino.trim()) {
        setAlerta({ tipo: "error", texto: "Ingresá el punto de salida y el destino." });
        return;
      }

      setGuardandoRecurrente(true);
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "guardar_viaje_recurrente",
            id: recEditandoId,
            transporteId: vehiculoRecurrenteModal.id,
            partida: recPartida.trim(),
            destino: recDestino.trim(),
            horaSalida: recHoraSalida,
            horaVuelta: recHoraVuelta,
            diasSemana: recDiasSemana,
            activo: true,
            partidaLat: recPartidaCoord?.lat ?? null,
            partidaLng: recPartidaCoord?.lng ?? null,
            destinoLat: recDestinoCoord?.lat ?? null,
            destinoLng: recDestinoCoord?.lng ?? null,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          setAlerta({ tipo: "error", texto: data.error || "No se pudo guardar el viaje diario." });
          return;
        }
        const cantCreados = Number(data.creados ?? data.creadosHoy ?? 0);
        const cantConflictos = Number(data.conflictos ?? 0);
        const cantOmitidosExistentes = Number(data.omitidosYaExistentes ?? 0);
        setAlerta({
          tipo: cantCreados === 0 && cantConflictos > 0 ? "error" : "ok",
          texto:
            cantCreados > 0
              ? `✓ Viaje diario guardado para ${vehiculoRecurrenteModal.tipo} (${formatearDiasRecurrentes(recDiasSemana)} · ${recHoraSalida} hs). Se publicaron ${cantCreados} fechas para los próximos 15 días${cantConflictos > 0 ? ` (${cantConflictos} omitidas por conflicto de horario)` : ""}.`
              : cantConflictos > 0
                ? data.errorDetalle || `Se guardó la regla en ${vehiculoRecurrenteModal.tipo}, pero no se pudieron generar las fechas restantes (${cantConflictos} conflictos de horario).`
                : cantOmitidosExistentes > 0
                  ? `✓ Viaje diario guardado para ${vehiculoRecurrenteModal.tipo}. Ya existían ${cantOmitidosExistentes} fechas publicadas en ese horario.`
                  : `Viaje diario guardado para ${vehiculoRecurrenteModal.tipo} (${formatearDiasRecurrentes(recDiasSemana)} · ${recHoraSalida} hs).`,
        });
        setRecEditandoId(null);
        setRecDestino("");
        setRecDestinoCoord(null);
        setMostrarDropdownRecPartida(false);
        setMostrarDropdownRecDestino(false);
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error de red al guardar el viaje diario." });
      } finally {
        setGuardandoRecurrente(false);
      }
    }

    async function handleToggleViajeRecurrente(id: number, activoActual: boolean) {
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "toggle_viaje_recurrente",
            id,
            activo: !activoActual,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.ok !== false) {
          setAlerta({
            tipo: "ok",
            texto: !activoActual ? "Viaje diario reactivado." : "Viaje diario pausado.",
          });
          await cargarPanelAdmin(true);
        } else {
          setAlerta({ tipo: "error", texto: data?.error || "No se pudo actualizar el viaje diario." });
        }
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al actualizar el viaje diario." });
      }
    }

    async function handleEliminarViajeRecurrente(id: number) {
      if (!confirm("¿Eliminar esta programación de viaje diario? También se eliminarán los viajes diarios futuros publicados por esta regla.")) return;
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "eliminar_viaje_recurrente",
            id,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.ok !== false) {
          if (recEditandoId === id) setRecEditandoId(null);
          const cantElim = Number(data?.viajesEliminados || 0);
          setViajesRecurrentes((prev) => prev.filter((r) => r.id !== id));
          setAlerta({
            tipo: "ok",
            texto:
              cantElim > 0
                ? `Programación diaria eliminada junto con ${cantElim} viaje(s) futuro(s) publicado(s).`
                : "Programación diaria eliminada.",
          });
          await cargarPanelAdmin(true);
        } else {
          setAlerta({ tipo: "error", texto: data?.error || "No se pudo eliminar la programación diaria." });
        }
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al eliminar la programación diaria." });
      }
    }

    function obtenerViajesPendientesViejos(transporteId?: number): ViajeDiarioItem[] {
      const ahoraArg = new Date();
      const hoyArgStr = ahoraArg.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
      const horaArgStr = ahoraArg.toLocaleTimeString("en-GB", {
        timeZone: "America/Argentina/Buenos_Aires",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      const reglasActivas = viajesRecurrentes.filter((r) => r.activo);

      return viajesDiarios.filter((v) => {
        if (transporteId !== undefined && v.transporteId !== transporteId) return false;
        const fViaje = v.fecha || hoyArgStr;
        const horaSalida = (v.horaSalida || "").trim();
        const esFechaPasada =
          fViaje < hoyArgStr || (fViaje === hoyArgStr && Boolean(horaSalida) && horaSalida <= horaArgStr);
        const tieneReglaActiva = reglasActivas.some(
          (r) => r.transporteId === v.transporteId && (r.horaSalida || "").trim() === horaSalida
        );
        const tieneAceptados = ordenes.some(
          (o) => o.viajeDiarioId === v.id && o.estado === "ACEPTADA"
        );
        return esFechaPasada || (!v.esExclusivo && !tieneReglaActiva && !tieneAceptados);
      });
    }

    async function handleLimpiarViajesPendientesViejos(transporte?: TransporteItem) {
      const candidatos = obtenerViajesPendientesViejos(transporte?.id);
      const mensajeConfirm =
        candidatos.length > 0
          ? `¿Eliminar ${candidatos.length} viaje(s) pendiente(s) viejo(s) o sin programación activa${transporte ? ` de ${transporte.tipo}` : " de toda la flota"}?`
          : `¿Buscar y eliminar viajes pendientes viejos o sin programación activa${transporte ? ` de ${transporte.tipo}` : " en toda la flota"}?`;
      if (!confirm(mensajeConfirm)) return;

      setLimpiandoViajesViejos(true);
      setAlerta(null);
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "limpiar_viajes_pendientes_viejos",
            transporteId: transporte?.id ?? null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.ok === false) {
          setAlerta({
            tipo: "error",
            texto: data?.error || "No se pudieron eliminar los viajes pendientes viejos.",
          });
          return;
        }
        const elim = Number(data?.eliminados || 0);
        const conPasaj = Number(data?.omitidosConPasajeros || 0);
        if (elim > 0) {
          const idsElim = new Set(candidatos.map((c) => c.id));
          setViajesDiarios((prev) => prev.filter((v) => !idsElim.has(v.id)));
        }
        setAlerta({
          tipo: "ok",
          texto:
            elim > 0
              ? `✓ Se eliminaron ${elim} viaje(s) pendiente(s) viejo(s)${transporte ? ` de ${transporte.tipo}` : ""}.${conPasaj > 0 ? ` (${conPasaj} conservado(s) por tener pasajeros confirmados)` : ""}`
              : conPasaj > 0
                ? `No se eliminaron viajes: hay ${conPasaj} viaje(s) sin regla con pasajeros confirmados.`
                : "No había viajes pendientes viejos ni huérfanos para eliminar.",
        });
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al limpiar viajes pendientes viejos." });
      } finally {
        setLimpiandoViajesViejos(false);
      }
    }

    async function handleSincronizarViajesRecurrentes() {
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "generar_recurrentes_ahora" }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setAlerta({ tipo: "error", texto: data?.error || "No se pudieron sincronizar los viajes diarios." });
          return;
        }
        const n = Number(data.creados || 0);
        const omitidos = Number(data.omitidosYaExistentes || 0);
        const conf = Number(data.conflictos || 0);
        const diag = data.resumenDiagnostico || data.errorDetalle || "";
        setAlerta({
          tipo: n === 0 && (conf > 0 || omitidos === 0) ? "error" : "ok",
          texto:
            n > 0
              ? `✓ Se generaron ${n} fechas nuevas para los viajes diarios programados.`
              : conf > 0
                ? data.errorDetalle || `No se generaron fechas nuevas (${conf} conflictos horarios). ${diag}`
                : omitidos > 0
                  ? `Todas las fechas activas ya estaban creadas en la base de datos (${omitidos} fechas existentes).`
                  : `No se generaron fechas (0 creadas, 0 existentes). Detalle técnico: ${diag || "sin reglas activas"}`,
        });
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al sincronizar viajes diarios." });
      }
    }

    const [formularioFlotaAbierto, setFormularioFlotaAbierto] = useState(false);

    // Formulario de creación de viaje
    const [transporteId, setTransporteId] = useState<number>(1);
    const [partida, setPartida] = useState("");
    const [destino, setDestino] = useState("");
    const [partidaCoord, setPartidaCoord] = useState<{ lat: number; lng: number } | null>(null);
    const [destinoCoord, setDestinoCoord] = useState<{ lat: number; lng: number } | null>(null);
    const [horaSalida, setHoraSalida] = useState("08:00");
    const [horaVuelta, setHoraVuelta] = useState("13:00");
    const [fechaViaje, setFechaViaje] = useState(new Date().toISOString().slice(0, 10));

    // Búsqueda en vivo de domicilios particulares en Zárate para Punto A
    const [buscandoDireccionPartida, setBuscandoDireccionPartida] = useState(false);
    const [resultadosDireccionPartida, setResultadosDireccionPartida] = useState<
      Array<{ nombre: string; coord: { lat: number; lng: number } }>
    >([]);

    // Dropdowns y búsqueda en vivo para Punto A y Punto B en modal de Viaje Diario (Flota)
    const [mostrarDropdownRecPartida, setMostrarDropdownRecPartida] = useState(false);
    const [mostrarDropdownRecDestino, setMostrarDropdownRecDestino] = useState(false);
    const [buscandoDireccionRecPartida, setBuscandoDireccionRecPartida] = useState(false);
    const [resultadosDireccionRecPartida, setResultadosDireccionRecPartida] = useState<
      Array<{ nombre: string; coord: { lat: number; lng: number } }>
    >([]);

    // Filtros y paginación para viajes concluidos (de a 10 por página)
    const [busquedaHistorial, setBusquedaHistorial] = useState("");
    const [fechaFiltroHistorial, setFechaFiltroHistorial] = useState("");
    const [paginaHistorial, setPaginaHistorial] = useState(1);

    async function cargarPanelAdmin(silencioso = false) {
      if (!silencioso) {
        setCargando(true);
      }
      try {
        const res = await fetch("/api/admin/viajes", { cache: "no-store" });
        if (res.status === 401) {
          window.location.href = "/login?from=/admin";
          return;
        }
        if (res.status === 403) {
          window.location.href = "/mis-turnos?error=admin_required";
          return;
        }
        const data = await res.json();
        const listaTransportes: TransporteItem[] = data.transportes || [];
        setTransportes(listaTransportes);
        if (listaTransportes.length > 0 && !listaTransportes.some((t) => t.id === transporteId)) {
          setTransporteId(listaTransportes[0].id);
        }
        setViajesDiarios(data.viajesDiarios || []);
        const listaOrdenes: OrdenItem[] = data.ordenes || [];
        setOrdenes(listaOrdenes);
        setUsuarios(data.usuarios || []);
        setViajesRealizados(data.viajesRealizados || []);
        if (data.viajesRecurrentes) setViajesRecurrentes(data.viajesRecurrentes);
        if (data.direccionesRapidas) setDireccionesRapidas(data.direccionesRapidas);
        setDiagnosticoSistema(data.diagnosticoSistema || null);
        setMensajeViajes(data.mensajeViajes || null);

        if (ordenDetallada) {
          const actualizada = listaOrdenes.find((o) => o.id === ordenDetallada.id);
          setOrdenDetallada(actualizada || null);
        }
      } catch {
        setAlerta({ tipo: "error", texto: "No se pudo conectar con el servidor." });
      } finally {
        if (!silencioso) {
          setCargando(false);
        }
      }
    }

    useEffect(() => {
      async function verificarAccesoAdmin() {
        try {
          const authRes = await fetch("/api/auth/me", { cache: "no-store" });
          if (!authRes.ok) {
            window.location.href = "/login?from=/admin";
            return;
          }
          const authData = await authRes.json();
          if (!authData?.authenticated || !authData?.user?.esAdmin) {
            window.location.href = "/mis-turnos?error=admin_required";
            return;
          }
          cargarPanelAdmin();
        } catch {
          window.location.href = "/login?from=/admin";
        }
      }
      verificarAccesoAdmin();
    }, []);

    // Cierre automático de notificaciones toast tras 7 segundos
    useEffect(() => {
      if (!alerta) return;
      const timer = setTimeout(() => {
        setAlerta(null);
      }, 7000);
      return () => clearTimeout(timer);
    }, [alerta]);

    async function buscarDireccionesZarateNominatim(
      q: string
    ): Promise<Array<{ nombre: string; coord: { lat: number; lng: number } }>> {
      const incluyeZarate = /zarate|zárate|lima|escalada/i.test(q);
      const qParam = incluyeZarate ? `${q}, Buenos Aires, Argentina` : `${q}, Zárate, Buenos Aires, Argentina`;
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=ar&q=${encodeURIComponent(
          qParam
        )}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      if (!Array.isArray(data)) return [];
      return data.map((item: any) => {
        const addr = item.address;
        const calle = addr?.road || item.name || "";
        const altura = addr?.house_number ? ` ${addr.house_number}` : "";
        const localidad = addr?.city || addr?.town || addr?.suburb || "Zárate";
        const nombre = calle ? `${calle}${altura}, ${localidad}` : item.display_name.split(",").slice(0, 3).join(", ");
        return {
          nombre,
          coord: { lat: parseFloat(item.lat), lng: parseFloat(item.lon) },
        };
      });
    }

    function debeOmitirBusquedaPartida(q: string): boolean {
      return (
        q.length < 3 ||
        SALIDAS_COMUNES.some((s) => s.nombre.toLowerCase() === q.toLowerCase()) ||
        q.toLowerCase().includes("a convenir")
      );
    }

    // Búsqueda en vivo de direcciones y domicilios particulares en Zárate
    useEffect(() => {
      const q = partida.trim();
      if (debeOmitirBusquedaPartida(q)) {
        setResultadosDireccionPartida([]);
        setBuscandoDireccionPartida(false);
        return;
      }
      const timer = setTimeout(async () => {
        setBuscandoDireccionPartida(true);
        try {
          const formateados = await buscarDireccionesZarateNominatim(q);
          setResultadosDireccionPartida(formateados);
        } catch {
          // Si no hay conexión externa no interrumpir
        } finally {
          setBuscandoDireccionPartida(false);
        }
      }, 400);

      return () => clearTimeout(timer);
    }, [partida]);

    // Búsqueda en vivo de domicilios en Zárate para viaje diario de flota
    useEffect(() => {
      const q = recPartida.trim();
      if (debeOmitirBusquedaPartida(q)) {
        setResultadosDireccionRecPartida([]);
        setBuscandoDireccionRecPartida(false);
        return;
      }
      const timer = setTimeout(async () => {
        setBuscandoDireccionRecPartida(true);
        try {
          const formateados = await buscarDireccionesZarateNominatim(q);
          setResultadosDireccionRecPartida(formateados);
        } catch {
          // Si no hay conexión externa no interrumpir
        } finally {
          setBuscandoDireccionRecPartida(false);
        }
      }, 400);

      return () => clearTimeout(timer);
    }, [recPartida]);

    function renderSelectorPartida(opts: {
      value: string;
      onChangeText: (val: string) => void;
      onSelectPoint: (nombre: string, coord: Coordenada | null) => void;
      showDropdown: boolean;
      setShowDropdown: (v: boolean) => void;
      buscando: boolean;
      resultados: Array<{ nombre: string; coord: { lat: number; lng: number } }>;
      label?: string;
      mostrarNotaTolerancia?: boolean;
      wrapperStyle?: React.CSSProperties;
    }) {
      return (
        <div className="form-field" style={{ position: "relative", ...opts.wrapperStyle }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <label className="form-label" style={{ marginBottom: 4 }}>
              {opts.label || "Lugar de Partida (Punto A)"}
            </label>
            <span style={{ fontSize: 11, color: "#166534", fontWeight: 700 }}>
              ▼ Domicilio en Zárate o puntos frecuentes
            </span>
          </div>

          <input
            type="text"
            required
            className="form-input"
            placeholder="Ej: Zárate (Retiro a domicilio) / Justa Lima 450 / Plaza Mitre"
            value={opts.value}
            onChange={(e) => opts.onChangeText(e.target.value)}
            onFocus={() => opts.setShowDropdown(true)}
            onClick={() => opts.setShowDropdown(true)}
            onBlur={() => setTimeout(() => opts.setShowDropdown(false), 250)}
            autoComplete="off"
          />

          {opts.mostrarNotaTolerancia && (
            <div
              style={{
                fontSize: 11.5,
                color: "#166534",
                marginTop: 4,
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 600,
              }}
            >
              <span style={{ fontSize: 14 }}>⏱️</span>
              <span>
                La publicación incluirá el <strong>cartel de tolerancia de 10 minutos</strong> de espera en la salida.
              </span>
            </div>
          )}
          {esSalidaADomicilio(opts.value) && (
            <div
              style={{
                fontSize: 11.5,
                color: "#166534",
                marginTop: 4,
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 600,
              }}
            >
              <span style={{ fontSize: 14 }}>⏱️</span>
              <span>
                Salida por domicilio: La publicación mostrará la <strong>etiqueta de tolerancia de 10 min de espera</strong> en la partida.
              </span>
            </div>
          )}

          {opts.showDropdown && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                left: 0,
                right: 0,
                zIndex: 80,
                background: "#ffffff",
                border: "1.5px solid #16a34a",
                borderRadius: 12,
                boxShadow: "0 14px 35px rgba(0,0,0,0.18)",
                marginTop: 4,
                maxHeight: 290,
                overflowY: "auto",
                padding: "6px 0",
              }}
            >
              {opts.buscando && (
                <div
                  style={{
                    padding: "8px 14px",
                    fontSize: 12,
                    color: "#166534",
                    background: "#f0fdf4",
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontWeight: 600,
                  }}
                >
                  <span
                    style={{
                      display: "inline-block",
                      width: 12,
                      height: 12,
                      border: "2px solid #16a34a",
                      borderRightColor: "transparent",
                      borderRadius: "50%",
                      animation: "spinSlow 0.7s linear infinite",
                    }}
                  />
                  <span>Buscando calles y domicilios en Zárate...</span>
                </div>
              )}

              {opts.resultados.length > 0 && (
                <div>
                  <div
                    style={{
                      padding: "6px 14px",
                      fontSize: 11,
                      fontWeight: 800,
                      color: "#166534",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      background: "#ecfdf5",
                      borderBottom: "1px solid #a7f3d0",
                    }}
                  >
                    Domicilios encontrados en Zárate (clic para seleccionar):
                  </div>
                  {opts.resultados.map((res, i) => (
                    <div
                      key={i}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        opts.onSelectPoint(res.nombre, res.coord);
                        opts.setShowDropdown(false);
                      }}
                      style={{
                        padding: "9px 14px",
                        cursor: "pointer",
                        background: "#ffffff",
                        borderBottom: "1px solid #f1f5f9",
                        transition: "background 0.15s ease",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f0fdf4")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "#ffffff")}
                    >
                      <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                        {res.nombre}
                      </div>
                      <span style={{ fontSize: 11, color: "#166534" }}>
                        Zárate · Coordenadas detectadas en mapa
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div
                style={{
                  padding: "6px 14px",
                  fontSize: 11,
                  fontWeight: 800,
                  color: "#166534",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  background: "#f0fdf4",
                  borderBottom: "1px solid #dcfce7",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>Zárate y Puntos Frecuentes</span>
                <span style={{ fontSize: 10, color: "#64748b" }}>clic para elegir</span>
              </div>
              {SALIDAS_COMUNES.map((s) => {
                const activo = opts.value === s.nombre;
                const esDomicilio = s.nombre.toLowerCase().includes("domicilio");
                return (
                  <div
                    key={s.nombre}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      opts.onSelectPoint(s.nombre, s.coord);
                      opts.setShowDropdown(false);
                    }}
                    style={{
                      padding: "9px 14px",
                      cursor: "pointer",
                      background: activo ? "#dcfce7" : esDomicilio ? "#f0fdf4" : "transparent",
                      borderBottom: "1px solid #f1f5f9",
                      transition: "background 0.15s ease",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                    onMouseEnter={(e) => {
                      if (!activo) e.currentTarget.style.background = "#f8fafc";
                    }}
                    onMouseLeave={(e) => {
                      if (!activo) e.currentTarget.style.background = esDomicilio ? "#f0fdf4" : "transparent";
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13, color: esDomicilio ? "#166534" : "#0f172a", display: "block" }}>
                        {s.etiquetaCorta}
                      </strong>
                      <span style={{ fontSize: 11.5, color: "#64748b" }}>
                        {esDomicilio ? "Retiro puerta a puerta / a coordinar con los pasajeros" : s.nombre}
                      </span>
                    </div>
                    {activo && <span style={{ color: "#166534", fontWeight: 800, fontSize: 14 }}>✓</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    function renderSelectorDestino(opts: {
      value: string;
      onChangeText: (val: string) => void;
      onSelectPoint: (nombre: string, coord: Coordenada | null) => void;
      showDropdown: boolean;
      setShowDropdown: (v: boolean) => void;
      label?: string;
      wrapperStyle?: React.CSSProperties;
    }) {
      return (
        <div className="form-field" style={{ position: "relative", ...opts.wrapperStyle }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 8 }}>
            <label className="form-label" style={{ margin: 0 }}>
              {opts.label || "Punto de Llegada / Destino (Punto B)"}
            </label>
            <button
              type="button"
              onClick={() => setModalNuevaDireccionRapida(true)}
              style={{
                padding: "3px 9px",
                borderRadius: 6,
                border: "1.5px solid #16a34a",
                background: "#f0fdf4",
                color: "#166534",
                fontSize: 11,
                fontWeight: 800,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                transition: "all 0.18s ease",
              }}
            >
              <span>📍 + Guardar con Link de Maps</span>
            </button>
          </div>

          <input
            type="text"
            required
            className="form-input"
            placeholder="Ej: Hospital de Clínicas / Garrahan (haga clic para elegir)"
            value={opts.value}
            onChange={(e) => opts.onChangeText(e.target.value)}
            onFocus={() => opts.setShowDropdown(true)}
            onClick={() => opts.setShowDropdown(true)}
            onBlur={() => setTimeout(() => opts.setShowDropdown(false), 250)}
            autoComplete="off"
          />

          {opts.showDropdown && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                left: 0,
                right: 0,
                zIndex: 80,
                background: "#ffffff",
                border: "1.5px solid #2563eb",
                borderRadius: 12,
                boxShadow: "0 14px 35px rgba(0,0,0,0.18)",
                marginTop: 4,
                maxHeight: 320,
                overflowY: "auto",
                padding: "6px 0",
              }}
            >
              <div
                style={{
                  padding: "6px 14px",
                  fontSize: 11,
                  fontWeight: 800,
                  color: "#166534",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  background: "#f0fdf4",
                  borderBottom: "1px solid #bbf7d0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>📍 Direcciones Rápidas Guardadas ({direccionesRapidas.length})</span>
                <span style={{ fontSize: 10, color: "#166534", fontWeight: 700 }}>clic para elegir</span>
              </div>

              {direccionesRapidas.map((dr) => {
                const activo = opts.value === dr.nombre;
                return (
                  <div
                    key={`dr_${dr.id}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      opts.onSelectPoint(dr.nombre, { lat: dr.lat, lng: dr.lng });
                      opts.setShowDropdown(false);
                    }}
                    style={{
                      padding: "8px 14px",
                      cursor: "pointer",
                      background: activo ? "#dcfce7" : "#ffffff",
                      borderBottom: "1px solid #f1f5f9",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      transition: "background 0.15s ease",
                    }}
                    onMouseEnter={(e) => {
                      if (!activo) e.currentTarget.style.background = "#f0fdf4";
                    }}
                    onMouseLeave={(e) => {
                      if (!activo) e.currentTarget.style.background = "#ffffff";
                    }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <strong style={{ fontSize: 13, color: "#0f172a" }}>{dr.nombre}</strong>
                        {dr.categoria && (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: "1px 6px",
                              borderRadius: 4,
                              background: "#e0f2fe",
                              color: "#0369a1",
                            }}
                          >
                            {dr.categoria}
                          </span>
                        )}
                      </div>
                      <span style={{ fontSize: 11.5, color: "#64748b" }}>
                        {dr.direccion || "Destino con coordenadas directas de Maps"}
                      </span>
                    </div>
                    <span style={{ fontSize: 11, color: "#166534", fontWeight: 800 }}>
                      {activo ? "✓" : "Elegir ↵"}
                    </span>
                  </div>
                );
              })}

              {direccionesRapidas.length === 0 && (
                <div
                  style={{
                    padding: "18px 14px",
                    textAlign: "center",
                    fontSize: 12,
                    color: "#64748b",
                  }}
                >
                  <span>No hay direcciones rápidas guardadas.</span>
                  <div style={{ marginTop: 6 }}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setModalNuevaDireccionRapida(true);
                      }}
                      style={{
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        color: "#166534",
                        fontWeight: 800,
                        cursor: "pointer",
                        padding: "4px 10px",
                        borderRadius: 6,
                        fontSize: 11,
                      }}
                    >
                      📍 + Guardar una con link de Maps
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    function obtenerTransporte(id: number) {
      return transportes.find((t) => t.id === id);
    }

    function obtenerSolicitudesDeViaje(viajeId: number) {
      return ordenes.filter((o) => o.viajeDiarioId === viajeId && o.estado !== "PASADO");
    }

    function obtenerAprobadosDeViaje(viajeId: number) {
      return ordenes.filter(
        (o) => o.viajeDiarioId === viajeId && o.estado === "ACEPTADA"
      );
    }

    // Detección en tiempo real de conflicto de horarios para el vehículo seleccionado en esa fecha
    const conflictoSeleccionado = (() => {
      if (!transporteId || !horaSalida || !horaVuelta) return null;
      const trId = Number(transporteId);
      const f = (fechaViaje || new Date().toISOString().slice(0, 10)).trim();
      const toMin = (t: string) => {
        const [h, m] = (t || "00:00").split(":").map(Number);
        return (h || 0) * 60 + (m || 0);
      };
      const s2 = toMin(horaSalida);
      let e2 = toMin(horaVuelta);
      if (e2 <= s2) e2 += 1440;

      return viajesDiarios.find((v) => {
        if (v.transporteId !== trId) return false;
        const vFecha = (v.fecha || new Date().toISOString().slice(0, 10)).trim();
        if (vFecha !== f) return false;

        const s1 = toMin(v.horaSalida);
        let e1 = toMin(v.horaVuelta);
        if (e1 <= s1) e1 += 1440;

        return s1 < e2 && s2 < e1;
      });
    })();

    async function handleCrearViaje(e: React.FormEvent) {
      e.preventDefault();
      setAlerta(null);

      const dLocal = new Date();
      const hoyStr = `${dLocal.getFullYear()}-${String(dLocal.getMonth() + 1).padStart(2, "0")}-${String(dLocal.getDate()).padStart(2, "0")}`;
      const horaActualStr = `${String(dLocal.getHours()).padStart(2, "0")}:${String(dLocal.getMinutes()).padStart(2, "0")}`;

      if (fechaViaje < hoyStr) {
        setAlerta({ tipo: "error", texto: "No se puede programar un viaje para una fecha pasada." });
        return;
      }
      if (fechaViaje === hoyStr && horaSalida <= horaActualStr) {
        setAlerta({
          tipo: "error",
          texto: `El horario de salida (${horaSalida} hs) ya pasó hoy (hora actual: ${horaActualStr} hs). Seleccione un horario futuro.`,
        });
        return;
      }
      if (horaVuelta <= horaSalida) {
        setAlerta({
          tipo: "error",
          texto: "El horario estimado de regreso debe ser posterior al horario de salida.",
        });
        return;
      }

      if (conflictoSeleccionado) {
        setAlerta({
          tipo: "error",
          texto: `Conflicto de flota: Este vehículo ya tiene asignado un viaje para la fecha ${fechaViaje} entre las ${conflictoSeleccionado.horaSalida} y ${conflictoSeleccionado.horaVuelta} hs (${conflictoSeleccionado.partida} a ${conflictoSeleccionado.destino}). Elija otro vehículo o modifique el horario.`,
        });
        return;
      }

      if (esExclusivoNuevoViaje) {
        if (!pasajeroExclusivoGmail || !pasajeroExclusivoGmail.includes("@")) {
          setAlerta({
            tipo: "error",
            texto: "Para crear un viaje exclusivo es obligatorio seleccionar un usuario o indicar un correo Gmail de contacto.",
          });
          return;
        }
      }

      const coordDestinoFinal = (() => {
        if (destinoCoord) return destinoCoord;
        const matchDr = direccionesRapidas.find(
          (d) => d.nombre.toLowerCase().trim() === destino.toLowerCase().trim()
        );
        if (matchDr) return { lat: matchDr.lat, lng: matchDr.lng };
        const matchLleg = LLEGADAS_COMUNES.find(
          (l) => l.nombre.toLowerCase().trim() === destino.toLowerCase().trim()
        );
        if (matchLleg) return matchLleg.coord;
        return null;
      })();

      const coordPartidaFinal = (() => {
        if (partidaCoord) return partidaCoord;
        const matchSal = SALIDAS_COMUNES.find(
          (s) => s.nombre.toLowerCase().trim() === partida.toLowerCase().trim()
        );
        if (matchSal) return matchSal.coord;
        const matchDr = direccionesRapidas.find(
          (d) => d.nombre.toLowerCase().trim() === partida.toLowerCase().trim()
        );
        if (matchDr) return { lat: matchDr.lat, lng: matchDr.lng };
        return CENTRO_ZARATE;
      })();

      const res = await fetch("/api/admin/viajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "crear_viaje",
          transporteId,
          partida: formatearPuntoPartida(partida),
          destino,
          partidaLat: coordPartidaFinal.lat,
          partidaLng: coordPartidaFinal.lng,
          destinoLat: coordDestinoFinal ? coordDestinoFinal.lat : null,
          destinoLng: coordDestinoFinal ? coordDestinoFinal.lng : null,
          horaSalida,
          horaVuelta,
          fecha: fechaViaje,
          esExclusivo: esExclusivoNuevoViaje,
          publicoEnWeb: esExclusivoNuevoViaje ? publicoEnWebNuevoViaje : true,
          pasajeroTitular: esExclusivoNuevoViaje
            ? {
                gmail: pasajeroExclusivoGmail.trim().toLowerCase(),
                nombre: pasajeroExclusivoNombre.trim() || pasajeroExclusivoGmail.split("@")[0],
                dni: pasajeroExclusivoDni.trim() || "A completar",
                telefono: pasajeroExclusivoTelefono.trim(),
                acompanante: pasajeroExclusivoAcompanante,
                enviarEmail: enviarEmailExclusivo,
                solicitarDatos: solicitarDatosExclusivo || !pasajeroExclusivoDni.trim(),
                usuarioId:
                  usuarioExclusivoSeleccionadoId && usuarioExclusivoSeleccionadoId !== "OTRO"
                    ? Number(usuarioExclusivoSeleccionadoId)
                    : null,
              }
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlerta({ tipo: "error", texto: data.error || "Error al crear el viaje." });
        return;
      }
      const fechaCreada = fechaViaje;
      const salidaCreada = horaSalida;
      const vueltaCreada = horaVuelta;
      const trayectoCreado = `${partida} a ${destino}`;
      const tipoCreado = esExclusivoNuevoViaje ? "EXCLUSIVO" : "PROGRAMADO";

      const pasajeroAviso = esExclusivoNuevoViaje
        ? ` · Titular asignado: ${pasajeroExclusivoNombre || pasajeroExclusivoGmail}${
            data.emailDespachado ? " (✓ Notificación despachada por Gmail)" : ""
          }`
        : "";

      setPartida("");
      setDestino("");
      setPartidaCoord(null);
      setDestinoCoord(null);
      setFechaViaje(new Date().toISOString().slice(0, 10));
      setEsExclusivoNuevoViaje(false);
      setPublicoEnWebNuevoViaje(false);
      setUsuarioExclusivoSeleccionadoId("");
      setPasajeroExclusivoGmail("");
      setPasajeroExclusivoNombre("");
      setPasajeroExclusivoDni("");
      setPasajeroExclusivoTelefono("");
      setPasajeroExclusivoAcompanante(false);
      setSolicitarDatosExclusivo(false);

      setAlerta({
        tipo: "ok",
        texto: `✓ ¡Viaje ${tipoCreado} publicado exitosamente! Recorrido: ${trayectoCreado} · Fecha: ${fechaCreada} (${salidaCreada} hs a ${vueltaCreada} hs).${pasajeroAviso}`,
      });
      await cargarPanelAdmin(true);
    }

    async function handleToggleExclusivo(viajeId: number) {
      setAlerta(null);
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle_exclusivo", viajeId }),
        });
        const data = await res.json();
        if (data.ok) {
          setViajesDiarios((prev) =>
            prev.map((v) => (v.id === viajeId ? { ...v, esExclusivo: data.esExclusivo } : v))
          );
          setAlerta({
            tipo: "ok",
            texto: data.esExclusivo
              ? "✓ Viaje clasificado como EXCLUSIVO (a demanda)."
              : "✓ Viaje clasificado como PROGRAMADO REGULAR (abierto).",
          });
        } else {
          setAlerta({ tipo: "error", texto: data.error || "No se pudo cambiar la clasificación del viaje." });
        }
      } catch {
        setAlerta({ tipo: "error", texto: "Error de red al cambiar la clasificación del viaje." });
      }
    }

    async function handleTogglePublicoWeb(viajeId: number) {
      setAlerta(null);
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle_publico_web", viajeId }),
        });
        const data = await res.json();
        if (data.ok) {
          setViajesDiarios((prev) =>
            prev.map((v) => (v.id === viajeId ? { ...v, publicoEnWeb: data.publicoEnWeb } : v))
          );
          setAlerta({
            tipo: "ok",
            texto: data.publicoEnWeb
              ? "✓ Viaje exclusivo publicado en /viajes (ahora visible para los clientes)."
              : "✓ Viaje exclusivo configurado como PRIVADO (oculto en /viajes).",
          });
        } else {
          setAlerta({ tipo: "error", texto: data.error || "No se pudo cambiar la visibilidad del viaje." });
        }
      } catch {
        setAlerta({ tipo: "error", texto: "Error de red al cambiar la visibilidad del viaje." });
      }
    }

    async function handleEliminarViaje(viaje: ViajeDiarioItem) {
      setAlerta(null);
      const res = await fetch("/api/admin/viajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "eliminar_viaje",
          viajeId: viaje.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlerta({ tipo: "error", texto: data.error || "No se pudo eliminar el viaje." });
        return;
      }
      setViajesDiarios((prev) => prev.filter((v) => v.id !== viaje.id));
      setAlerta({
        tipo: "ok",
        texto: `Viaje (${viaje.partida} a ${viaje.destino}) eliminado. Sus destinos fueron retirados del frente de clientes.`,
      });
      await cargarPanelAdmin(true);
    }

    async function ejecutarConcluirViaje(viaje: ViajeDiarioItem) {
      setViajeAConcluir(null);
      setViajeAnimandoId(viaje.id);
      setAlerta(null);

      try {
        const [res] = await Promise.all([
          fetch("/api/admin/viajes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "marcar_realizado",
              viajeId: viaje.id,
            }),
          }),
          // Tiempo para mostrar la animación visual de completado y salida del contenedor
          new Promise((resolve) => setTimeout(resolve, 850)),
        ]);

        const data = await res.json();
        if (!res.ok) {
          setAlerta({ tipo: "error", texto: data.error || "No se pudo marcar el viaje como realizado." });
          setViajeAnimandoId(null);
          return;
        }

        const msjDescartadas =
          data.cantDescartadas > 0
            ? ` y se descartaron ${data.cantDescartadas} solicitud(es) pendiente(s)`
            : "";
        setAlerta({
          tipo: "ok",
          texto: `¡Viaje (${viaje.partida} a ${viaje.destino}) marcado como REALIZADO! Se archivaron ${data.cantPasajeros ?? 0} pasajero(s) en el historial (fotos eliminadas)${msjDescartadas}.`,
        });

        // Eliminar inmediatamente de la lista local de viajes hoy
        setViajesDiarios((prev) => prev.filter((v) => v.id !== viaje.id));
        setViajeAnimandoId(null);
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error al procesar la conclusión del viaje." });
        setViajeAnimandoId(null);
      }
    }

    async function handleCambiarEstadoSolicitud(
      ordenId: number,
      nuevoEstado: "ACEPTADA" | "RECHAZADA" | "PASADO" | "PENDIENTE" = "ACEPTADA",
      motivoRechazo?: string,
      gmail?: string
    ) {
      setAlerta(null);
      if (nuevoEstado === "ACEPTADA") {
        setProcesandoAceptacionId(ordenId);
      }
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "aceptar_solicitud",
            ordenId,
            estado: nuevoEstado,
            motivoRechazo,
            gmail,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAlerta({ tipo: "error", texto: data.error || "No se pudo actualizar la solicitud." });
          return;
        }

        let emailAviso = "";
        if (data.emailEnviado && data.gmail) {
          emailAviso = ` ✓ Se despachó el correo oficial por Gmail a ${data.gmail}.`;
        } else if (data.simulado && data.gmail) {
          emailAviso = ` (Aviso: Correo registrado a ${data.gmail} en modo simulación de prueba porque faltan configurar GMAIL_USER y GMAIL_APP_PASSWORD en .env).`;
        } else if (data.emailError) {
          emailAviso = ` (Aviso correo: ${data.emailError}).`;
        } else if (!data.gmail) {
          emailAviso = ` (Aviso: No se envió correo porque la solicitud no tiene un Gmail asignado).`;
        }

        const mensajes: Record<string, string> = {
          ACEPTADA: `✓ Solicitud #${ordenId} confirmada exitosamente. Se asignaron los lugares en el vehículo.${emailAviso}`,
          RECHAZADA: `Solicitud #${ordenId} rechazada.${emailAviso}`,
          PASADO: `Solicitud #${ordenId} marcada como ya realizada.`,
          PENDIENTE: `Solicitud #${ordenId} reestablecida a pendiente.`,
        };
        setAlerta({
          tipo: "ok",
          texto: mensajes[nuevoEstado] || `Solicitud #${ordenId} actualizada.${emailAviso}`,
        });
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al procesar la solicitud." });
      } finally {
        if (nuevoEstado === "ACEPTADA") {
          setProcesandoAceptacionId(null);
        }
      }
    }

    function abrirModalViajeExclusivo(o: OrdenItem) {
      setOrdenParaViajeExclusivo(o);
      setVehiculoExclusivoId(transportes.length > 0 ? transportes[0].id : 1);
      const dLocal = new Date();
      const hoyStr = `${dLocal.getFullYear()}-${String(dLocal.getMonth() + 1).padStart(2, "0")}-${String(dLocal.getDate()).padStart(2, "0")}`;
      const horaActualStr = `${String(dLocal.getHours()).padStart(2, "0")}:${String(dLocal.getMinutes()).padStart(2, "0")}`;

      const fOrden = o.fecha && o.fecha >= hoyStr ? o.fecha : hoyStr;
      setFechaExclusivo(fOrden);

      let salidaSugerida = o.horaSalida || "08:00";
      if (fOrden === hoyStr && salidaSugerida <= horaActualStr) {
        const siguienteH = Math.min(23, dLocal.getHours() + 1);
        salidaSugerida = `${String(siguienteH).padStart(2, "0")}:00`;
      }
      setSalidaExclusivo(salidaSugerida);

      let vueltaSugerida = "13:00";
      if (salidaSugerida && salidaSugerida.includes(":")) {
        const [hh, mm] = salidaSugerida.split(":").map(Number);
        const nuevaH = Math.min(23, (hh || 8) + 4);
        vueltaSugerida = `${String(nuevaH).padStart(2, "0")}:${String(mm || 0).padStart(2, "0")}`;
      }
      setVueltaExclusivo(vueltaSugerida);
      setPartidaExclusivo(o.partida);
      setDestinoExclusivo(o.destino);
      setPublicoEnWebExclusivo(false);
      setInputMapsUrlExclusivo("");
      setErrorMapsExclusivo(null);
      setGuardarEnDireccionesRapidasExclusivo(true);

      // Pre-cargar coordenadas de destino si coinciden con destinos rápidos o institucionales
      const matchDrInicial = direccionesRapidas.find(
        (d) => d.nombre.toLowerCase().trim() === (o.destino || "").toLowerCase().trim()
      );
      if (matchDrInicial) {
        setDestinoCoordExclusivo({ lat: matchDrInicial.lat, lng: matchDrInicial.lng });
        if (matchDrInicial.mapsUrl) setInputMapsUrlExclusivo(matchDrInicial.mapsUrl);
      } else {
        const matchLlegInicial = LLEGADAS_COMUNES.find(
          (l) => l.nombre.toLowerCase().trim() === (o.destino || "").toLowerCase().trim()
        );
        setDestinoCoordExclusivo(matchLlegInicial ? matchLlegInicial.coord : null);
      }
    }

    async function handleAnalizarUrlMapsExclusivo(url: string) {
      if (!url.trim()) return;
      setAnalizandoMapsExclusivo(true);
      setErrorMapsExclusivo(null);

      // 1. Análisis local instantáneo de URLs de Maps o coordenadas escritas
      const parsedLocal = parsearLinkGoogleMaps(url);
      if (parsedLocal.lat != null && parsedLocal.lng != null) {
        setDestinoCoordExclusivo({ lat: Number(parsedLocal.lat), lng: Number(parsedLocal.lng) });
      }
      if (parsedLocal.nombreSugerido && (!destinoExclusivo || destinoExclusivo === ordenParaViajeExclusivo?.destino)) {
        setDestinoExclusivo(parsedLocal.nombreSugerido);
      }

      // 2. Consulta al backend (para expandir URLs cortas tipo maps.app.goo.gl y validar datos)
      try {
        const res = await fetch("/api/admin/direcciones-rapidas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "parse_link", url }),
        });
        const data = await res.json();
        if (res.ok) {
          if (data.nombreSugerido && (!destinoExclusivo || destinoExclusivo === ordenParaViajeExclusivo?.destino)) {
            setDestinoExclusivo(data.nombreSugerido);
          }
          if (data.lat != null && data.lng != null) {
            setDestinoCoordExclusivo({ lat: Number(data.lat), lng: Number(data.lng) });
          }
        } else if (parsedLocal.lat == null || parsedLocal.lng == null) {
          setErrorMapsExclusivo(
            data.error || "No se detectaron coordenadas en el link. Podés ingresar la latitud y longitud manualmente."
          );
        }
      } catch {
        if (parsedLocal.lat == null || parsedLocal.lng == null) {
          setErrorMapsExclusivo(
            "Error al analizar el enlace de Maps. Podés ingresar la latitud y longitud manualmente."
          );
        }
      } finally {
        setAnalizandoMapsExclusivo(false);
      }
    }

    async function handleCrearViajeExclusivo(e: React.FormEvent) {
      e.preventDefault();
      if (!ordenParaViajeExclusivo) return;
      if (!partidaExclusivo.trim() || !destinoExclusivo.trim()) {
        setAlerta({ tipo: "error", texto: "Debe ingresar punto de partida y destino." });
        return;
      }
      if (!salidaExclusivo || !vueltaExclusivo) {
        setAlerta({ tipo: "error", texto: "Debe ingresar horario de salida y regreso." });
        return;
      }

      // Validación estricta: El destino debe tener coordenadas cargadas para el cálculo de ruta
      if (!destinoCoordExclusivo || destinoCoordExclusivo.lat == null || destinoCoordExclusivo.lng == null) {
        setAlerta({
          tipo: "error",
          texto: "Debe buscar el destino en Google Maps y cargar las coordenadas (latitud y longitud) antes de crear el viaje exclusivo.",
        });
        return;
      }

      const dLocal = new Date();
      const hoyStr = `${dLocal.getFullYear()}-${String(dLocal.getMonth() + 1).padStart(2, "0")}-${String(dLocal.getDate()).padStart(2, "0")}`;
      const horaActualStr = `${String(dLocal.getHours()).padStart(2, "0")}:${String(dLocal.getMinutes()).padStart(2, "0")}`;

      if (fechaExclusivo < hoyStr) {
        setAlerta({ tipo: "error", texto: "No se puede programar un viaje exclusivo para una fecha pasada." });
        return;
      }
      if (fechaExclusivo === hoyStr && salidaExclusivo <= horaActualStr) {
        setAlerta({
          tipo: "error",
          texto: `El horario de salida (${salidaExclusivo} hs) ya pasó hoy (hora actual: ${horaActualStr} hs). Seleccione un horario posterior.`,
        });
        return;
      }
      if (vueltaExclusivo <= salidaExclusivo) {
        setAlerta({
          tipo: "error",
          texto: "El horario estimado de regreso debe ser posterior al horario de salida.",
        });
        return;
      }

      setCreandoExclusivo(true);
      setAlerta(null);

      try {
        // 1. Coordenadas cargadas y verificadas
        const coordDestinoExclusivo = destinoCoordExclusivo;

        // 2. Crear el viaje diario exclusivo y vincular directamente la solicitud entrante
        const resViaje = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "crear_viaje",
            transporteId: vehiculoExclusivoId,
            partida: formatearPuntoPartida(partidaExclusivo.trim()),
            destino: destinoExclusivo.trim(),
            partidaLat: CENTRO_ZARATE.lat,
            partidaLng: CENTRO_ZARATE.lng,
            destinoLat: coordDestinoExclusivo ? coordDestinoExclusivo.lat : null,
            destinoLng: coordDestinoExclusivo ? coordDestinoExclusivo.lng : null,
            horaSalida: salidaExclusivo,
            horaVuelta: vueltaExclusivo,
            fecha: fechaExclusivo,
            esExclusivo: true,
            publicoEnWeb: publicoEnWebExclusivo,
            ordenId: ordenParaViajeExclusivo.id,
            pasajeroTitular: {
              nombre: ordenParaViajeExclusivo.nombre,
              dni: ordenParaViajeExclusivo.dni,
              telefono: ordenParaViajeExclusivo.telefono,
              gmail: ordenParaViajeExclusivo.gmail || "",
              usuarioId: ordenParaViajeExclusivo.usuarioId,
              acompanante: ordenParaViajeExclusivo.acompanante,
              motivo: ordenParaViajeExclusivo.motivo,
            },
          }),
        });

        const dataViaje = await resViaje.json();
        if (!resViaje.ok || !dataViaje.viaje) {
          setAlerta({
            tipo: "error",
            texto: dataViaje.error || "No se pudo crear el viaje exclusivo debido a un conflicto de flota o error del servidor.",
          });
          setCreandoExclusivo(false);
          return;
        }

        const tr = obtenerTransporte(vehiculoExclusivoId);
        const notaMail = dataViaje.emailDespachado
          ? " Se envió el correo formal de confirmación con membrete al pasajero solicitante."
          : ordenParaViajeExclusivo.gmail
          ? " (No se pudo conectar con el servidor SMTP para el correo)."
          : "";
        setAlerta({
          tipo: "ok",
          texto: `✓ ¡Viaje exclusivo creado exitosamente en ${tr?.tipo || "vehículo"}! La solicitud de ${ordenParaViajeExclusivo.nombre} fue confirmada y asignada.${notaMail}`,
        });

        // Si el administrador marcó guardar también en Direcciones Rápidas frecuentes
        if (guardarEnDireccionesRapidasExclusivo && destinoCoordExclusivo) {
          fetch("/api/admin/direcciones-rapidas", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "crear_direccion",
              nombre: destinoExclusivo.trim(),
              direccion: ordenParaViajeExclusivo.destino,
              mapsUrl: inputMapsUrlExclusivo.trim() || undefined,
              lat: destinoCoordExclusivo.lat,
              lng: destinoCoordExclusivo.lng,
              categoria: "Hospital / Clínica",
            }),
          })
            .then((r) => r.json())
            .then((d) => {
              if (d.direccionesRapidas) setDireccionesRapidas(d.direccionesRapidas);
            })
            .catch(() => {});
        }

        setOrdenParaViajeExclusivo(null);
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al crear el viaje exclusivo." });
      } finally {
        setCreandoExclusivo(false);
      }
    }

    async function handleReubicarSolicitud(ordenId: number, nuevoViajeId: string, aceptar: boolean = false) {
      setAlerta(null);
      if (aceptar) {
        setProcesandoReubicarId(ordenId);
      }
      try {
        const res = await fetch("/api/admin/viajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reubicar_solicitud",
            ordenId,
            viajeDiarioId: nuevoViajeId,
            aceptar,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setAlerta({ tipo: "error", texto: data.error || "No se pudo reubicar al pasajero." });
          return;
        }
        setAlerta({
          tipo: "ok",
          texto: aceptar
            ? `✓ Solicitud #${ordenId} asignada y confirmada en el viaje exitosamente.`
            : `Solicitud #${ordenId} reubicada correctamente.`,
        });
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al reubicar la solicitud." });
      } finally {
        if (aceptar) {
          setProcesandoReubicarId(null);
        }
      }
    }

    async function handleEliminarSolicitud(ordenId: number) {
      if (
        !confirm(
          `¿Confirma que desea eliminar definitivamente la solicitud #${ordenId}? Esta acción no se puede deshacer.`
        )
      ) {
        return;
      }
      setAlerta(null);
      const res = await fetch("/api/admin/viajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "eliminar_orden",
          ordenId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlerta({
          tipo: "error",
          texto: data.error || "No se pudo eliminar la solicitud.",
        });
        return;
      }
      if (ordenDetallada?.id === ordenId) {
        setOrdenDetallada(null);
      }
      setAlerta({
        tipo: "ok",
        texto: `Solicitud #${ordenId} eliminada de la bandeja.`,
      });
      await cargarPanelAdmin(true);
    }

    async function handleLimpiarBandejaProcesadas() {
      if (
        !confirm(
          "¿Desea limpiar y eliminar de la bandeja todas las solicitudes rechazadas y ya concluidas?"
        )
      ) {
        return;
      }
      setAlerta(null);
      const res = await fetch("/api/admin/viajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "limpiar_ordenes_procesadas",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlerta({
          tipo: "error",
          texto: data.error || "No se pudo limpiar la bandeja.",
        });
        return;
      }
      setAlerta({
        tipo: "ok",
        texto: `Bandeja depurada: se eliminaron ${data.eliminadas} solicitudes procesadas/rechazadas.`,
      });
      await cargarPanelAdmin(true);
    }

    async function handleVaciarSolicitudes(soloSinViaje = false) {
      const msg = soloSinViaje
        ? `¿Confirma que desea vaciar y eliminar todas las solicitudes pendientes sin viaje asignado? Esta acción no se puede deshacer.`
        : `¿Confirma que desea vaciar TODAS las solicitudes de la bandeja? Esta acción eliminará los registros de prueba guardados.`;
      if (!confirm(msg)) {
        return;
      }
      setAlerta(null);
      const res = await fetch("/api/admin/viajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "vaciar_solicitudes",
          soloSinViaje,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlerta({
          tipo: "error",
          texto: data.error || "No se pudieron vaciar las solicitudes.",
        });
        return;
      }
      setOrdenDetallada(null);
      setAlerta({
        tipo: "ok",
        texto: `Se eliminaron ${data.eliminadas} solicitudes de la bandeja.`,
      });
      await cargarPanelAdmin(true);
    }

    // Operaciones CRUD de la flota
    async function handleGuardarTransporte(e: React.FormEvent) {
      e.preventDefault();
      if (!tipoTransporteInput.trim() || capacidadTransporteInput <= 0) {
        setAlerta({ tipo: "error", texto: "Ingrese un tipo y una capacidad válida." });
        return;
      }
      setGuardandoFlota(true);
      setAlerta(null);
      try {
        const endpoint = "/api/admin/viajes";
        const payload = editandoTransporteId
          ? {
            action: "actualizar_transporte",
            id: editandoTransporteId,
            tipo: tipoTransporteInput.trim(),
            matricula: matriculaTransporteInput.trim(),
            lugaresDisp: capacidadTransporteInput,
          }
          : {
            action: "crear_transporte",
            tipo: tipoTransporteInput.trim(),
            matricula: matriculaTransporteInput.trim(),
            lugaresDisp: capacidadTransporteInput,
          };

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setAlerta({ tipo: "error", texto: data.error || "Error al procesar el vehículo." });
          return;
        }
        setTipoTransporteInput("");
        setMatriculaTransporteInput("");
        setCapacidadTransporteInput(4);
        setEditandoTransporteId(null);
        setAlerta({
          tipo: "ok",
          texto: editandoTransporteId
            ? "Vehículo actualizado correctamente."
            : "Nuevo vehículo incorporado a la flota.",
        });
        await cargarPanelAdmin(true);
      } catch {
        setAlerta({ tipo: "error", texto: "Error de conexión al guardar el vehículo." });
      } finally {
        setGuardandoFlota(false);
      }
    }

    async function handleEliminarTransporte(id: number) {
      if (!confirm("¿Confirma que desea eliminar este vehículo de la flota?")) {
        return;
      }
      setAlerta(null);
      const res = await fetch("/api/admin/viajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "eliminar_transporte",
          transporteId: id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAlerta({ tipo: "error", texto: data.error || "No se pudo eliminar el vehículo." });
        return;
      }
      setAlerta({ tipo: "ok", texto: "Vehículo eliminado de la flota." });
      await cargarPanelAdmin(true);
    }

    // Diferenciación de viajes programados (regulares) vs exclusivos (a demanda)
    const viajesRegulares = viajesDiarios.filter((v) => !v.esExclusivo);
    const viajesExclusivos = viajesDiarios.filter((v) => Boolean(v.esExclusivo));

    const viajesDiariosFiltradosPorTipo = viajesDiarios.filter((v) => {
      if (filtroTipoViaje === "programados") return !v.esExclusivo;
      if (filtroTipoViaje === "exclusivos") return Boolean(v.esExclusivo);
      return true;
    });

    // Solicitudes especiales / a demanda (sin viaje asignado aún) para el Módulo 3:
    // Se vacían automáticamente las concluidas, rechazadas o cuyo horario ya partió
    const solicitudesEspeciales = ordenes.filter((o) => {
      if (o.viajeDiarioId && viajesDiarios.some((v) => v.id === o.viajeDiarioId)) {
        return false;
      }
      if (o.estado !== "PENDIENTE") {
        return false;
      }
      const hoyStr = new Date().toISOString().slice(0, 10);
      const f = o.fecha || hoyStr;
      if (f < hoyStr) return false;
      if (f === hoyStr && o.horaSalida) {
        const ahora = new Date();
        const [h, m] = o.horaSalida.split(":").map(Number);
        if (!isNaN(h) && !isNaN(m)) {
          const minSalida = h * 60 + m;
          const minActual = ahora.getHours() * 60 + ahora.getMinutes();
          if (minActual >= minSalida) return false;
        }
      }
      return true;
    });
    const cantSolicitudesEspecialesPend = solicitudesEspeciales.length;

    const ordenesSinViaje = solicitudesEspeciales;

    // Órdenes asignadas a viajes publicados del día para el Módulo 4
    const ordenesConViaje = ordenes.filter((o) => {
      if (!o.viajeDiarioId) return false;
      const viajeAsociado = viajesDiarios.find((v) => v.id === o.viajeDiarioId);
      if (!viajeAsociado) return false;
      if (o.estado === "PASADO") return false;
      return true;
    });
    const cantPendientesConViaje = ordenesConViaje.filter(
      (o) => o.estado === "PENDIENTE"
    ).length;

    const cantPendientes = ordenes.filter((o) => o.estado === "PENDIENTE").length;

    // Filtrado de viajes concluidos por fecha y por salida/destino
    const viajesRealizadosFiltrados = viajesRealizados.filter((vr) => {
      const q = busquedaHistorial.trim().toLowerCase();
      const cumpleTexto =
        !q ||
        vr.partida.toLowerCase().includes(q) ||
        vr.destino.toLowerCase().includes(q) ||
        (vr.transporteTipo && vr.transporteTipo.toLowerCase().includes(q)) ||
        String(vr.id).includes(q);

      const cumpleFecha =
        !fechaFiltroHistorial ||
        (vr.fechaRealizacion && vr.fechaRealizacion.includes(fechaFiltroHistorial));

      return cumpleTexto && cumpleFecha;
    });

    const ELEMENTOS_POR_PAGINA = 10;
    const totalPaginasHistorial = Math.max(
      1,
      Math.ceil(viajesRealizadosFiltrados.length / ELEMENTOS_POR_PAGINA)
    );
    const paginaActualHistorial = Math.min(paginaHistorial, totalPaginasHistorial);
    const inicioHistorialIdx = (paginaActualHistorial - 1) * ELEMENTOS_POR_PAGINA;
    const viajesRealizadosPaginados = viajesRealizadosFiltrados.slice(
      inicioHistorialIdx,
      inicioHistorialIdx + ELEMENTOS_POR_PAGINA
    );

    const renderTarjetaViajeModulo2 = (v: ViajeDiarioItem, idx: number) => {
      const tr = obtenerTransporte(v.transporteId);
      const todasSolicitudes = obtenerSolicitudesDeViaje(v.id);
      const aprobados = obtenerAprobadosDeViaje(v.id);
      const capacidad = tr ? tr.lugaresDisp : 4;
      const ocupados = aprobados.reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
      const libres = Math.max(0, capacidad - ocupados);
      const estaCompleto = libres === 0;
      const esRojo = libres <= 1;
      const esAmarillo = libres === 2;
      const esExclusivo = Boolean(v.esExclusivo);
      const esPublicoWeb = Boolean(v.publicoEnWeb);
      const pasajeroTitularExclusivo = esExclusivo && todasSolicitudes.length > 0 ? todasSolicitudes[0] : null;
      const estaAnimando = viajeAnimandoId === v.id;

      return (
        <div
          key={v.id}
          id={`viaje-tarjeta-${v.id}`}
          className={estaAnimando ? "anim-trip-complete" : "interactive-card"}
          style={{
            width: "100%",
            borderTop: estaAnimando
              ? "2px solid #16a34a"
              : esRojo
              ? "1px solid #fca5a5"
              : esAmarillo
              ? "1px solid #fde047"
              : "1px solid #e2e8f0",
            borderRight: estaAnimando
              ? "2px solid #16a34a"
              : esRojo
              ? "1px solid #fca5a5"
              : esAmarillo
              ? "1px solid #fde047"
              : "1px solid #e2e8f0",
            borderBottom: estaAnimando
              ? "2px solid #16a34a"
              : esRojo
              ? "1px solid #fca5a5"
              : esAmarillo
              ? "1px solid #fde047"
              : "1px solid #e2e8f0",
            borderLeft: esExclusivo ? "4px solid #7e22ce" : "4px solid #16a34a",
            borderRadius: 10,
            padding: "14px 18px",
            background: estaAnimando ? "#f0fdf4" : "#ffffff",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 14,
            boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {/* Badge o información en línea */}
          {estaAnimando && (
            <div
              style={{
                width: "100%",
                padding: "10px 14px",
                background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
                borderRadius: 10,
                border: "1px solid #86efac",
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 4,
              }}
            >
              <span
                className="anim-check-pop"
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: "50%",
                  background: "#16a34a",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 15,
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                ✓
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: "#166534" }}>
                Viaje concluido. Guardando en historial...
              </span>
            </div>
          )}

          {/* Bloque 1: Vehículo, Modalidad, Estado y Recorrido */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 260, flex: "1 1 260px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              {esExclusivo && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    padding: "3px 9px",
                    borderRadius: 7,
                    fontSize: 11,
                    fontWeight: 800,
                    background: "#f3e8ff",
                    color: "#6b21a8",
                    border: "1.5px solid #c084fc",
                    letterSpacing: "0.4px",
                  }}
                >
                  <IconStar size={12} color="#6b21a8" />
                  <span>EXCLUSIVO</span>
                </span>
              )}

              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "3px 8px 3px 4px",
                  borderRadius: 8,
                  background: "#f1f5f9",
                  border: "1px solid #cbd5e1",
                }}
              >
                <span
                  style={{
                    background: "#0f172a",
                    color: "#ffffff",
                    padding: "2px 6px",
                    borderRadius: 5,
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: "0.4px",
                  }}
                >
                  #{idx + 1}
                </span>
                <span
                  style={{
                    color: "#334155",
                    fontSize: 12,
                    fontWeight: 700,
                    textTransform: "capitalize",
                  }}
                >
                  {tr ? tr.tipo : "Vehículo"}
                </span>
              </div>

              <span
                style={{
                  padding: "3px 8px",
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 800,
                  background: "#f1f5f9",
                  color: "#1e293b",
                  border: "1px solid #cbd5e1",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <IconCalendar size={12} color="#475569" />
                <span>{v.fecha || new Date().toISOString().slice(0, 10)}</span>
              </span>

              {esExclusivo && (
                esPublicoWeb ? (
                  <span
                    style={{
                      padding: "3px 8px",
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 800,
                      background: "#ecfeff",
                      color: "#0891b2",
                      border: "1px solid #a5f3fc",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                    title="Publicado en el portal /viajes: los clientes pueden ver y reservar cupos remanentes"
                  >
                    <IconEye size={12} color="#0891b2" />
                    <span>Público en Web</span>
                  </span>
                ) : (
                  <span
                    style={{
                      padding: "3px 8px",
                      borderRadius: 6,
                      fontSize: 11,
                      fontWeight: 800,
                      background: "#fef3c7",
                      color: "#92400e",
                      border: "1px solid #fde68a",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                    title="Privado: oculto de /viajes para el público general"
                  >
                    <IconLock size={12} color="#92400e" />
                    <span>Privado</span>
                  </span>
                )
              )}
            </div>

            <div style={{ fontWeight: 800, fontSize: 16, color: "#0f172a" }}>
              {v.partida} <span style={{ color: "#94a3b8", fontWeight: 400 }}>→</span> {v.destino}
            </div>

            {/* Subtítulo aclaratorio de modalidad */}
            {esExclusivo ? (
              <div style={{ fontSize: 12, color: "#7e22ce", fontWeight: 600, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                <span>Servicio exclusivo a demanda</span>
                {pasajeroTitularExclusivo && (
                  <span style={{ background: "#f3e8ff", color: "#6b21a8", padding: "1px 7px", borderRadius: 4, fontWeight: 700, fontSize: 11, display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <IconUser size={11} color="#6b21a8" />
                    <span>{pasajeroTitularExclusivo.nombre} (DNI {pasajeroTitularExclusivo.dni})</span>
                  </span>
                )}
              </div>
            ) : (
              <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 2 }}>
                Cronograma regular abierto
              </div>
            )}
          </div>

          {/* Bloque 2: HORARIOS */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "8px 14px",
              borderRadius: 10,
              background: "#f8fafc",
              border: "1.5px solid #e2e8f0",
              flexShrink: 0,
            }}
          >
            <div style={{ textAlign: "center", paddingRight: 10, borderRight: "1.5px solid #e2e8f0" }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: "#64748b", textTransform: "uppercase", display: "block", letterSpacing: "0.5px" }}>
                Salida
              </span>
              <strong style={{ fontSize: 16, color: "#0f172a", fontWeight: 800 }}>
                {v.horaSalida} <span style={{ fontSize: 11, fontWeight: 600, color: "#64748b" }}>hs</span>
              </strong>
            </div>

            <div style={{ textAlign: "center", paddingLeft: 2 }}>
              <span style={{ fontSize: 10, fontWeight: 800, color: "#64748b", textTransform: "uppercase", display: "block", letterSpacing: "0.5px" }}>
                Regreso
              </span>
              <strong style={{ fontSize: 16, color: "#0f172a", fontWeight: 800 }}>
                {v.horaVuelta} <span style={{ fontSize: 11, fontWeight: 600, color: "#64748b" }}>hs</span>
              </strong>
            </div>
          </div>

          {/* Bloque 3: OCUPACIÓN */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 5,
              padding: "8px 14px",
              borderRadius: 10,
              background: estaCompleto ? "#fee2e2" : "#f0fdf4",
              border: `1.5px solid ${estaCompleto ? "#fca5a5" : "#bbf7d0"}`,
              minWidth: 190,
              flex: "1 1 190px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: estaCompleto ? "#991b1b" : "#166534", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Ocupación
              </span>
              <strong style={{ fontSize: 14, color: estaCompleto ? "#991b1b" : "#166534", fontWeight: 800 }}>
                {ocupados} / {capacidad} <span style={{ fontSize: 11, fontWeight: 600 }}>asientos</span>
              </strong>
            </div>

            <div
              style={{
                width: "100%",
                height: 6,
                borderRadius: 999,
                background: estaCompleto ? "#fca5a5" : "#dcfce7",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${Math.min(100, (ocupados / capacidad) * 100)}%`,
                  height: "100%",
                  background: estaCompleto ? "#dc2626" : "#16a34a",
                  borderRadius: 999,
                  transition: "width 0.3s ease",
                }}
              />
            </div>

            <div style={{ fontSize: 11, color: estaCompleto ? "#991b1b" : "#166534", display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
              <span>{libres === 0 ? "Completo" : `${libres} libres`}</span>
              <span>{todasSolicitudes.length} sol. ({aprobados.length} aprob.)</span>
            </div>
          </div>

          {/* Bloque 4: Botones de Acción */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
              justifyContent: "flex-end",
            }}
          >
            {/* BOTÓN OJITO PARA VER PASAJEROS DE ESTE VIAJE DE HOY */}
            <button
              type="button"
              onClick={() => setViajePasajerosModal(v)}
              title="Ver pasajeros asignados a este viaje"
              style={{
                padding: "8px 13px",
                borderRadius: 8,
                border: "1.5px solid #0284c7",
                background: "#f0f9ff",
                color: "#0369a1",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                whiteSpace: "nowrap",
                transition: "all 0.18s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#e0f2fe";
                e.currentTarget.style.borderColor = "#0369a1";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#f0f9ff";
                e.currentTarget.style.borderColor = "#0284c7";
              }}
            >
              <IconEye size={15} color="#0369a1" />
              <span>Ver Pasajeros ({aprobados.length})</span>
            </button>

            <button
              type="button"
              onClick={() => abrirModalInscripcion(v)}
              title="Inscribir a un afiliado o pasajero manualmente a este viaje"
              style={{
                padding: "8px 13px",
                borderRadius: 8,
                border: "1.5px solid #16a34a",
                background: "#f0fdf4",
                color: "#166534",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                whiteSpace: "nowrap",
                transition: "all 0.18s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#dcfce7";
                e.currentTarget.style.borderColor = "#15803d";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "#f0fdf4";
                e.currentTarget.style.borderColor = "#16a34a";
              }}
            >
              <IconUserPlus size={15} color="#166534" />
              <span>+ Inscribir Pasajero</span>
            </button>

            {esExclusivo && (
              <button
                type="button"
                onClick={() => handleTogglePublicoWeb(v.id)}
                title={
                  esPublicoWeb
                    ? "Hacer privado: ocultar de la página /viajes"
                    : "Publicar en /viajes: abrir cupos remanentes para reservas"
                }
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  border: esPublicoWeb ? "1.5px solid #06b6d4" : "1.5px solid #f59e0b",
                  background: esPublicoWeb ? "#ecfeff" : "#fffbeb",
                  color: esPublicoWeb ? "#0e7490" : "#b45309",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  whiteSpace: "nowrap",
                }}
              >
                {esPublicoWeb ? <IconEye size={13} color="#0e7490" /> : <IconLock size={13} color="#b45309" />}
                <span>{esPublicoWeb ? "Público en Web" : "Privado"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setViajeAConcluir(v)}
              disabled={viajeAnimandoId === v.id}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "none",
                background: viajeAnimandoId === v.id ? "#94a3b8" : "#166534",
                color: "#ffffff",
                fontSize: 12,
                fontWeight: 700,
                cursor: viajeAnimandoId === v.id ? "not-allowed" : "pointer",
                whiteSpace: "nowrap",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <IconCheck size={14} color="#ffffff" />
              <span>{viajeAnimandoId === v.id ? "Concluyendo..." : "Finalizar viaje"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (confirm(`¿Confirma eliminar el viaje ${v.partida} a ${v.destino}?`)) {
                  handleEliminarViaje(v);
                }
              }}
              style={{
                padding: "8px 10px",
                borderRadius: 8,
                border: "1px solid #fecaca",
                background: "#fff5f5",
                color: "#dc2626",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              title="Eliminar viaje"
            >
              <IconTrash size={14} color="#dc2626" />
            </button>
          </div>
        </div>
      );
    };

    return (
      <main style={{ width: "100%", minHeight: "calc(100vh - 72px)", background: panelAreaAdmin === null ? "#eff4f0" : "#ffffff", boxSizing: "border-box" }}>
        {panelAreaAdmin === null ? (
          <SelectorAreaGrande
            titulo="Panel de Administración"
            subtitulo="Seleccioná primero qué área querés administrar."
            incluirSedes
            onSelect={(area) => setPanelAreaAdmin(area)}
            contadores={{
              traslados: ordenes.length,
            }}
            descripciones={{
              traslados: "Gestioná vehículos, viajes diarios, hojas de ruta y solicitudes de traslado.",
              turnos: "Revisá las órdenes médicas enviadas y aprobá o rechazá los turnos médicos.",
              bancoOrtopedico: "Administrá préstamos ortopédicos, stock en vivo, vencimientos, devoluciones y comprobantes.",
              sepelio: "Coordinación y administración de gestiones del Servicio de Sepelio.",
              sedes: "Cargá direcciones y galería de fotos del lugar para cada área médica.",
            }}
          />
        ) : (
        <>
        {/* BARRA SUPERIOR PARA VOLVER O CAMBIAR DE ÁREA ADMINISTRATIVA */}
        <div
          style={{
            width: "100%",
            background: "#f4f7f5",
            borderBottom: "1px solid #dce6df",
            padding: "12px 18px",
          }}
        >
          <div
            style={{
              maxWidth: 1240,
              margin: "0 auto",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <button
              type="button"
              onClick={() => setPanelAreaAdmin(null)}
              style={{
                padding: "7px 14px",
                borderRadius: 999,
                border: "1px solid #cbd5e1",
                background: "#ffffff",
                color: "#1e293b",
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              ← Cambiar de panel
            </button>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {[
                { key: "TRASLADOS" as const, label: "Traslados", accent: "#3679A8" },
                { key: "TURNOS" as const, label: "Turnos Médicos", accent: "#4C738F" },
                { key: "BANCO_ORTOPEDICO" as const, label: "Banco Ortopédico", accent: "#596A83" },
                { key: "SEDES" as const, label: "Sedes y Fotos", accent: "#4B7A6E" },
                { key: "SEPELIO" as const, label: "Sepelio", accent: "#626B79" },
              ].map((tab) => {
                const active = panelAreaAdmin === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPanelAreaAdmin(tab.key)}
                    style={{
                      padding: "8px 18px",
                      borderRadius: 999,
                      border: active ? `1.5px solid ${tab.accent}` : "1px solid #cbd5e1",
                      background: active ? tab.accent : "#ffffff",
                      color: active ? "#ffffff" : "#1e293b",
                      fontWeight: 800,
                      fontSize: 13.5,
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {panelAreaAdmin === "TURNOS" && (
          <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 18px 64px" }}>
            <AdminTurnosMedicos />
          </div>
        )}

        {panelAreaAdmin === "BANCO_ORTOPEDICO" && (
          <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 18px 64px" }}>
            <AdminBancoOrtopedico />
          </div>
        )}

        {panelAreaAdmin === "SEDES" && (
          <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 18px 64px" }}>
            <AdminAreasMedicas />
          </div>
        )}

        {panelAreaAdmin === "SEPELIO" && (
          <div style={{ maxWidth: 960, margin: "0 auto", padding: "28px 18px 64px" }}>
            <div
              style={{
                background: "#ffffff",
                borderRadius: 20,
                border: "1px solid #D3D6DC",
                padding: "28px 24px",
                boxShadow: "0 10px 26px rgba(15, 23, 42, 0.05)",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  padding: "4px 12px",
                  borderRadius: 999,
                  background: "#EFF0F2",
                  color: "#575D67",
                  fontSize: 11.5,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  marginBottom: 10,
                }}
              >
                Servicio de Sepelio
              </span>
              <h2 style={{ margin: "0 0 8px", fontSize: 22, fontWeight: 800, color: "#2F343C" }}>
                Panel de Administración · Sepelio
              </h2>
              <p style={{ margin: 0, fontSize: 14.5, color: "#475569", lineHeight: 1.6 }}>
                Espacio reservado para la coordinación, seguimiento y documentación de solicitudes del
                Servicio de Sepelio. Cuando habilitemos el formulario de sepelio, todas las gestiones
                aparecerán organizadas aquí.
              </p>
            </div>
          </div>
        )}

        {panelAreaAdmin === "TRASLADOS" && (
          <>

        {/* MODAL DE CONFIRMACIÓN PARA MARCAR VIAJE COMO REALIZADO */}
        {viajeAConcluir && (() => {
          const tr = obtenerTransporte(viajeAConcluir.transporteId);
          const aprobados = obtenerAprobadosDeViaje(viajeAConcluir.id);
          const pendientes = obtenerSolicitudesDeViaje(viajeAConcluir.id).filter(
            (o) => o.estado === "PENDIENTE"
          );

          return (
            <div
              className="modal-backdrop"
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 2250,
                background: "rgba(15, 23, 42, 0.65)",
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
                  maxWidth: 520,
                  background: "#ffffff",
                  borderRadius: 16,
                  border: "1.5px solid #cbd5e1",
                  padding: 24,
                  boxShadow: "0 20px 45px rgba(0,0,0,0.25)",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: 18, color: "#166534", fontWeight: 800 }}>
                    Marcar Viaje como Realizado
                  </h3>
                  <button
                    type="button"
                    onClick={() => setViajeAConcluir(null)}
                    className="btn-close-red"
                    aria-label="Cerrar ventana"
                    title="Cerrar"
                    style={{ width: 32, height: 32, fontSize: 15 }}
                  >
                    ✕
                  </button>
                </div>

                <div
                  style={{
                    padding: "12px 14px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 12,
                    marginBottom: 16,
                  }}
                >
                  <strong style={{ fontSize: 14, color: "#0f172a", display: "block" }}>
                    {tr?.tipo ?? "Vehículo"}: {viajeAConcluir.partida} → {viajeAConcluir.destino}
                  </strong>
                  <span style={{ fontSize: 12, color: "#64748b" }}>
                    Salida: {viajeAConcluir.horaSalida} hs · Regreso: {viajeAConcluir.horaVuelta} hs
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      background: "#f0fdf4",
                      borderRadius: 10,
                      border: "1px solid #bbf7d0",
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 13, color: "#166534", display: "block" }}>
                        Pasajeros confirmados que se archivarán:
                      </strong>
                      <span style={{ fontSize: 12, color: "#15803d" }}>
                        Se registran en el historial y se eliminan sus fotos de la base de datos
                      </span>
                    </div>
                    <span
                      style={{
                        padding: "4px 10px",
                        background: "#166534",
                        color: "#ffffff",
                        borderRadius: 999,
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      {aprobados.length}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 14px",
                      background: pendientes.length > 0 ? "#fef2f2" : "#f8fafc",
                      borderRadius: 10,
                      border: pendientes.length > 0 ? "1px solid #fecaca" : "1px solid #e2e8f0",
                    }}
                  >
                    <div>
                      <strong
                        style={{
                          fontSize: 13,
                          color: pendientes.length > 0 ? "#991b1b" : "#475569",
                          display: "block",
                        }}
                      >
                        Solicitudes pendientes que se descartarán:
                      </strong>
                      <span
                        style={{
                          fontSize: 12,
                          color: pendientes.length > 0 ? "#b91c1c" : "#64748b",
                        }}
                      >
                        {pendientes.length > 0
                          ? "Quedarán automáticamente en estado Rechazada"
                          : "No hay solicitudes pendientes"}
                      </span>
                    </div>
                    <span
                      style={{
                        padding: "4px 10px",
                        background: pendientes.length > 0 ? "#dc2626" : "#cbd5e1",
                        color: "#ffffff",
                        borderRadius: 999,
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      {pendientes.length}
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setViajeAConcluir(null)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 10,
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#475569",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => ejecutarConcluirViaje(viajeAConcluir)}
                    style={{
                      padding: "9px 18px",
                      borderRadius: 10,
                      border: "none",
                      background: "#166534",
                      color: "#ffffff",
                      fontWeight: 800,
                      fontSize: 13,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    ✓ Confirmar y Finalizar Viaje
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MODAL DE CONFIRMACIÓN DE RECHAZO (FORMAL, SIN EMOJIS) */}
        {ordenARechazar && (
          <div
            className="modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2200,
              background: "rgba(15, 23, 42, 0.65)",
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
                maxWidth: 480,
                background: "#ffffff",
                borderRadius: 16,
                border: "1.5px solid #cbd5e1",
                padding: 24,
                boxShadow: "0 20px 45px rgba(0,0,0,0.25)",
                position: "relative",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <h3 style={{ margin: 0, fontSize: 18, color: "#991b1b" }}>
                  Confirmación de Rechazo
                </h3>
                <button
                  type="button"
                  onClick={() => setOrdenARechazar(null)}
                  className="btn-close-red"
                  aria-label="Cerrar ventana"
                  title="Cerrar"
                  style={{ width: 32, height: 32, fontSize: 15 }}
                >
                  ✕
                </button>
              </div>
              <p style={{ margin: "0 0 12px", fontSize: 14, color: "#334155", lineHeight: 1.5 }}>
                Indique el motivo por el cual rechaza la solicitud <strong>#{ordenARechazar.id}</strong> del cliente{" "}
                <strong>{ordenARechazar.nombre}</strong> (DNI {ordenARechazar.dni})
                {ordenARechazar.gmail ? (
                  <> · Gmail: <strong>{ordenARechazar.gmail}</strong></>
                ) : null}
                .
              </p>

              {/* Campo editable de Gmail de destino */}
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#0f172a",
                    marginBottom: 6,
                  }}
                >
                  Gmail de notificación del pasajero:
                </label>
                <input
                  type="email"
                  value={emailDestinoRechazo}
                  onChange={(e) => setEmailDestinoRechazo(e.target.value)}
                  placeholder="ejemplo@gmail.com"
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: 10,
                    border: "1.5px solid #cbd5e1",
                    fontSize: 13,
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
                {!emailDestinoRechazo && (
                  <span style={{ fontSize: 11, color: "#dc2626", marginTop: 4, display: "block" }}>
                    * Ingrese el Gmail del pasajero para que el sistema pueda despacharle la notificación.
                  </span>
                )}
              </div>

              {/* Botones de sugerencias de motivos frecuentes */}
              <div style={{ marginBottom: 12 }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: "#64748b",
                    textTransform: "uppercase",
                    display: "block",
                    marginBottom: 6,
                    letterSpacing: "0.5px",
                  }}
                >
                  Motivos frecuentes (haga clic para autocompletar):
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {[
                    "Sin cupo disponible en el vehículo",
                    "Documentación o certificado médico ilegible",
                    "Horario solicitado no compatible",
                    "Fuera de radio de cobertura de traslados",
                  ].map((motivoSugerido) => (
                    <button
                      key={motivoSugerido}
                      type="button"
                      onClick={() => setMotivoRechazoInput(motivoSugerido)}
                      style={{
                        padding: "4px 10px",
                        borderRadius: 999,
                        border:
                          motivoRechazoInput === motivoSugerido
                            ? "1.5px solid #dc2626"
                            : "1px solid #cbd5e1",
                        background:
                          motivoRechazoInput === motivoSugerido ? "#fef2f2" : "#f8fafc",
                        color:
                          motivoRechazoInput === motivoSugerido ? "#991b1b" : "#475569",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {motivoSugerido}
                    </button>
                  ))}
                </div>
              </div>

              {/* Campo de texto obligatorio para el motivo */}
              <div style={{ marginBottom: 16 }}>
                <label
                  style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 700,
                    color: "#0f172a",
                    marginBottom: 6,
                  }}
                >
                  Motivo del rechazo (obligatorio, se notificará por Gmail al pasajero):
                </label>
                <textarea
                  required
                  rows={3}
                  value={motivoRechazoInput}
                  onChange={(e) => setMotivoRechazoInput(e.target.value)}
                  placeholder="Escriba aquí la razón del rechazo para notificar al pasajero..."
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1.5px solid #cbd5e1",
                    fontSize: 13,
                    fontFamily: "inherit",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div
                style={{
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: 10,
                  padding: "10px 14px",
                  fontSize: 12,
                  color: "#991b1b",
                  marginBottom: 20,
                  lineHeight: 1.4,
                }}
              >
                Esta acción marcará el turno como rechazado y enviará automáticamente un correo formal con este motivo al Gmail registrado del pasajero.
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    setOrdenARechazar(null);
                    setMotivoRechazoInput("");
                  }}
                  style={{
                    padding: "9px 16px",
                    borderRadius: 10,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    color: "#475569",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={procesandoRechazo || !motivoRechazoInput.trim()}
                  onClick={async () => {
                    if (!motivoRechazoInput.trim()) {
                      alert("Por favor ingrese el motivo del rechazo para notificar al pasajero.");
                      return;
                    }
                    const id = ordenARechazar.id;
                    const motivo = motivoRechazoInput.trim();
                    const gmailEnvio = emailDestinoRechazo.trim();
                    setProcesandoRechazo(true);
                    await handleCambiarEstadoSolicitud(id, "RECHAZADA", motivo, gmailEnvio);
                    setProcesandoRechazo(false);
                    setOrdenARechazar(null);
                    setMotivoRechazoInput("");
                    setEmailDestinoRechazo("");
                    if (ordenDetallada?.id === id) {
                      setOrdenDetallada(null);
                    }
                  }}
                  style={{
                    padding: "9px 18px",
                    borderRadius: 10,
                    border: "none",
                    background:
                      !motivoRechazoInput.trim() || procesandoRechazo ? "#94a3b8" : "#dc2626",
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor:
                      !motivoRechazoInput.trim() || procesandoRechazo
                        ? "not-allowed"
                        : "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {procesandoRechazo ? "Enviando notificación..." : "Confirmar rechazo y Enviar Gmail"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: CREAR VIAJE EXCLUSIVO PARA SOLICITUD A DEMANDA */}
        {ordenParaViajeExclusivo && (
          <div
            className="modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2200,
              background: "rgba(15, 23, 42, 0.65)",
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
                maxWidth: 620,
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: 20,
                border: "2px solid #166534",
                padding: "26px 24px",
                boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: 16,
                  paddingBottom: 12,
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "3px 10px",
                      borderRadius: 999,
                      background: "#dcfce7",
                      color: "#166534",
                      fontSize: 11,
                      fontWeight: 800,
                      marginBottom: 6,
                    }}
                  >
                    CREAR VIAJE EXCLUSIVO · SOLICITUD #{ordenParaViajeExclusivo.id}
                  </span>
                  <h3 style={{ margin: 0, fontSize: 20, color: "#0f172a", fontWeight: 800 }}>
                    Crear Viaje Exclusivo
                  </h3>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
                    Se publicará un nuevo viaje en la flota asignando automáticamente a este pasajero.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOrdenParaViajeExclusivo(null)}
                  className="btn-close-red"
                  aria-label="Cerrar ventana"
                  title="Cerrar"
                >
                  ✕
                </button>
              </div>

              {/* Ficha rápida del pasajero solicitante */}
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: 12,
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  marginBottom: 18,
                  fontSize: 13,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Pasajero:</span>
                  <strong style={{ color: "#0f172a" }}>
                    {ordenParaViajeExclusivo.nombre} (DNI {ordenParaViajeExclusivo.dni})
                  </strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Servicio / Motivo:</span>
                  <strong style={{ color: "#166534" }}>{ordenParaViajeExclusivo.motivo}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Lugares requeridos:</span>
                  <strong style={{ color: ordenParaViajeExclusivo.acompanante ? "#166534" : "#0f172a" }}>
                    {ordenParaViajeExclusivo.acompanante
                      ? "2 Lugares (con acompañante)"
                      : "1 Lugar (individual)"}
                  </strong>
                </div>
                {ordenParaViajeExclusivo.gmail && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#64748b" }}>Correo de notificación:</span>
                    <strong style={{ color: "#2563eb" }}>{ordenParaViajeExclusivo.gmail}</strong>
                  </div>
                )}
              </div>

              <form onSubmit={handleCrearViajeExclusivo} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="form-field" style={{ margin: 0 }}>
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Vehículo de la Flota a Asignar
                  </label>
                  <select
                    className="form-input"
                    value={vehiculoExclusivoId}
                    onChange={(e) => setVehiculoExclusivoId(Number(e.target.value))}
                    required
                  >
                    {transportes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.tipo} ({t.lugaresDisp} asientos disponibles)
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>
                      Fecha del Viaje
                    </label>
                    <input
                      type="date"
                      className="form-input"
                      value={fechaExclusivo}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setFechaExclusivo(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>
                      Punto de Partida
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      value={partidaExclusivo}
                      onChange={(e) => setPartidaExclusivo(e.target.value)}
                      placeholder="Ej: Plaza Mitre, Zárate"
                      required
                    />
                  </div>
                </div>

                {/* SECCIÓN OBLIGATORIA: GEOLOCALIZACIÓN Y CARGA DE COORDENADAS DE DESTINO (GOOGLE MAPS) */}
                <div
                  style={{
                    padding: "16px",
                    borderRadius: 14,
                    background: "#faf5ff",
                    border: "2px solid #c084fc",
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                  }}
                >
                  {/* Ficha del destino solicitado por el pasajero con botón directo a Google Maps */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      paddingBottom: 10,
                      borderBottom: "1px solid #e9d5ff",
                    }}
                  >
                    <div>
                      <span style={{ fontSize: 11, fontWeight: 800, color: "#7e22ce", textTransform: "uppercase" }}>
                        Destino indicado por el usuario:
                      </span>
                      <strong style={{ display: "block", fontSize: 15, color: "#0f172a", marginTop: 2 }}>
                        📍 {ordenParaViajeExclusivo.destino}
                      </strong>
                    </div>

                    {/* BOTÓN OBLIGATORIO PARA BUSCAR EN GOOGLE MAPS */}
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ordenParaViajeExclusivo.destino)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: "7px 14px",
                        borderRadius: 8,
                        background: "#0284c7",
                        color: "#ffffff",
                        fontSize: 12.5,
                        fontWeight: 800,
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        boxShadow: "0 2px 6px rgba(2, 132, 199, 0.25)",
                      }}
                      title="Abrir Google Maps para buscar este destino y copiar su enlace o coordenadas"
                    >
                      <span>🔍 Buscar en Google Maps ↗</span>
                    </a>
                  </div>

                  {/* Campo de nombre del destino oficial a registrar */}
                  <div className="form-field" style={{ margin: 0, position: "relative" }}>
                    <label className="form-label" style={{ fontWeight: 700, color: "#4c1d95" }}>
                      Nombre del Punto de Llegada / Destino *
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      value={destinoExclusivo}
                      onChange={(e) => setDestinoExclusivo(e.target.value)}
                      onFocus={() => setMostrarDropdownDestinoExclusivo(true)}
                      onClick={() => setMostrarDropdownDestinoExclusivo(true)}
                      onBlur={() => setTimeout(() => setMostrarDropdownDestinoExclusivo(false), 250)}
                      placeholder="Ej: Hospital Garrahan / Sanatorio Güemes / Clínica Privada"
                      required
                      autoComplete="off"
                      style={{ background: "#ffffff" }}
                    />

                    {mostrarDropdownDestinoExclusivo && (
                      <div
                        style={{
                          position: "absolute",
                          top: "100%",
                          left: 0,
                          right: 0,
                          zIndex: 60,
                          background: "#ffffff",
                          border: "1.5px solid #7e22ce",
                          borderRadius: 12,
                          boxShadow: "0 14px 35px rgba(0,0,0,0.18)",
                          marginTop: 4,
                          maxHeight: 220,
                          overflowY: "auto",
                          padding: "6px 0",
                        }}
                      >
                        <div
                          style={{
                            padding: "6px 14px",
                            fontSize: 11,
                            fontWeight: 800,
                            color: "#7e22ce",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                            background: "#faf5ff",
                            borderBottom: "1px solid #f3e8ff",
                          }}
                        >
                          Destinos frecuentes guardados ({direccionesRapidas.length})
                        </div>
                        {direccionesRapidas.map((dr) => (
                          <div
                            key={`dr_excl_${dr.id}`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setDestinoExclusivo(dr.nombre);
                              setDestinoCoordExclusivo({ lat: dr.lat, lng: dr.lng });
                              if (dr.mapsUrl) setInputMapsUrlExclusivo(dr.mapsUrl);
                              setMostrarDropdownDestinoExclusivo(false);
                            }}
                            style={{
                              padding: "8px 14px",
                              cursor: "pointer",
                              borderBottom: "1px solid #f1f5f9",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "#faf5ff")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = "#ffffff")}
                          >
                            <div>
                              <strong style={{ fontSize: 13, color: "#0f172a" }}>{dr.nombre}</strong>
                              <span style={{ fontSize: 11, color: "#64748b", display: "block" }}>
                                {dr.direccion || "Destino con coordenadas directas"}
                              </span>
                            </div>
                            <span style={{ fontSize: 11, color: "#7e22ce", fontWeight: 800 }}>Elegir ↵</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* CARGA POR LINK DE GOOGLE MAPS */}
                  <div>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#4c1d95", marginBottom: 4 }}>
                      Pegar Link de Google Maps (o coordenadas):
                    </label>
                    <div style={{ display: "flex", gap: 8 }}>
                      <input
                        type="text"
                        value={inputMapsUrlExclusivo}
                        onChange={(e) => setInputMapsUrlExclusivo(e.target.value)}
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData("text");
                          if (pasted) {
                            setTimeout(() => handleAnalizarUrlMapsExclusivo(pasted), 100);
                          }
                        }}
                        placeholder="https://maps.app.goo.gl/... o https://www.google.com/maps/place/..."
                        style={{
                          flex: 1,
                          padding: "9px 12px",
                          borderRadius: 8,
                          border: "1.5px solid #cbd5e1",
                          fontSize: 13,
                          outline: "none",
                          background: "#ffffff",
                        }}
                      />
                      <button
                        type="button"
                        disabled={analizandoMapsExclusivo || !inputMapsUrlExclusivo.trim()}
                        onClick={() => handleAnalizarUrlMapsExclusivo(inputMapsUrlExclusivo)}
                        style={{
                          padding: "9px 15px",
                          fontSize: 12.5,
                          fontWeight: 800,
                          borderRadius: 8,
                          background: "#7e22ce",
                          color: "#ffffff",
                          border: "none",
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {analizandoMapsExclusivo ? "Analizando..." : "🔍 Analizar Link"}
                      </button>
                    </div>
                    {errorMapsExclusivo && (
                      <div style={{ fontSize: 11.5, color: "#b91c1c", fontWeight: 600, marginTop: 4 }}>
                        ⚠️ {errorMapsExclusivo}
                      </div>
                    )}
                  </div>

                  {/* ENTRADA MANUAL DE COORDENADAS (LATITUD Y LONGITUD) */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 3 }}>
                        Latitud GPS *
                      </label>
                      <input
                        type="number"
                        step="any"
                        placeholder="Ej: -34.103600"
                        value={destinoCoordExclusivo?.lat ?? ""}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val)) {
                            setDestinoCoordExclusivo((prev) => ({ lat: val, lng: prev?.lng ?? -59.02 }));
                          }
                        }}
                        required
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: 8,
                          border: destinoCoordExclusivo?.lat != null ? "1.5px solid #16a34a" : "1.5px solid #cbd5e1",
                          fontSize: 12.5,
                          fontWeight: 600,
                          background: "#ffffff",
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: "#475569", marginBottom: 3 }}>
                        Longitud GPS *
                      </label>
                      <input
                        type="number"
                        step="any"
                        placeholder="Ej: -59.019500"
                        value={destinoCoordExclusivo?.lng ?? ""}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (!isNaN(val)) {
                            setDestinoCoordExclusivo((prev) => ({ lat: prev?.lat ?? -34.10, lng: val }));
                          }
                        }}
                        required
                        style={{
                          width: "100%",
                          padding: "8px 10px",
                          borderRadius: 8,
                          border: destinoCoordExclusivo?.lng != null ? "1.5px solid #16a34a" : "1.5px solid #cbd5e1",
                          fontSize: 12.5,
                          fontWeight: 600,
                          background: "#ffffff",
                        }}
                      />
                    </div>
                  </div>

                  {/* PREVISUALIZACIÓN Y CONFIRMACIÓN VISUAL CON CHINCHETA ARRASTRABLE */}
                  {destinoCoordExclusivo?.lat != null && destinoCoordExclusivo?.lng != null ? (
                    <div>
                      <div
                        style={{
                          padding: "8px 12px",
                          borderRadius: 8,
                          background: "#f0fdf4",
                          border: "1.5px solid #86efac",
                          fontSize: 12,
                          color: "#166534",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <span>
                          ✓ <strong>Coordenadas validadas:</strong> ({destinoCoordExclusivo.lat.toFixed(5)}, {destinoCoordExclusivo.lng.toFixed(5)})
                        </span>
                        <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 6px", borderRadius: 4, background: "#16a34a", color: "#fff" }}>
                          Punto Exacto
                        </span>
                      </div>

                      {/* MiniMapa interactivo de previsualización */}
                      <MiniMapaPreview
                        lat={destinoCoordExclusivo.lat}
                        lng={destinoCoordExclusivo.lng}
                        onChange={(nLat, nLng) => setDestinoCoordExclusivo({ lat: nLat, lng: nLng })}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: 8,
                        background: "#fffbeb",
                        border: "1px dashed #f59e0b",
                        fontSize: 12,
                        color: "#b45309",
                        fontWeight: 600,
                      }}
                    >
                      ⚠️ Haga clic en &quot;Buscar en Google Maps&quot;, copie el link del lugar y péguelo arriba para cargar las coordenadas del destino antes de confirmar el viaje.
                    </div>
                  )}

                  {/* Opción para guardar también en la lista de Direcciones Rápidas frecuentes */}
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      color: "#4c1d95",
                      cursor: "pointer",
                      fontWeight: 700,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={guardarEnDireccionesRapidasExclusivo}
                      onChange={(e) => setGuardarEnDireccionesRapidasExclusivo(e.target.checked)}
                    />
                    <span>Guardar también este destino en Direcciones Rápidas para futuros viajes</span>
                  </label>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>
                      Horario de Salida
                    </label>
                    <input
                      type="time"
                      className="form-input"
                      value={salidaExclusivo}
                      onChange={(e) => setSalidaExclusivo(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-field" style={{ margin: 0 }}>
                    <label className="form-label" style={{ fontWeight: 700 }}>
                      Horario Estimado de Vuelta
                    </label>
                    <input
                      type="time"
                      className="form-input"
                      value={vueltaExclusivo}
                      onChange={(e) => setVueltaExclusivo(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    padding: "12px 14px",
                    borderRadius: 10,
                    background: publicoEnWebExclusivo ? "#ecfeff" : "#f8fafc",
                    border: `1.5px solid ${publicoEnWebExclusivo ? "#06b6d4" : "#e2e8f0"}`,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                  onClick={() => setPublicoEnWebExclusivo(!publicoEnWebExclusivo)}
                >
                  <input
                    type="checkbox"
                    id="checkPublicoWebExclusivo"
                    checked={publicoEnWebExclusivo}
                    onChange={(e) => setPublicoEnWebExclusivo(e.target.checked)}
                    style={{ marginTop: 3, cursor: "pointer", width: 17, height: 17 }}
                  />
                  <div>
                    <label
                      htmlFor="checkPublicoWebExclusivo"
                      style={{
                        fontWeight: 700,
                        fontSize: 13,
                        color: publicoEnWebExclusivo ? "#0e7490" : "#1e293b",
                        cursor: "pointer",
                        display: "block",
                      }}
                    >
                      Publicar en /viajes para abrir cupos remanentes
                    </label>
                    <span style={{ fontSize: 11.5, color: "#64748b", marginTop: 2, display: "block" }}>
                      {publicoEnWebExclusivo
                        ? "Activado: Cupos remanentes visibles en el portal público."
                        : "Desactivado: Traslado privado exclusivo."}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: 8,
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    fontSize: 12,
                    color: "#166534",
                  }}
                >
                  Al confirmar, se creará el viaje con la solicitud aceptada y se notificará por correo.
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
                  <button
                    type="button"
                    onClick={() => setOrdenParaViajeExclusivo(null)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#475569",
                      fontWeight: 700,
                      fontSize: 12.5,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creandoExclusivo}
                    style={{
                      padding: "9px 20px",
                      borderRadius: 8,
                      border: "none",
                      background: "#166534",
                      color: "#ffffff",
                      fontWeight: 800,
                      fontSize: 12.5,
                      cursor: creandoExclusivo ? "not-allowed" : "pointer",
                      boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
                    }}
                  >
                    {creandoExclusivo ? "Creando y asignando..." : "Crear Viaje y Asignar"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL CRUD: ADMINISTRACIÓN DE LA FLOTA */}
        {modalFlotaAbierto && (
          <div
            className="modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2100,
              background: "rgba(15, 23, 42, 0.65)",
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
                maxWidth: 640,
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: 20,
                border: "1.5px solid #dce8df",
                padding: 24,
                boxShadow: "0 20px 45px rgba(0,0,0,0.25)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  paddingBottom: 10,
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: 20, color: "#184e2c" }}>
                    Gestión de Flota de Vehículos
                  </h3>
                  <span style={{ fontSize: 13, color: "#527961" }}>
                    Alta, modificación y baja de transportes disponibles
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setModalFlotaAbierto(false);
                    setEditandoTransporteId(null);
                    setTipoTransporteInput("");
                    setCapacidadTransporteInput(4);
                  }}
                  className="btn-close-red"
                  aria-label="Cerrar ventana"
                  title="Cerrar"
                  style={{ width: 34, height: 34, fontSize: 16 }}
                >
                  ✕
                </button>
              </div>

              {/* Formulario de alta / edición */}
              <form
                onSubmit={handleGuardarTransporte}
                style={{
                  background: "#f8fbf9",
                  border: "1px solid #dce8df",
                  borderRadius: 14,
                  padding: 16,
                  marginBottom: 20,
                }}
              >
                <h4 style={{ margin: "0 0 12px", fontSize: 15, color: "#184e2c" }}>
                  {editandoTransporteId ? "Modificar Vehículo" : "Agregar Nuevo Vehículo a la Flota"}
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 140px 140px", gap: 12 }}>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label">Tipo / Denominación</label>
                    <input
                      type="text"
                      required
                      className="form-input"
                      placeholder="Ej: Remis, Trafic, Minibús Mercedes"
                      value={tipoTransporteInput}
                      onChange={(e) => setTipoTransporteInput(e.target.value)}
                    />
                  </div>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label">Matrícula / Patente</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Ej: AB 123 CD"
                      style={{ textTransform: "uppercase" }}
                      value={matriculaTransporteInput}
                      onChange={(e) => setMatriculaTransporteInput(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="form-field" style={{ marginBottom: 0 }}>
                    <label className="form-label">Capacidad asientos</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      required
                      className="form-input"
                      value={capacidadTransporteInput}
                      onChange={(e) => setCapacidadTransporteInput(Number(e.target.value))}
                    />
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
                  {editandoTransporteId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditandoTransporteId(null);
                        setTipoTransporteInput("");
                        setCapacidadTransporteInput(4);
                      }}
                      style={{
                        padding: "8px 14px",
                        borderRadius: 8,
                        border: "1px solid #cbd5e1",
                        background: "#ffffff",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Cancelar edición
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={guardandoFlota}
                    style={{
                      padding: "8px 18px",
                      borderRadius: 8,
                      border: "none",
                      background: "#184e2c",
                      color: "#ffffff",
                      fontSize: 13,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    {guardandoFlota
                      ? "Guardando..."
                      : editandoTransporteId
                        ? "Actualizar vehículo"
                        : "Agregar vehículo"}
                  </button>
                </div>
              </form>

              {/* Listado de transportes actuales */}
              <h4 style={{ margin: "0 0 10px", fontSize: 14, color: "#334155" }}>
                Vehículos Registrados ({transportes.length})
              </h4>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {transportes.map((t) => {
                  const viajesAsociados = viajesDiarios.filter((v) => v.transporteId === t.id);
                  return (
                    <div
                      key={t.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px 14px",
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: 10,
                      }}
                    >
                      <div>
                        <strong style={{ color: "#184e2c", fontSize: 15 }}>{t.tipo}</strong>
                        <span style={{ fontSize: 13, color: "#64748b", marginLeft: 8 }}>
                          ({t.lugaresDisp} asientos disponibles)
                        </span>
                        {viajesAsociados.length > 0 && (
                          <span
                            style={{
                              display: "block",
                              fontSize: 11,
                              color: "#1e7e45",
                              fontWeight: 600,
                              marginTop: 2,
                            }}
                          >
                            Asignado a {viajesAsociados.length} viaje(s) de hoy
                          </span>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditandoTransporteId(t.id);
                            setTipoTransporteInput(t.tipo);
                            setMatriculaTransporteInput(t.matricula || "");
                            setCapacidadTransporteInput(t.lugaresDisp);
                          }}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "1px solid #184e2c",
                            background: "#ffffff",
                            color: "#184e2c",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Modificar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEliminarTransporte(t.id)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "1px solid #fecaca",
                            background: "#fff1f2",
                            color: "#b91c1c",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}


        {/* MODAL: VER PASAJEROS DEL VIAJE DE HOY (OJITO) */}
        {viajePasajerosModal && (() => {
          const v = viajePasajerosModal;
          const tr = obtenerTransporte(v.transporteId);
          const solicitudes = obtenerSolicitudesDeViaje(v.id);
          const aprobados = obtenerAprobadosDeViaje(v.id);
          const capacidad = tr ? tr.lugaresDisp : 4;
          const ocupados = aprobados.reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
          const libres = Math.max(0, capacidad - ocupados);
          const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
            v.partida + ", Zárate, Buenos Aires"
          )}&destination=${encodeURIComponent(v.destino + ", Buenos Aires")}&travelmode=driving`;

          return (
            <div
              className="modal-backdrop"
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 2100,
                background: "rgba(15, 23, 42, 0.68)",
                backdropFilter: "blur(4px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
              }}
              onClick={() => setViajePasajerosModal(null)}
            >
              <div
                className="modal-content card-alive"
                style={{
                  width: "100%",
                  maxWidth: 760,
                  maxHeight: "90vh",
                  overflowY: "auto",
                  background: "#ffffff",
                  borderRadius: 20,
                  padding: 26,
                  boxShadow: "0 24px 60px rgba(0,0,0,0.28)",
                  border: "1.5px solid #dce8df",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* CABECERA */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 12,
                    marginBottom: 16,
                    paddingBottom: 14,
                    borderBottom: "1.5px solid #f1f5f9",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "2px 8px",
                          borderRadius: 6,
                          background: "#e0f2fe",
                          color: "#0369a1",
                        }}
                      >
                        VIAJE DE HOY #{v.id}
                      </span>
                      {v.esExclusivo && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: "#f3e8ff",
                            color: "#7e22ce",
                          }}
                        >
                          EXCLUSIVO
                        </span>
                      )}
                      <span style={{ fontSize: 12, color: "#64748b" }}>
                        Fecha: {v.fecha || new Date().toISOString().slice(0, 10)}
                      </span>
                    </div>

                    <h3 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#0f172a" }}>
                      {v.partida} <span style={{ color: "#94a3b8" }}>→</span> {v.destino}
                    </h3>
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "#475569" }}>
                      Salida: <strong>{v.horaSalida} hs</strong> · Regreso: <strong>{v.horaVuelta} hs</strong> · Móvil:{" "}
                      <strong>{tr ? tr.tipo : "Vehículo"}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setViajePasajerosModal(null)}
                    className="btn-close-red"
                    title="Cerrar ventana"
                  >
                    ✕
                  </button>
                </div>

                {/* RESUMEN DE CUPOS */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                    gap: 10,
                    marginBottom: 16,
                  }}
                >
                  <div style={{ padding: "10px 14px", background: "#f8fafc", borderRadius: 10, border: "1px solid #e2e8f0" }}>
                    <span style={{ fontSize: 11, color: "#64748b", fontWeight: 700, textTransform: "uppercase" }}>Capacidad</span>
                    <div style={{ fontSize: 16, fontWeight: 800, color: "#0f172a" }}>{capacidad} asientos</div>
                  </div>
                  <div style={{ padding: "10px 14px", background: "#f0fdf4", borderRadius: 10, border: "1px solid #bbf7d0" }}>
                    <span style={{ fontSize: 11, color: "#166534", fontWeight: 700, textTransform: "uppercase" }}>Asientos Ocupados</span>
                    <div style={{ fontSize: 16, fontWeight: 800, color: "#166534" }}>{ocupados} confirmados</div>
                  </div>
                  <div
                    style={{
                      padding: "10px 14px",
                      background: libres === 0 ? "#fef2f2" : "#f0fdf4",
                      borderRadius: 10,
                      border: `1px solid ${libres === 0 ? "#fecaca" : "#bbf7d0"}`,
                    }}
                  >
                    <span style={{ fontSize: 11, color: libres === 0 ? "#dc2626" : "#166534", fontWeight: 700, textTransform: "uppercase" }}>
                      Lugares Libres
                    </span>
                    <div style={{ fontSize: 16, fontWeight: 800, color: libres === 0 ? "#dc2626" : "#166534" }}>
                      {libres === 0 ? "Vehículo Completo" : `${libres} disponibles`}
                    </div>
                  </div>
                </div>

                {/* BOTONES DE ACCIÓN: GOOGLE MAPS, INSCRIBIR Y EXCEL */}
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setViajePasajerosModal(null);
                      abrirModalInscripcion(v);
                    }}
                    className="btn-alive-primary"
                    style={{
                      padding: "8px 16px",
                      fontSize: 13,
                      background: "#166534",
                      borderColor: "#166534",
                      gap: 6,
                    }}
                  >
                    <IconUserPlus size={15} color="#ffffff" />
                    <span>+ Inscribir Pasajero a este Viaje</span>
                  </button>

                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-alive-primary"
                    style={{ padding: "8px 16px", fontSize: 13, textDecoration: "none", gap: 6, background: "#0369a1", borderColor: "#0284c7" }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
                        fill="#ffffff"
                      />
                      <circle cx="12" cy="9" r="3" fill="#ffffff" />
                    </svg>
                    <span>Abrir Ruta en Google Maps ↗</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => exportarListaAExcel(v, solicitudes)}
                    className="btn-alive-outline"
                    style={{ padding: "8px 16px", fontSize: 13 }}
                  >
                    <IconDownload size={14} color="#166534" />
                    <span>Descargar Planilla Excel (.csv)</span>
                  </button>
                </div>

                {/* LISTADO DE PASAJEROS ASIGNADOS */}
                <h4 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 800, color: "#0f172a" }}>
                  Pasajeros y Solicitudes ({solicitudes.length})
                </h4>

                {solicitudes.length === 0 ? (
                  <div
                    style={{
                      padding: "24px 20px",
                      textAlign: "center",
                      borderRadius: 12,
                      background: "#f8fafc",
                      border: "1.5px dashed #cbd5e1",
                      color: "#64748b",
                      fontSize: 13.5,
                    }}
                  >
                    Todavía no hay pasajeros o solicitudes asignadas a este viaje.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {solicitudes.map((o, sIdx) => {
                      const esAprobada = o.estado === "Aceptada";
                      const esRechazada = o.estado === "Rechazada";

                      return (
                        <div
                          key={`sol_modal_${o.id}_${sIdx}`}
                          style={{
                            padding: "14px 16px",
                            borderRadius: 12,
                            background: esAprobada ? "#f0fdf4" : esRechazada ? "#fef2f2" : "#fffbeb",
                            border: `1.5px solid ${esAprobada ? "#bbf7d0" : esRechazada ? "#fecaca" : "#fef08a"}`,
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                            flexWrap: "wrap",
                            gap: 12,
                          }}
                        >
                          <div style={{ flex: "1 1 260px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <strong style={{ fontSize: 14.5, color: "#0f172a" }}>
                                {sIdx + 1}. {o.nombre}
                              </strong>
                              {o.esParaFamiliar && (
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 800,
                                    padding: "2px 8px",
                                    borderRadius: 999,
                                    background: "#ede9fe",
                                    color: "#5b21b6",
                                    border: "1px solid #c4b5fd",
                                  }}
                                >
                                  👨‍👩‍👧 Familiar{o.parentescoFamiliar ? ` (${o.parentescoFamiliar})` : ""}
                                </span>
                              )}
                              {o.acompanante && (
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 800,
                                    padding: "2px 7px",
                                    borderRadius: 999,
                                    background: "#dcfce7",
                                    color: "#166534",
                                  }}
                                >
                                  +1 Acompañante (2 asientos)
                                </span>
                              )}
                            </div>

                            {o.esParaFamiliar && (
                              <div
                                style={{
                                  marginTop: 5,
                                  padding: "6px 10px",
                                  borderRadius: 8,
                                  background: "#f5f3ff",
                                  border: "1px solid #c4b5fd",
                                  color: "#4c1d95",
                                  fontSize: 12,
                                  fontWeight: 700,
                                }}
                              >
                                ⚠ Solicitado para otra persona por{" "}
                                <strong>{o.solicitanteNombre || "Usuario registrado"}</strong>
                                {o.solicitanteDni ? ` (DNI ${o.solicitanteDni})` : ""}
                                {o.solicitanteNroUsuario ? ` · N° ${o.solicitanteNroUsuario}` : ""}
                              </div>
                            )}

                            <div
                              style={{
                                fontSize: 12.5,
                                color: "#475569",
                                marginTop: 4,
                                display: "flex",
                                gap: 12,
                                flexWrap: "wrap",
                              }}
                            >
                              <span>
                                <strong>DNI:</strong> {o.dni || "—"}
                              </span>
                              {o.telefono && (
                                <span>
                                  <strong>Tel:</strong>{" "}
                                  <a href={`tel:${o.telefono}`} style={{ color: "#166534", textDecoration: "none" }}>
                                    {o.telefono}
                                  </a>
                                </span>
                              )}
                              {o.nroUsuario && <span><strong>Socio:</strong> {o.nroUsuario}</span>}
                            </div>

                            {o.direccionRetiro && (
                              <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                                📍 <strong>Retiro a domicilio:</strong> {o.direccionRetiro}
                              </div>
                            )}

                            {o.motivo && (
                              <div style={{ fontSize: 12, color: "#166534", marginTop: 3 }}>
                                🩺 <strong>Servicio / Motivo:</strong> {o.motivo}
                              </div>
                            )}
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                            <span
                              style={{
                                padding: "4px 9px",
                                borderRadius: 6,
                                fontSize: 11.5,
                                fontWeight: 800,
                                background: esAprobada ? "#166534" : esRechazada ? "#dc2626" : "#b45309",
                                color: "#ffffff",
                              }}
                            >
                              {o.estado}
                            </span>

                            <button
                              type="button"
                              onClick={() => {
                                setViajePasajerosModal(null);
                                setOrdenDetallada(o);
                              }}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 6,
                                border: "1px solid #cbd5e1",
                                background: "#ffffff",
                                color: "#0f172a",
                                fontSize: 12,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Ver Ficha
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div style={{ marginTop: 22, textAlign: "right" }}>
                  <button
                    type="button"
                    onClick={() => setViajePasajerosModal(null)}
                    className="btn-alive-primary"
                    style={{ padding: "9px 20px", fontSize: 13 }}
                  >
                    Cerrar Nómina
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MODAL: INSCRIBIR PASAJERO MANUALMENTE EN UN VIAJE */}
        {viajeInscribirManual && (() => {
          const v = viajeInscribirManual;
          const tr = obtenerTransporte(v.transporteId);
          const aprobados = obtenerAprobadosDeViaje(v.id);
          const capacidad = tr ? tr.lugaresDisp : 4;
          const ocupados = aprobados.reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
          const libres = Math.max(0, capacidad - ocupados);

          const candidatosFiltrados = busquedaAfiliadoAuto.trim().length >= 2
            ? usuarios.filter((u) => {
                const q = busquedaAfiliadoAuto.trim().toLowerCase();
                return (
                  (u.nombre && u.nombre.toLowerCase().includes(q)) ||
                  (u.dni && u.dni.toLowerCase().includes(q)) ||
                  (u.nroUsuario && u.nroUsuario.toLowerCase().includes(q)) ||
                  (u.gmail && u.gmail.toLowerCase().includes(q))
                );
              }).slice(0, 5)
            : [];

          return (
            <div
              className="modal-backdrop"
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 2150,
                background: "rgba(15, 23, 42, 0.72)",
                backdropFilter: "blur(4px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
              }}
              onClick={() => {
                if (!guardandoInscripcion) setViajeInscribirManual(null);
              }}
            >
              <div
                className="modal-content card-alive"
                style={{
                  width: "100%",
                  maxWidth: 680,
                  maxHeight: "92vh",
                  overflowY: "auto",
                  background: "#ffffff",
                  borderRadius: 20,
                  padding: 26,
                  boxShadow: "0 24px 60px rgba(0,0,0,0.3)",
                  border: "1.5px solid #bbf7d0",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* CABECERA */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 12,
                    marginBottom: 16,
                    paddingBottom: 14,
                    borderBottom: "1.5px solid #f1f5f9",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "3px 9px",
                          borderRadius: 6,
                          background: "#f0fdf4",
                          color: "#166534",
                          border: "1px solid #bbf7d0",
                        }}
                      >
                        INSCRIPCIÓN ADMINISTRATIVA DIRECTA
                      </span>
                      <span style={{ fontSize: 12, color: "#64748b" }}>
                        Viaje #{v.id} · {v.fecha || new Date().toISOString().slice(0, 10)}
                      </span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#0f172a" }}>
                      Inscribir Pasajero a {v.destino}
                    </h3>
                    <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748b" }}>
                      Salida: <strong>{v.horaSalida} hs</strong> ({v.partida}) · Móvil:{" "}
                      <strong>{tr ? tr.tipo : "Vehículo"}</strong> · Cupos libres:{" "}
                      <strong style={{ color: libres > 0 ? "#166534" : "#dc2626" }}>
                        {libres} de {capacidad}
                      </strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!guardandoInscripcion) setViajeInscribirManual(null);
                    }}
                    className="btn-close-red"
                    title="Cerrar ventana"
                    disabled={guardandoInscripcion}
                  >
                    ✕
                  </button>
                </div>

                {/* BUSCADOR AUTOCOMPLETAR DESDE AFILIADOS REGISTRADOS */}
                <div
                  style={{
                    padding: "12px 14px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: 12,
                    marginBottom: 18,
                  }}
                >
                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      fontWeight: 800,
                      color: "#334155",
                      marginBottom: 6,
                    }}
                  >
                    🔍 Buscar Afiliado para autocompletar datos (opcional):
                  </label>
                  <input
                    type="text"
                    value={busquedaAfiliadoAuto}
                    onChange={(e) => setBusquedaAfiliadoAuto(e.target.value)}
                    placeholder="Escribí nombre, DNI o N° de socio..."
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: "1.5px solid #cbd5e1",
                      fontSize: 13,
                      outline: "none",
                      background: "#ffffff",
                    }}
                  />

                  {candidatosFiltrados.length > 0 && (
                    <div
                      style={{
                        marginTop: 8,
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        maxHeight: 180,
                        overflowY: "auto",
                      }}
                    >
                      <span style={{ fontSize: 11, color: "#64748b", fontWeight: 700 }}>
                        Resultados encontrados (hacé clic para cargar datos):
                      </span>
                      {candidatosFiltrados.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => seleccionarUsuarioParaInscribir(u)}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            padding: "8px 12px",
                            background: "#ffffff",
                            border: "1px solid #cbd5e1",
                            borderRadius: 8,
                            textAlign: "left",
                            cursor: "pointer",
                            transition: "all 0.15s ease",
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.borderColor = "#16a34a";
                            e.currentTarget.style.background = "#f0fdf4";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.borderColor = "#cbd5e1";
                            e.currentTarget.style.background = "#ffffff";
                          }}
                        >
                          <div>
                            <strong style={{ fontSize: 13, color: "#0f172a", display: "block" }}>
                              {u.nombre}
                            </strong>
                            <span style={{ fontSize: 11.5, color: "#64748b" }}>
                              DNI: {u.dni || "S/D"} · Socio N°: {u.nroUsuario || "S/N"} {u.gmail ? `· ${u.gmail}` : ""}
                            </span>
                          </div>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: "#166534",
                              background: "#dcfce7",
                              padding: "3px 8px",
                              borderRadius: 6,
                            }}
                          >
                            Cargar Datos ↵
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* FORMULARIO DE INSCRIPCIÓN */}
                <form onSubmit={handleConfirmarInscripcionManual}>
                  {errorInscripcion && (
                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: 8,
                        background: "#fef2f2",
                        border: "1.5px solid #f87171",
                        color: "#991b1b",
                        fontSize: 13,
                        fontWeight: 700,
                        marginBottom: 16,
                      }}
                    >
                      ⚠️ {errorInscripcion}
                    </div>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                        Nombre y Apellido *
                      </label>
                      <input
                        type="text"
                        required
                        value={inscripcionNombre}
                        onChange={(e) => setInscripcionNombre(e.target.value)}
                        placeholder="Ej: Juan Pérez"
                        style={{
                          width: "100%",
                          padding: "8px 12px",
                          borderRadius: 8,
                          border: "1.5px solid #cbd5e1",
                          fontSize: 13,
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                        DNI / Documento
                      </label>
                      <input
                        type="text"
                        value={inscripcionDni}
                        onChange={(e) => setInscripcionDni(e.target.value)}
                        placeholder="Ej: 32456789"
                        style={{
                          width: "100%",
                          padding: "8px 12px",
                          borderRadius: 8,
                          border: "1.5px solid #cbd5e1",
                          fontSize: 13,
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                        Teléfono / Celular
                      </label>
                      <input
                        type="text"
                        value={inscripcionTelefono}
                        onChange={(e) => setInscripcionTelefono(e.target.value)}
                        placeholder="Ej: 3487 123456"
                        style={{
                          width: "100%",
                          padding: "8px 12px",
                          borderRadius: 8,
                          border: "1.5px solid #cbd5e1",
                          fontSize: 13,
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                        N° de Socio / Afiliado
                      </label>
                      <input
                        type="text"
                        value={inscripcionNroSocio}
                        onChange={(e) => setInscripcionNroSocio(e.target.value)}
                        placeholder="Ej: 10425"
                        style={{
                          width: "100%",
                          padding: "8px 12px",
                          borderRadius: 8,
                          border: "1.5px solid #cbd5e1",
                          fontSize: 13,
                        }}
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                      Dirección de Retiro / Domicilio
                    </label>
                    <input
                      type="text"
                      value={inscripcionDireccion}
                      onChange={(e) => setInscripcionDireccion(e.target.value)}
                      placeholder="Ej: Mitre 450, Zárate"
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: "1.5px solid #cbd5e1",
                        fontSize: 13,
                      }}
                    />
                    <span style={{ fontSize: 11, color: "#64748b" }}>
                      Si el viaje tiene retiro a domicilio, indicá calle y número exactos.
                    </span>
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                      Correo Electrónico (Gmail / Email)
                    </label>
                    <input
                      type="email"
                      value={inscripcionGmail}
                      onChange={(e) => setInscripcionGmail(e.target.value)}
                      placeholder="afiliado@correo.com"
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: "1.5px solid #cbd5e1",
                        fontSize: 13,
                      }}
                    />
                    <span style={{ fontSize: 11, color: "#166534", fontWeight: 600 }}>
                      ✓ Si se completa, se enviará automáticamente un email de confirmación de pasaje con los datos del viaje.
                    </span>
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                      Motivo / Especialidad del Traslado
                    </label>
                    <input
                      type="text"
                      value={inscripcionMotivo}
                      onChange={(e) => setInscripcionMotivo(e.target.value)}
                      placeholder="Ej: Consulta médica, Estudio, Kinesiología, etc."
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: "1.5px solid #cbd5e1",
                        fontSize: 13,
                      }}
                    />
                  </div>

                  <div
                    style={{
                      padding: "10px 14px",
                      background: "#f0fdf4",
                      borderRadius: 10,
                      border: "1px solid #bbf7d0",
                      marginBottom: 18,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <input
                      type="checkbox"
                      id="checkAcompManual"
                      checked={inscripcionAcomp}
                      onChange={(e) => setInscripcionAcomp(e.target.checked)}
                      style={{ width: 17, height: 17, accentColor: "#166534", cursor: "pointer" }}
                    />
                    <label
                      htmlFor="checkAcompManual"
                      style={{ fontSize: 13, fontWeight: 700, color: "#166534", cursor: "pointer" }}
                    >
                      Viaja con acompañante (+1 asiento adicional)
                    </label>
                  </div>

                  {/* BOTONES ACCION */}
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                    <button
                      type="button"
                      onClick={() => setViajeInscribirManual(null)}
                      disabled={guardandoInscripcion}
                      style={{
                        padding: "9px 18px",
                        borderRadius: 8,
                        border: "1.5px solid #cbd5e1",
                        background: "#ffffff",
                        color: "#475569",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Cancelar
                    </button>

                    <button
                      type="submit"
                      disabled={guardandoInscripcion}
                      className="btn-alive-primary"
                      style={{
                        padding: "9px 22px",
                        fontSize: 13,
                        fontWeight: 800,
                        gap: 8,
                        background: "#166534",
                        borderColor: "#166534",
                      }}
                    >
                      {guardandoInscripcion ? (
                        <>
                          <div className="spinner-border" style={{ width: 14, height: 14 }} />
                          <span>Inscribiendo...</span>
                        </>
                      ) : (
                        <>
                          <IconCheck size={15} color="#ffffff" />
                          <span>Confirmar e Inscribir Pasajero</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}

        {/* MODAL: GUARDAR DIRECCIÓN RÁPIDA DESDE GOOGLE MAPS */}
        {modalNuevaDireccionRapida && (
          <div
            className="modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2650,
              background: "rgba(15, 23, 42, 0.72)",
              backdropFilter: "blur(4px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
            onClick={() => {
              if (!guardandoDireccionRapida) setModalNuevaDireccionRapida(false);
            }}
          >
            <div
              className="modal-content card-alive"
              style={{
                width: "100%",
                maxWidth: 620,
                maxHeight: "92vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: 20,
                padding: 26,
                boxShadow: "0 24px 60px rgba(0,0,0,0.3)",
                border: "1.5px solid #bbf7d0",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* CABECERA */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  marginBottom: 16,
                  paddingBottom: 14,
                  borderBottom: "1.5px solid #f1f5f9",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        padding: "3px 9px",
                        borderRadius: 6,
                        background: "#f0fdf4",
                        color: "#166534",
                        border: "1px solid #bbf7d0",
                      }}
                    >
                      DIRECCIONES RÁPIDAS
                    </span>
                    <span style={{ fontSize: 12, color: "#64748b" }}>Google Maps Integrado</span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#0f172a" }}>
                    Guardar Destino desde Google Maps
                  </h3>
                  <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748b" }}>
                    Pegá el link del hospital o centro de salud copiado desde Google Maps. El sistema detectará las coordenadas y el nombre automáticamente.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setModalNuevaDireccionRapida(false)}
                  className="btn-close-red"
                  title="Cerrar ventana"
                  disabled={guardandoDireccionRapida}
                >
                  ✕
                </button>
              </div>

              {/* FORMULARIO */}
              <form onSubmit={handleGuardarDireccionRapida}>
                {errorDireccionRapida && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: 8,
                      background: "#fef2f2",
                      border: "1.5px solid #f87171",
                      color: "#991b1b",
                      fontSize: 13,
                      fontWeight: 700,
                      marginBottom: 16,
                    }}
                  >
                    ⚠️ {errorDireccionRapida}
                  </div>
                )}

                {/* CAMPO 1: LINK DE GOOGLE MAPS CON BOTON DE ANALIZAR */}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 800, color: "#334155", marginBottom: 4 }}>
                    Link de Google Maps *
                  </label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      type="url"
                      required
                      value={inputMapsUrlRapida}
                      onChange={(e) => {
                        setInputMapsUrlRapida(e.target.value);
                      }}
                      onPaste={(e) => {
                        const pasted = e.clipboardData.getData("text");
                        if (pasted) {
                          setTimeout(() => handleAnalizarUrlMaps(pasted), 100);
                        }
                      }}
                      placeholder="https://maps.app.goo.gl/... o https://www.google.com/maps/place/..."
                      style={{
                        flex: 1,
                        padding: "9px 12px",
                        borderRadius: 8,
                        border: "1.5px solid #cbd5e1",
                        fontSize: 13,
                        outline: "none",
                      }}
                    />
                    <button
                      type="button"
                      disabled={analizandoUrlRapida || !inputMapsUrlRapida.trim()}
                      onClick={() => handleAnalizarUrlMaps(inputMapsUrlRapida)}
                      className="btn-alive-primary"
                      style={{
                        padding: "9px 16px",
                        fontSize: 12.5,
                        background: "#0284c7",
                        borderColor: "#0284c7",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {analizandoUrlRapida ? "Analizando..." : "🔍 Analizar Link"}
                    </button>
                  </div>
                  <span style={{ fontSize: 11, color: "#64748b", marginTop: 4, display: "block" }}>
                    Tip: Podés copiar el link desde la barra del navegador o desde el botón &quot;Compartir&quot; de la app de Maps.
                  </span>
                </div>

                {/* INDICADOR DE COORDENADAS DETECTADAS Y PREVISUALIZACIÓN DE PUNTO */}
                {latDireccionRapida != null && lngDireccionRapida != null && (
                  <div style={{ marginBottom: 14 }}>
                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: 10,
                        background: "#f0fdf4",
                        border: "1.5px solid #86efac",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 12.5, color: "#166534", display: "block" }}>
                          ✓ Punto exacto detectado en el mapa
                        </strong>
                        <span style={{ fontSize: 11.5, color: "#15803d" }}>
                          Latitud: {latDireccionRapida.toFixed(6)} · Longitud: {lngDireccionRapida.toFixed(6)}
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: "3px 8px",
                          borderRadius: 6,
                          background: "#16a34a",
                          color: "#ffffff",
                        }}
                      >
                        100% Preciso
                      </span>
                    </div>

                    {/* Previsualización en mini mapa interactivo */}
                    <MiniMapaPreview
                      lat={latDireccionRapida}
                      lng={lngDireccionRapida}
                      onChange={(nLat, nLng) => {
                        setLatDireccionRapida(nLat);
                        setLngDireccionRapida(nLng);
                      }}
                    />
                  </div>
                )}

                {/* CAMPO 2: NOMBRE DEL LUGAR */}
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                    Nombre del Lugar / Hospital / Sanatorio *
                  </label>
                  <input
                    type="text"
                    required
                    value={nombreDireccionRapida}
                    onChange={(e) => setNombreDireccionRapida(e.target.value)}
                    placeholder="Ej: Hospital Garrahan / Sanatorio Güemes / Clínica Olivos"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: 8,
                      border: "1.5px solid #cbd5e1",
                      fontSize: 13,
                    }}
                  />
                </div>

                {/* CAMPO 3: DIRECCIÓN O REFERENCIA */}
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                    Dirección o Punto de Referencia (opcional)
                  </label>
                  <input
                    type="text"
                    value={detalleDireccionRapida}
                    onChange={(e) => setDetalleDireccionRapida(e.target.value)}
                    placeholder="Ej: Combate de los Pozos 1881, Parque Patricios, CABA"
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: 8,
                      border: "1.5px solid #cbd5e1",
                      fontSize: 13,
                    }}
                  />
                </div>

                {/* CAMPO 4: CATEGORÍA */}
                <div style={{ marginBottom: 18 }}>
                  <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 4 }}>
                    Categoría del Destino
                  </label>
                  <select
                    value={categoriaDireccionRapida}
                    onChange={(e) => setCategoriaDireccionRapida(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: 8,
                      border: "1.5px solid #cbd5e1",
                      fontSize: 13,
                      background: "#ffffff",
                    }}
                  >
                    <option value="Hospital General">Hospital General</option>
                    <option value="Hospital Pediátrico">Hospital Pediátrico</option>
                    <option value="Sanatorio Privado">Sanatorio Privado</option>
                    <option value="Clínica Médica">Clínica Médica</option>
                    <option value="Centro de Diagnóstico / Rehabilitación">Centro de Diagnóstico / Rehabilitación</option>
                    <option value="Punto Zárate">Punto Zárate / Localidad</option>
                    <option value="Destino Frecuente">Destino Frecuente</option>
                  </select>
                </div>

                {/* BOTONES DE ACCIÓN */}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setModalNuevaDireccionRapida(false)}
                    disabled={guardandoDireccionRapida}
                    style={{
                      padding: "9px 18px",
                      borderRadius: 8,
                      border: "1.5px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#475569",
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    disabled={guardandoDireccionRapida || latDireccionRapida == null}
                    className="btn-alive-primary"
                    style={{
                      padding: "9px 22px",
                      fontSize: 13,
                      fontWeight: 800,
                      gap: 8,
                      background: "#166534",
                      borderColor: "#166534",
                    }}
                  >
                    {guardandoDireccionRapida ? (
                      <>
                        <div className="spinner-border" style={{ width: 14, height: 14 }} />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <>
                        <IconCheck size={15} color="#ffffff" />
                        <span>Guardar en Direcciones Rápidas</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL DE INFORMACIÓN DETALLADA DEL CLIENTE */}
        {ordenDetallada && (
          <div
            className="modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2000,
              background: "rgba(15, 23, 42, 0.65)",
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
                maxWidth: 680,
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: 20,
                border: "1.5px solid #dce8df",
                padding: 26,
                boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 18,
                  paddingBottom: 12,
                  borderBottom: "1px solid #dce8df",
                }}
              >
                <div>
                  {(() => {
                    const b = badgeEstiloEstado(ordenDetallada.estado);
                    return (
                      <span
                        style={{
                          display: "inline-block",
                          padding: "3px 10px",
                          borderRadius: 999,
                          background: b.bg,
                          color: b.color,
                          fontSize: 12,
                          fontWeight: 800,
                          marginBottom: 4,
                        }}
                      >
                        SOLICITUD #{ordenDetallada.id} · {b.label}
                      </span>
                    );
                  })()}
                  <h3 style={{ margin: 0, fontSize: 21, color: "#184e2c" }}>
                    Información del Cliente y Comprobantes
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOrdenDetallada(null)}
                  className="btn-close-red"
                  aria-label="Cerrar ventana"
                  title="Cerrar"
                >
                  ✕
                </button>
              </div>

              {/* Datos principales del cliente con estilo formal y colores diferenciados */}
              {ordenDetallada.esParaFamiliar && (
                <div
                  style={{
                    marginBottom: 16,
                    padding: "13px 16px",
                    borderRadius: 12,
                    background: "#f5f3ff",
                    border: "1.5px solid #a78bfa",
                    color: "#4c1d95",
                    fontSize: 13.5,
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ fontWeight: 900, marginBottom: 4 }}>
                    ⚠ Este usuario solicitó el traslado para otra persona (no para sí mismo)
                  </div>
                  <div>
                    <strong>Usuario solicitante (cuenta titular):</strong>{" "}
                    {ordenDetallada.solicitanteNombre || "Usuario registrado"}
                    {ordenDetallada.solicitanteDni ? ` · DNI ${ordenDetallada.solicitanteDni}` : ""}
                    {ordenDetallada.solicitanteNroUsuario ? ` · N° ${ordenDetallada.solicitanteNroUsuario}` : ""}
                    {ordenDetallada.solicitanteEmail ? ` · ${ordenDetallada.solicitanteEmail}` : ""}
                  </div>
                  <div>
                    <strong>Vínculo / Parentesco:</strong> {ordenDetallada.parentescoFamiliar || "Familiar"}
                  </div>
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: 14,
                  background: "#f8fbf9",
                  padding: 18,
                  borderRadius: 14,
                  border: "1px solid #dce8df",
                  marginBottom: 20,
                }}
              >
                <div>
                  <span style={{ display: "block", fontSize: 12, color: "#527961", fontWeight: 600 }}>
                    {ordenDetallada.esParaFamiliar ? "Nombre y Apellido del Familiar (Pasajero)" : "Nombre y Apellido"}
                  </span>
                  <strong style={{ fontSize: 15, color: "#184e2c" }}>
                    {ordenDetallada.nombre || "Sin especificar"}
                  </strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 12, color: "#527961", fontWeight: 600 }}>
                    DNI
                  </span>
                  <strong style={{ fontSize: 15, color: "#184e2c" }}>{ordenDetallada.dni}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 12, color: "#527961", fontWeight: 600 }}>
                    Teléfono
                  </span>
                  <strong style={{ fontSize: 15, color: "#184e2c" }}>{ordenDetallada.telefono}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 12, color: "#527961", fontWeight: 600 }}>
                    Servicio / Motivo
                  </span>
                  <strong style={{ fontSize: 15, color: "#1e7e45" }}>{ordenDetallada.motivo}</strong>
                </div>
                <div>
                  <span style={{ display: "block", fontSize: 12, color: "#527961", fontWeight: 600 }}>
                    Asientos Solicitados
                  </span>
                  <strong style={{ fontSize: 14, color: ordenDetallada.acompanante ? "#15803d" : "#0f172a" }}>
                    {ordenDetallada.acompanante ? "2 Lugares (con acompañante)" : "1 Pasajero (1 lugar)"}
                  </strong>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <span style={{ display: "block", fontSize: 12, color: "#527961", fontWeight: 600 }}>
                    Trayecto y Horario Solicitado
                  </span>
                  <strong style={{ fontSize: 14, color: "#184e2c" }}>
                    {ordenDetallada.partida} a {ordenDetallada.destino} ({ordenDetallada.horaSalida} hs)
                  </strong>
                </div>
              </div>

              {/* Galería de imágenes subidas por el cliente */}
              <div style={{ marginBottom: 20 }}>
                <h4 style={{ margin: "0 0 10px", fontSize: 14, color: "#184e2c" }}>
                  Archivos y Documentación Adjunta
                </h4>
                {(() => {
                  const imgs = parsearImagenesOrden(ordenDetallada.imagenes);
                  if (imgs.length === 0) {
                    return (
                      <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                        El cliente no adjuntó archivos.
                      </p>
                    );
                  }
                  return (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
                        gap: 12,
                      }}
                    >
                      {imgs.map((img, idx) => (
                        <div
                          key={idx}
                          style={{
                            border: "1px solid #dce8df",
                            borderRadius: 12,
                            padding: 8,
                            background: "#f8fbf9",
                          }}
                        >
                          {img.dataUrl ? (
                            <a href={img.dataUrl} target="_blank" rel="noreferrer">
                              <img
                                src={img.dataUrl}
                                alt={img.nombre}
                                style={{
                                  width: "100%",
                                  height: 140,
                                  objectFit: "cover",
                                  borderRadius: 8,
                                  display: "block",
                                }}
                              />
                            </a>
                          ) : (
                            <div
                              style={{
                                height: 80,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "#e8f3ec",
                                borderRadius: 8,
                                fontSize: 12,
                                color: "#184e2c",
                                fontWeight: 700,
                              }}
                            >
                              Documento: {img.nombre}
                            </div>
                          )}
                          <span
                            style={{
                              display: "block",
                              marginTop: 6,
                              fontSize: 12,
                              color: "#334155",
                              fontWeight: 600,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {img.nombre}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>

              {/* Acciones directas desde la vista detallada */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 12,
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingTop: 14,
                  borderTop: "1px solid #dce8df",
                }}
              >
                <div style={{ flex: "1 1 240px" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#184e2c",
                      marginBottom: 4,
                    }}
                  >
                    Reubicar en otro Viaje:
                  </label>
                  <select
                    className="form-input"
                    style={{ padding: "9px 12px", fontSize: 13 }}
                    value={ordenDetallada.viajeDiarioId ?? ""}
                    onChange={(e) => handleReubicarSolicitud(ordenDetallada.id, e.target.value)}
                  >
                    <option value="">-- Sin asignar --</option>
                    {viajesDiarios.map((v, idx) => {
                      const tr = obtenerTransporte(v.transporteId);
                      const ocup = obtenerAprobadosDeViaje(v.id).reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
                      const cap = tr ? tr.lugaresDisp : 0;
                      return (
                        <option key={v.id} value={v.id}>
                          Viaje #{idx + 1} · {tr?.tipo} ({ocup}/{cap} ocupados) — {v.partida} a{" "}
                          {v.destino} ({v.horaSalida} hs)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {(() => {
                    const estaEnProceso = procesandoAceptacionId === ordenDetallada.id;
                    return (
                      <button
                        type="button"
                        disabled={estaEnProceso}
                        onClick={() => handleCambiarEstadoSolicitud(ordenDetallada.id, "ACEPTADA")}
                        style={{
                          padding: "10px 20px",
                          borderRadius: 10,
                          border: "none",
                          background: estaEnProceso ? "#0d9488" : "#16a34a",
                          color: "#ffffff",
                          fontWeight: 800,
                          cursor: estaEnProceso ? "not-allowed" : "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 8,
                          boxShadow: estaEnProceso
                            ? "0 0 12px rgba(13, 148, 136, 0.45)"
                            : "0 2px 8px rgba(22, 163, 74, 0.25)",
                          transition: "all 0.25s ease",
                        }}
                      >
                        {estaEnProceso ? (
                          <>
                            <span
                              style={{
                                display: "inline-block",
                                width: 14,
                                height: 14,
                                border: "2.5px solid #ffffff",
                                borderRightColor: "transparent",
                                borderRadius: "50%",
                                animation: "spinSlow 0.7s linear infinite",
                              }}
                            />
                            <span>En proceso... Asignando y enviando correo</span>
                          </>
                        ) : (
                          <>
                            <span>✓</span>
                            <span>Aceptar {ordenDetallada.acompanante ? "(2 lugares)" : "(1 lugar)"}</span>
                          </>
                        )}
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => abrirModalRechazo(ordenDetallada)}
                    style={{
                      padding: "10px 18px",
                      borderRadius: 10,
                      border: "none",
                      background: "#dc2626",
                      color: "#ffffff",
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Rechazar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const v = ordenDetallada.viajeDiarioId
                        ? viajesDiarios.find((item) => item.id === ordenDetallada.viajeDiarioId)
                        : undefined;
                      const tr = v ? obtenerTransporte(v.transporteId) : undefined;
                      descargarFichaTecnica(ordenDetallada, v, tr);
                    }}
                    style={{
                      padding: "10px 16px",
                      borderRadius: 10,
                      border: "1px solid #16a34a",
                      background: "#166534",
                      color: "#ffffff",
                      fontWeight: 800,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                    title="Descargar comprobante / ficha técnica imprimible"
                  >
                    <IconDownload size={14} color="#ffffff" />
                    <span>Descargar Ficha</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleEliminarSolicitud(ordenDetallada.id)}
                    style={{
                      padding: "10px 16px",
                      borderRadius: 10,
                      border: "1px solid #fecaca",
                      background: "#fff1f2",
                      color: "#b91c1c",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <IconTrash size={14} color="#b91c1c" />
                    <span>Eliminar Solicitud</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}


        {/* MODAL DE HISTORIAL DE VIAJES DEL VEHÍCULO */}
        {vehiculoHistorialModal && (
          <div
            className="modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2050,
              background: "rgba(15, 23, 42, 0.65)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 18,
            }}
            onClick={() => setVehiculoHistorialModal(null)}
          >
            <div
              className="modal-content"
              style={{
                width: "100%",
                maxWidth: 720,
                maxHeight: "88vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: 20,
                border: "1.5px solid #dce8df",
                padding: 24,
                boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  paddingBottom: 12,
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <h3 style={{ margin: "0 0 2px", fontSize: 18, fontWeight: 800, color: "#0f172a" }}>
                    Historial de Viajes · {vehiculoHistorialModal.tipo}
                  </h3>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                    <span style={{ fontSize: 12.5, color: "#64748b" }}>
                      Capacidad: <strong>{vehiculoHistorialModal.lugaresDisp} asientos</strong>
                    </span>
                    <span style={{ color: "#cbd5e1" }}>•</span>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 5,
                        background: "#0f172a",
                        color: "#ffffff",
                        fontFamily: "monospace",
                        fontSize: 11.5,
                        fontWeight: 800,
                        letterSpacing: "0.5px",
                      }}
                    >
                      {vehiculoHistorialModal.matricula ? vehiculoHistorialModal.matricula.toUpperCase() : "SIN PATENTE"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setVehiculoHistorialModal(null)}
                  className="btn-close-red"
                  style={{
                    background: "#f1f5f9",
                    border: "none",
                    borderRadius: "50%",
                    width: 32,
                    height: 32,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 16,
                    color: "#64748b",
                    cursor: "pointer",
                  }}
                  title="Cerrar ventana"
                >
                  ✕
                </button>
              </div>

              {(() => {
                const historial = viajesRealizados.filter(
                  (vr) =>
                    vr.transporteTipo?.toLowerCase() === vehiculoHistorialModal.tipo.toLowerCase() ||
                    vr.viajeDiarioId === vehiculoHistorialModal.id
                );

                if (historial.length === 0) {
                  return (
                    <div
                      style={{
                        padding: "36px 20px",
                        textAlign: "center",
                        background: "#f8fafc",
                        borderRadius: 12,
                        border: "1.5px dashed #cbd5e1",
                        color: "#64748b",
                        fontSize: 13.5,
                      }}
                    >
                      Este vehículo no tiene viajes archivados en el historial todavía.
                    </div>
                  );
                }

                return (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr style={{ background: "#f8fafc", color: "#475569", textAlign: "left", borderBottom: "2px solid #e2e8f0" }}>
                          <th style={{ padding: "10px 12px" }}>Fecha</th>
                          <th style={{ padding: "10px 12px" }}>Recorrido</th>
                          <th style={{ padding: "10px 12px" }}>Horarios</th>
                          <th style={{ padding: "10px 12px" }}>Pasajeros</th>
                          <th style={{ padding: "10px 12px", textAlign: "right" }}>Detalle</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historial.map((vr) => (
                          <tr key={vr.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                            <td style={{ padding: "10px 12px", color: "#475569", fontWeight: 600 }}>
                              {vr.fechaRealizacion}
                            </td>
                            <td style={{ padding: "10px 12px", fontWeight: 700, color: "#0f172a" }}>
                              {vr.partida} ➔ {vr.destino}
                            </td>
                            <td style={{ padding: "10px 12px", color: "#64748b" }}>
                              {vr.horaSalida} a {vr.horaVuelta} hs
                            </td>
                            <td style={{ padding: "10px 12px" }}>
                              <span
                                style={{
                                  padding: "3px 8px",
                                  borderRadius: 999,
                                  background: "#ecfdf5",
                                  color: "#166534",
                                  fontSize: 11,
                                  fontWeight: 700,
                                }}
                              >
                                {vr.totalPasajeros} pasajeros
                              </span>
                            </td>
                            <td style={{ padding: "10px 12px", textAlign: "right" }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setVehiculoHistorialModal(null);
                                  setViajeRealizadoDetalle(vr);
                                }}
                                style={{
                                  padding: "5px 12px",
                                  borderRadius: 6,
                                  border: "1px solid #cbd5e1",
                                  background: "#ffffff",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                Ver ficha
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 20 }}>
                <button
                  type="button"
                  onClick={() => setVehiculoHistorialModal(null)}
                  style={{
                    padding: "8px 18px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    background: "#ffffff",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: ESTABLECER VIAJE DIARIO RECURRENTE POR VEHÍCULO (LUNES A DOMINGO) */}
        {vehiculoRecurrenteModal && (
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
              padding: 16,
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setVehiculoRecurrenteModal(null);
            }}
          >
            <div
              className="modal-content"
              style={{
                width: "100%",
                maxWidth: 660,
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: 18,
                padding: "24px 26px",
                boxShadow: "0 20px 60px rgba(0,0,0,0.32)",
                border: "1px solid #e2e8f0",
              }}
            >
              {/* CABECERA */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  marginBottom: 18,
                  paddingBottom: 14,
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: "#0f172a" }}>
                    Establecer viaje diario · {vehiculoRecurrenteModal.tipo}
                  </h3>
                  <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748b" }}>
                    Se creará automáticamente un viaje en los días seleccionados a la hora indicada.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVehiculoRecurrenteModal(null)}
                  style={{
                    background: "#f1f5f9",
                    border: "none",
                    borderRadius: 8,
                    width: 32,
                    height: 32,
                    cursor: "pointer",
                    fontWeight: 800,
                    color: "#475569",
                    flexShrink: 0,
                  }}
                >
                  ✕
                </button>
              </div>

              {/* PROGRAMACIONES YA EXISTENTES PARA ESTA UNIDAD */}
              {(() => {
                const reglasUnidad = viajesRecurrentes.filter(
                  (r) => r.transporteId === vehiculoRecurrenteModal.id
                );
                if (reglasUnidad.length === 0) return null;
                return (
                  <div style={{ marginBottom: 20 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 800,
                          color: "#334155",
                          textTransform: "uppercase",
                          letterSpacing: "0.4px",
                        }}
                      >
                        Viajes diarios configurados ({reglasUnidad.length})
                      </div>
                      <button
                        type="button"
                        onClick={handleSincronizarViajesRecurrentes}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 7,
                          border: "1px solid #bbf7d0",
                          background: "#f0fdf4",
                          color: "#166534",
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        ↻ Sincronizar fechas ahora
                      </button>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {reglasUnidad.map((r) => {
                        const cantFechasActivas = viajesDiarios.filter(
                          (v) =>
                            v.transporteId === r.transporteId &&
                            v.horaSalida.trim() === r.horaSalida.trim()
                        ).length;
                        return (
                        <div
                          key={r.id}
                          style={{
                            padding: "11px 14px",
                            borderRadius: 12,
                            background: r.activo ? "#f0fdf4" : "#f8fafc",
                            border: r.activo ? "1px solid #bbf7d0" : "1px solid #e2e8f0",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 10,
                            opacity: r.activo ? 1 : 0.72,
                          }}
                        >
                          <div style={{ flex: "1 1 240px" }}>
                            <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                              <span>{r.horaSalida} hs (vuelta {r.horaVuelta} hs) · {r.destino}</span>
                              <span
                                style={{
                                  padding: "1px 7px",
                                  borderRadius: 999,
                                  fontSize: 10.5,
                                  fontWeight: 800,
                                  background: cantFechasActivas > 0 ? "#dcfce7" : "#fef2f2",
                                  color: cantFechasActivas > 0 ? "#166534" : "#b91c1c",
                                  border: cantFechasActivas > 0 ? "1px solid #86efac" : "1px solid #fecaca",
                                }}
                              >
                                {cantFechasActivas} {cantFechasActivas === 1 ? "fecha activa" : "fechas activas"}
                              </span>
                            </div>
                            <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>
                              Salida: {r.partida}
                            </div>
                            {cantFechasActivas === 0 && (
                              <div
                                style={{
                                  marginTop: 5,
                                  padding: "5px 9px",
                                  borderRadius: 7,
                                  background: "#fef2f2",
                                  border: "1px solid #fecaca",
                                  color: "#991b1b",
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                }}
                              >
                                {!r.activo
                                  ? "Esta regla está pausada. Hacé clic en 'Activar' para generar las fechas."
                                  : diagnosticoSistema?.recurrentesDetalle?.[r.id] ||
                                    diagnosticoSistema?.dbError ||
                                    "No se generaron fechas todavía. Hacé clic en '↻ Sincronizar fechas ahora' arriba para ver el motivo o generarlas."}
                              </div>
                            )}
                            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
                              {DIAS_SEMANA_CONFIG.filter((d) => r.diasSemana.includes(d.num)).map((d) => (
                                <span
                                  key={d.num}
                                  style={{
                                    padding: "2px 7px",
                                    borderRadius: 999,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    background: r.activo ? "#dcfce7" : "#e2e8f0",
                                    color: r.activo ? "#166534" : "#475569",
                                  }}
                                >
                                  {d.corto}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                            <button
                              type="button"
                              onClick={() => handleToggleViajeRecurrente(r.id, r.activo)}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 7,
                                border: "1px solid #cbd5e1",
                                background: "#ffffff",
                                color: r.activo ? "#b45309" : "#166534",
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {r.activo ? "Pausar" : "Activar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRecEditandoId(r.id);
                                setRecPartida(r.partida);
                                setRecDestino(r.destino);
                                setRecHoraSalida(r.horaSalida);
                                setRecHoraVuelta(r.horaVuelta);
                                setRecDiasSemana(r.diasSemana);
                                setRecPartidaCoord(
                                  r.partidaLat != null && r.partidaLng != null
                                    ? { lat: r.partidaLat, lng: r.partidaLng }
                                    : null
                                );
                                setRecDestinoCoord(
                                  r.destinoLat != null && r.destinoLng != null
                                    ? { lat: r.destinoLat, lng: r.destinoLng }
                                    : null
                                );
                              }}
                              style={{
                                padding: "5px 10px",
                                borderRadius: 7,
                                border: "1px solid #cbd5e1",
                                background: "#ffffff",
                                color: "#334155",
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminarViajeRecurrente(r.id)}
                              style={{
                                padding: "5px 8px",
                                borderRadius: 7,
                                border: "1px solid #fecaca",
                                background: "#fff5f5",
                                color: "#dc2626",
                                fontSize: 11.5,
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Eliminar
                            </button>
                          </div>
                        </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* FORMULARIO PARA CREAR O EDITAR VIAJE DIARIO */}
              <form
                onSubmit={handleGuardarViajeRecurrente}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: 14,
                  padding: "16px 18px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong style={{ fontSize: 14, color: "#0f172a" }}>
                    {recEditandoId ? "Editando viaje diario" : "Nuevo viaje diario automático"}
                  </strong>
                  {recEditandoId && (
                    <button
                      type="button"
                      onClick={() => abrirModalViajeDiario(vehiculoRecurrenteModal)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#64748b",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      Cancelar edición
                    </button>
                  )}
                </div>

                {/* PUNTO DE SALIDA (CON PUNTOS RÁPIDOS Y BÚSQUEDA EN ZÁRATE) */}
                {renderSelectorPartida({
                  value: recPartida,
                  onChangeText: (val) => {
                    setRecPartida(val);
                    setRecPartidaCoord(null);
                  },
                  onSelectPoint: (nombre, coord) => {
                    setRecPartida(nombre);
                    setRecPartidaCoord(coord);
                  },
                  showDropdown: mostrarDropdownRecPartida,
                  setShowDropdown: setMostrarDropdownRecPartida,
                  buscando: buscandoDireccionRecPartida,
                  resultados: resultadosDireccionRecPartida,
                  label: "Lugar de Partida (Punto A)",
                  wrapperStyle: { marginBottom: 0 },
                })}

                {/* PUNTO DE LLEGADA / DESTINO (CON DIRECCIONES RÁPIDAS Y LINK DE MAPS) */}
                {renderSelectorDestino({
                  value: recDestino,
                  onChangeText: (val) => {
                    setRecDestino(val);
                    setRecDestinoCoord(null);
                  },
                  onSelectPoint: (nombre, coord) => {
                    setRecDestino(nombre);
                    setRecDestinoCoord(coord);
                  },
                  showDropdown: mostrarDropdownRecDestino,
                  setShowDropdown: setMostrarDropdownRecDestino,
                  label: "Punto de Llegada / Destino (Punto B)",
                  wrapperStyle: { marginBottom: 0 },
                })}

                {/* HORARIOS */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Hora de Salida
                    </label>
                    <input
                      type="time"
                      required
                      value={recHoraSalida}
                      onChange={(e) => setRecHoraSalida(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: 8,
                        border: "1px solid #cbd5e1",
                        fontSize: 14,
                        fontWeight: 700,
                        background: "#ffffff",
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: "#334155", marginBottom: 6 }}>
                      Hora de Regreso
                    </label>
                    <input
                      type="time"
                      required
                      value={recHoraVuelta}
                      onChange={(e) => setRecHoraVuelta(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "9px 12px",
                        borderRadius: 8,
                        border: "1px solid #cbd5e1",
                        fontSize: 14,
                        fontWeight: 700,
                        background: "#ffffff",
                      }}
                    />
                  </div>
                </div>

                {/* CHECKS DE LUNES A DOMINGO */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <label style={{ fontSize: 12.5, fontWeight: 700, color: "#334155" }}>
                      Días de la semana (Lunes a Domingo)
                    </label>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => setRecDiasSemana([1, 2, 3, 4, 5])}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#334155",
                          cursor: "pointer",
                        }}
                      >
                        Lun a Vie
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecDiasSemana([1, 2, 3, 4, 5, 6, 0])}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#166534",
                          cursor: "pointer",
                        }}
                      >
                        Todos
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecDiasSemana([])}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#64748b",
                          cursor: "pointer",
                        }}
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(80px, 1fr))",
                      gap: 8,
                    }}
                  >
                    {DIAS_SEMANA_CONFIG.map((dia) => {
                      const marcado = recDiasSemana.includes(dia.num);
                      return (
                        <label
                          key={dia.num}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 6,
                            padding: "9px 8px",
                            borderRadius: 10,
                            border: marcado ? "1.5px solid #16a34a" : "1.5px solid #cbd5e1",
                            background: marcado ? "#dcfce7" : "#ffffff",
                            color: marcado ? "#14532d" : "#475569",
                            fontSize: 12.5,
                            fontWeight: 800,
                            cursor: "pointer",
                            userSelect: "none",
                            transition: "all 0.15s ease",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={() => toggleDiaRecurrente(dia.num)}
                            style={{
                              width: 15,
                              height: 15,
                              accentColor: "#166534",
                              cursor: "pointer",
                              margin: 0,
                            }}
                          />
                          <span>{dia.corto}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* BOTONES */}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => setVehiculoRecurrenteModal(null)}
                    style={{
                      padding: "9px 16px",
                      borderRadius: 9,
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#334155",
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Cerrar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoRecurrente}
                    style={{
                      padding: "9px 20px",
                      borderRadius: 9,
                      border: "none",
                      background: "#166534",
                      color: "#ffffff",
                      fontSize: 13,
                      fontWeight: 800,
                      cursor: guardandoRecurrente ? "wait" : "pointer",
                      boxShadow: "0 4px 12px rgba(22, 101, 52, 0.25)",
                    }}
                  >
                    {guardandoRecurrente
                      ? "Guardando..."
                      : recEditandoId
                        ? "Actualizar viaje diario"
                        : "Guardar viaje diario"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL DE DETALLE DE VIAJE REALIZADO */}
        {viajeRealizadoDetalle && (
          <div
            className="modal-backdrop"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 2050,
              background: "rgba(15, 23, 42, 0.65)",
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
                maxWidth: 680,
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#ffffff",
                borderRadius: 20,
                border: "1.5px solid #dce8df",
                padding: 26,
                boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                  paddingBottom: 12,
                  borderBottom: "1px solid #dce8df",
                }}
              >
                <div>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "3px 10px",
                      borderRadius: 999,
                      background: "#dcfce7",
                      color: "#166534",
                      fontSize: 12,
                      fontWeight: 800,
                      marginBottom: 4,
                    }}
                  >
                    REGISTRO #{viajeRealizadoDetalle.id} · VIAJE REALIZADO
                  </span>
                  <h3 style={{ margin: 0, fontSize: 20, color: "#184e2c" }}>
                    {viajeRealizadoDetalle.partida} a {viajeRealizadoDetalle.destino}
                  </h3>
                  <span style={{ fontSize: 13, color: "#527961" }}>
                    {viajeRealizadoDetalle.transporteTipo} · Salida: {viajeRealizadoDetalle.horaSalida} hs · Regreso: {viajeRealizadoDetalle.horaVuelta} hs · Fecha: {viajeRealizadoDetalle.fechaRealizacion}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setViajeRealizadoDetalle(null)}
                  className="btn-close-red"
                  aria-label="Cerrar ventana"
                  title="Cerrar"
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  padding: "10px 14px",
                  borderRadius: 10,
                  background: "#f0fdf4",
                  border: "1px solid #bbf7d0",
                  fontSize: 13,
                  color: "#166534",
                  marginBottom: 16,
                }}
              >
                Registro archivado de pasajeros ({viajeRealizadoDetalle.totalPasajeros}). Las fotos y comprobantes fueron depurados de la base de datos para optimizar espacio.
              </div>

              {(() => {
                let pasajeros: Array<{
                  id: number;
                  nombre: string;
                  dni: string;
                  telefono: string;
                  motivo: string;
                  acompanante?: boolean;
                  cantidadLugares?: number;
                }> = [];
                try {
                  pasajeros = JSON.parse(viajeRealizadoDetalle.pasajerosJson || "[]");
                } catch {
                  pasajeros = [];
                }
                if (pasajeros.length === 0) {
                  return (
                    <p style={{ color: "#64748b", margin: 0 }}>
                      No se encontraron pasajeros registrados para este viaje.
                    </p>
                  );
                }
                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {pasajeros.map((p, pIdx) => (
                      <div
                        key={p.id || pIdx}
                        style={{
                          padding: "12px 16px",
                          borderRadius: 12,
                          background: "#f8fbf9",
                          border: "1px solid #dce8df",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 12,
                          flexWrap: "wrap",
                        }}
                      >
                        <div>
                          <strong style={{ fontSize: 14, color: "#184e2c" }}>
                            {pIdx + 1}. {p.nombre || "Pasajero"}
                          </strong>
                          {p.acompanante && (
                            <span
                              style={{
                                marginLeft: 6,
                                padding: "2px 7px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 700,
                                background: "#dcfce7",
                                color: "#166534",
                                border: "1px solid #86efac",
                                display: "inline-block",
                              }}
                            >
                              2 lugares (con acompañante)
                            </span>
                          )}
                          <div style={{ fontSize: 12, color: "#527961", marginTop: 2 }}>
                            DNI: <strong>{p.dni}</strong> · Tel: <strong>{p.telefono}</strong>
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: 12,
                            background: "#e2e8f0",
                            color: "#334155",
                            padding: "4px 10px",
                            borderRadius: 999,
                            fontWeight: 700,
                          }}
                        >
                          {p.motivo}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        )}




      {/* NOTIFICACIÓN FLOTANTE (TOAST) SIEMPRE VISIBLE EN PANTALLA */}
      {alerta && (
        <div
          role="alert"
          style={{
            position: "fixed",
            top: 24,
            right: 24,
            zIndex: 99999,
            maxWidth: 480,
            width: "calc(100% - 48px)",
            padding: "16px 20px",
            borderRadius: 14,
            background: alerta.tipo === "ok" ? "#064e3b" : "#7f1d1d",
            color: "#ffffff",
            boxShadow: "0 10px 32px rgba(0,0,0,0.38), 0 2px 10px rgba(0,0,0,0.2)",
            border: `2px solid ${alerta.tipo === "ok" ? "#34d399" : "#f87171"}`,
            display: "flex",
            alignItems: "flex-start",
            gap: 14,
            animation: "fadeIn 0.25s ease-out",
          }}
        >
          <span style={{ fontSize: 22, lineHeight: 1, fontWeight: 900 }}>{alerta.tipo === "ok" ? "✓" : "!"}</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 4, letterSpacing: "-0.2px" }}>
              {alerta.tipo === "ok" ? "¡Operación Exitosa!" : "Atención: Solicitud / Viaje Rechazado"}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.45, opacity: 0.95, fontWeight: 500 }}>
              {alerta.texto}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAlerta(null)}
            title="Cerrar notificación"
            style={{
              background: "rgba(255,255,255,0.2)",
              border: "none",
              borderRadius: 6,
              color: "#ffffff",
              width: 26,
              height: 26,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              fontWeight: 800,
              fontSize: 14,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {cargando ? (
        <div
          style={{
            padding: "80px 24px",
            textAlign: "center",
            background: "#ffffff",
            color: "#64748b",
            fontWeight: 600,
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              border: "3px solid #166534",
              borderRightColor: "transparent",
              borderRadius: "50%",
              animation: "spinSlow 0.7s linear infinite",
              margin: "0 auto 16px",
            }}
          />
          Cargando panel de administración...
        </div>
      ) : (
        <div className="admin-layout-container">
          {/* BARRA LATERAL (SIDEBAR) MINIMALISTA EN VERDE CLARO */}
          <aside className="admin-sidebar">
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {/* LOGO / BRANDING MINIMALISTA */}
              <div style={{ padding: "4px 8px 16px", borderBottom: "1px solid #dcfce7" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 9,
                      background: "#166534",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 900,
                      fontSize: 13,
                      letterSpacing: "0.5px",
                      boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
                    }}
                  >
                    CEZ
                  </div>
                  <div>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        color: "#15803d",
                        textTransform: "uppercase",
                        letterSpacing: "1.2px",
                      }}
                    >
                      Servicios Sociales
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: "#0f172a", lineHeight: 1.15 }}>
                      Administración
                    </div>
                  </div>
                </div>
              </div>

              {/* LISTA DE MÓDULOS EN BARRA LATERAL */}
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    color: "#475569",
                    textTransform: "uppercase",
                    letterSpacing: "1.2px",
                    padding: "0 10px 4px",
                  }}
                >
                  Módulos del Sistema
                </span>

                {/* Módulo 1 */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("1")}
                  className={`admin-nav-btn ${seccionActiva === "1" ? "active" : ""}`}
                  title="Crear un nuevo viaje diario o programar recorrido"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="8" x2="12" y2="16" />
                      <line x1="8" y1="12" x2="16" y2="12" />
                    </svg>
                    <span>1. Crear Viaje</span>
                  </div>
                </button>

                {/* Módulo 2 */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("2")}
                  className={`admin-nav-btn ${seccionActiva === "2" ? "active" : ""}`}
                  title="Ver los viajes programados y activos de hoy"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span>2. Viajes de Hoy</span>
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: "1px 7px",
                      borderRadius: 999,
                      background: seccionActiva === "2" ? "#14532d" : "#dcfce7",
                      color: seccionActiva === "2" ? "#ffffff" : "#166534",
                    }}
                  >
                    {viajesDiarios.length}
                  </span>
                </button>

                {/* Módulo 3 */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("3")}
                  className={`admin-nav-btn ${seccionActiva === "3" ? "active" : ""}`}
                  title="Solicitudes especiales y viajes a demanda para asignar"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
                    </svg>
                    <span>3. Solicitudes</span>
                  </div>
                  {cantSolicitudesEspecialesPend > 0 ? (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: "1px 6px",
                        borderRadius: 999,
                        background: "#ef4444",
                        color: "#ffffff",
                      }}
                    >
                      {cantSolicitudesEspecialesPend}
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "1px 7px",
                        borderRadius: 999,
                        background: seccionActiva === "3" ? "#14532d" : "#dcfce7",
                        color: seccionActiva === "3" ? "#ffffff" : "#166534",
                      }}
                    >
                      0
                    </span>
                  )}
                </button>

                {/* Módulo 4 */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("4")}
                  className={`admin-nav-btn ${seccionActiva === "4" ? "active" : ""}`}
                  title="Listado de pasajeros por viaje, orden de retiro manual y exportación"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                    <span>4. Pasajeros</span>
                  </div>
                  {cantPendientesConViaje > 0 ? (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        padding: "1px 6px",
                        borderRadius: 999,
                        background: "#ef4444",
                        color: "#ffffff",
                      }}
                    >
                      {cantPendientesConViaje} pend.
                    </span>
                  ) : (
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "1px 7px",
                        borderRadius: 999,
                        background: seccionActiva === "4" ? "#14532d" : "#dcfce7",
                        color: seccionActiva === "4" ? "#ffffff" : "#166534",
                      }}
                    >
                      {ordenesConViaje.length}
                    </span>
                  )}
                </button>

                {/* Módulo 5 */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("5")}
                  className={`admin-nav-btn ${seccionActiva === "5" ? "active" : ""}`}
                  title="Historial de viajes concluidos y registro archivado"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span>5. Historial</span>
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "1px 7px",
                      borderRadius: 999,
                      background: seccionActiva === "5" ? "#14532d" : "#dcfce7",
                      color: seccionActiva === "5" ? "#ffffff" : "#166534",
                    }}
                  >
                    {viajesRealizados.length}
                  </span>
                </button>

                {/* Módulo 6 */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("6")}
                  className={`admin-nav-btn ${seccionActiva === "6" ? "active" : ""}`}
                  title="Gestión de flota y vehículos de la cooperativa"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="1" y="3" width="15" height="13" />
                      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                      <circle cx="5.5" cy="18.5" r="2.5" />
                      <circle cx="18.5" cy="18.5" r="2.5" />
                    </svg>
                    <span>6. Flota</span>
                  </div>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: "1px 7px",
                      borderRadius: 999,
                      background: seccionActiva === "6" ? "#14532d" : "#dcfce7",
                      color: seccionActiva === "6" ? "#ffffff" : "#166534",
                    }}
                  >
                    {transportes.length}
                  </span>
                </button>

                {/* Módulo Direcciones Rápidas de Google Maps */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("8")}
                  className={`admin-nav-btn ${seccionActiva === "8" ? "active" : ""}`}
                  title="Gestión de destinos frecuentes guardados desde links de Google Maps"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>7. Direcciones Rápidas</span>
                  </div>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: "1px 6px",
                      borderRadius: 4,
                      background: seccionActiva === "8" ? "#14532d" : "#e0f2fe",
                      color: seccionActiva === "8" ? "#ffffff" : "#0369a1",
                    }}
                  >
                    {direccionesRapidas.length}
                  </span>
                </button>

                {/* Módulo Hoja de Ruta y Mapa de Recorridos */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva("9")}
                  className={`admin-nav-btn ${seccionActiva === "9" ? "active" : ""}`}
                  title="Trazado de recorrido por calles, optimización de ruta más corta desde CEZ y Google Maps"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="3 11 22 2 13 21 11 13 3 11" />
                    </svg>
                    <span>8. Hoja de Ruta</span>
                  </div>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      padding: "1px 6px",
                      borderRadius: 4,
                      background: seccionActiva === "9" ? "#14532d" : "#fef3c7",
                      color: seccionActiva === "9" ? "#ffffff" : "#92400e",
                    }}
                  >
                    Rutas
                  </span>
                </button>

                {/* Separador minimalista */}
                <div style={{ height: 1, background: "#dcfce7", margin: "10px 4px" }} />

                {/* Vista General */}
                <button
                  type="button"
                  onClick={() => setSeccionActiva(seccionActiva === "todas" ? "2" : "todas")}
                  className={`admin-nav-btn ${seccionActiva === "todas" ? "active" : ""}`}
                  title="Ver todos los módulos en una sola pantalla continua"
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="7" height="7" />
                      <rect x="14" y="3" width="7" height="7" />
                      <rect x="14" y="14" width="7" height="7" />
                      <rect x="3" y="14" width="7" height="7" />
                    </svg>
                    <span>Vista General</span>
                  </div>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: "1px 6px",
                      borderRadius: 4,
                      background: seccionActiva === "todas" ? "#14532d" : "#e2f7e7",
                      color: seccionActiva === "todas" ? "#ffffff" : "#166534",
                    }}
                  >
                    {seccionActiva === "todas" ? "Activo" : "Todos"}
                  </span>
                </button>
              </div>
            </div>

            {/* PIE DE SIDEBAR: ENLACE AL SITIO WEB */}
            <div style={{ paddingTop: 16, borderTop: "1px solid #dcfce7" }}>
              <Link
                href="/viajes"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "9px 12px",
                  borderRadius: 8,
                  textDecoration: "none",
                  color: "#166534",
                  fontSize: 12.5,
                  fontWeight: 700,
                  background: "#ffffff",
                  border: "1px solid #bbf7d0",
                  transition: "all 0.15s ease",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
                }}
              >
                <span>← Volver al sitio web</span>
                <span style={{ fontSize: 11, opacity: 0.7 }}>↗</span>
              </Link>
            </div>
          </aside>

          {/* ÁREA PRINCIPAL DE CONTENIDO */}
          <div className="admin-main-area">
            {/* ENCABEZADO MINIMALISTA DE LA SECCIÓN ACTIVA */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginBottom: 24,
                paddingBottom: 16,
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#166534",
                    textTransform: "uppercase",
                    letterSpacing: "1px",
                  }}
                >
                  {seccionActiva === "1"
                    ? "Módulo 01 · Crear Viaje"
                    : seccionActiva === "2"
                    ? "Módulo 02 · Viajes de Hoy"
                    : seccionActiva === "3"
                    ? "Módulo 03 · Solicitudes Especiales"
                    : seccionActiva === "4"
                    ? "Módulo 04 · Pasajeros por Viaje"
                    : seccionActiva === "5"
                    ? "Módulo 05 · Historial Concluidos"
                    : seccionActiva === "6"
                    ? "Módulo 06 · Control de Flota"
                    : seccionActiva === "8"
                    ? "Módulo 07 · Direcciones Rápidas"
                    : seccionActiva === "9"
                    ? "Módulo 08 · Hoja de Ruta y Mapa de Recorridos"
                    : "Vista General · Todos los Módulos"}
                </span>
                <h1
                  style={{
                    margin: "2px 0 0",
                    fontSize: 22,
                    fontWeight: 800,
                    color: "#0f172a",
                    letterSpacing: "-0.4px",
                  }}
                >
                  {seccionActiva === "1"
                    ? "Programación de Nuevo Viaje"
                    : seccionActiva === "2"
                    ? "Servicios y Viajes Activos de Hoy"
                    : seccionActiva === "3"
                    ? "Solicitudes Entrantes y Asignación"
                    : seccionActiva === "4"
                    ? "Pasajeros por Viaje e Itinerario"
                    : seccionActiva === "5"
                    ? "Registro Histórico de Viajes Concluidos"
                    : seccionActiva === "6"
                    ? "Control de Flota y Vehículos"
                    : seccionActiva === "8"
                    ? "Direcciones Rápidas y Hospitales desde Google Maps"
                    : seccionActiva === "9"
                    ? "Hoja de Ruta, Mapa y Ruta Más Corta desde CEZ"
                    : "Panel de Administración Integral"}
                </h1>
              </div>

              {/* ACCIONES RÁPIDAS EN CABECERA */}
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>

                {seccionActiva !== "1" && (
                  <button
                    type="button"
                    onClick={() => setSeccionActiva("1")}
                    style={{
                      padding: "8px 14px",
                      borderRadius: 8,
                      border: "none",
                      background: "#166534",
                      color: "#ffffff",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      boxShadow: "0 2px 6px rgba(22, 101, 52, 0.15)",
                    }}
                  >
                    <span>+</span>
                    <span>Nuevo Viaje</span>
                  </button>
                )}

                {seccionActiva !== "todas" ? (
                  <button
                    type="button"
                    onClick={() => setSeccionActiva("todas")}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#475569",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Ver todo
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSeccionActiva("2")}
                    style={{
                      padding: "7px 12px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#475569",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Salir de vista general
                  </button>
                )}
              </div>
            </div>

            {/* ERROR DE BASE DE DATOS SI EXISTE */}
            {diagnosticoSistema?.dbError && (
              <div
                style={{
                  padding: "12px 16px",
                  marginBottom: 16,
                  borderRadius: 10,
                  background: "#fef2f2",
                  color: "#991b1b",
                  border: "1.5px solid #f87171",
                  fontWeight: 700,
                  fontSize: 13,
                }}
              >
                ⚠ Problema de conexión/esquema con PostgreSQL: {diagnosticoSistema.dbError}
              </div>
            )}

            {/* ALERTA INFORMATIVA SI EXISTE */}
            {alerta && (
              <div
                className="alert-banner"
                style={{
                  padding: "12px 16px",
                  marginBottom: 20,
                  borderRadius: 10,
                  background: alerta.tipo === "ok" ? "#f0fdf4" : "#fef2f2",
                  color: alerta.tipo === "ok" ? "#166534" : "#991b1b",
                  border: `1px solid ${alerta.tipo === "ok" ? "#bbf7d0" : "#fecaca"}`,
                  fontWeight: 600,
                  fontSize: 13.5,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>{alerta.texto}</span>
                <button
                  type="button"
                  onClick={() => setAlerta(null)}
                  style={{
                    background: "transparent",
                    border: "none",
                    fontWeight: 800,
                    cursor: "pointer",
                    color: "inherit",
                    fontSize: 15,
                  }}
                >
                  ✕
                </button>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
{/* SECCIÓN 1: Crear Viaje + Botones Rápidos de Salidas/Llegadas Comunes + Mapa con Buscador */}
          {(seccionActiva === "1" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-1"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
                background: "#ffffff",
                borderRadius: 16,
                border: "1.5px solid #e2e8f0",
                padding: "22px 20px",
                boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                  marginBottom: 16,
                }}
              >
                <div>
                  <h2 style={{ margin: "0 0 2px", fontSize: 18, fontWeight: 800, color: "#0f172a" }}>
                    1. Programar Nuevo Viaje
                  </h2>
                  <span style={{ fontSize: 13, color: "#64748b" }}>
                    Configure horarios, móvil y paradas del recorrido.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSeccionActiva("6")}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    color: "#0f172a",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <IconCar size={13} color="#0f172a" />
                  <span>Ver flota ({transportes.length})</span>
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
                  gap: 24,
                  alignItems: "start",
                }}
              >
                <form onSubmit={handleCrearViaje}>
                  {/* MODALIDAD DE SERVICIO: PROGRAMADO VS EXCLUSIVO */}
                  <div className="form-field">
                    <label className="form-label">Modalidad del Servicio</label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 4 }}>
                      <button
                        type="button"
                        onClick={() => setEsExclusivoNuevoViaje(false)}
                        style={{
                          padding: "8px 12px",
                          borderRadius: 9,
                          border: !esExclusivoNuevoViaje ? "2px solid #16a34a" : "1.5px solid #cbd5e1",
                          background: !esExclusivoNuevoViaje ? "#f0fdf4" : "#ffffff",
                          color: !esExclusivoNuevoViaje ? "#166534" : "#475569",
                          fontWeight: 700,
                          fontSize: 12.5,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                          transition: "all 0.15s ease",
                        }}
                      >
                        <IconBus size={14} color={!esExclusivoNuevoViaje ? "#166534" : "#475569"} />
                        <span>Programado (Abierto)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEsExclusivoNuevoViaje(true)}
                        style={{
                          padding: "8px 12px",
                          borderRadius: 9,
                          border: esExclusivoNuevoViaje ? "2px solid #9333ea" : "1.5px solid #cbd5e1",
                          background: esExclusivoNuevoViaje ? "#faf5ff" : "#ffffff",
                          color: esExclusivoNuevoViaje ? "#6b21a8" : "#475569",
                          fontWeight: 700,
                          fontSize: 12.5,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 6,
                          transition: "all 0.15s ease",
                        }}
                      >
                        <IconStar size={14} color={esExclusivoNuevoViaje ? "#6b21a8" : "#475569"} />
                        <span>Exclusivo (A Demanda)</span>
                      </button>
                    </div>

                    {esExclusivoNuevoViaje && (
                      <div
                        style={{
                          marginTop: 12,
                          padding: "16px",
                          borderRadius: 14,
                          background: "#faf5ff",
                          border: "2px solid #c084fc",
                          display: "flex",
                          flexDirection: "column",
                          gap: 12,
                          boxShadow: "0 4px 14px rgba(147, 51, 234, 0.08)",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <IconUser size={18} color="#6b21a8" />
                          <div>
                            <strong style={{ fontSize: 13.5, color: "#6b21a8", display: "block" }}>
                              Pasajero Titular del Traslado Exclusivo
                            </strong>
                            <span style={{ fontSize: 11.5, color: "#7e22ce" }}>
                              Vincule un usuario o ingrese su correo de contacto.
                            </span>
                          </div>
                        </div>

                        {/* SELECTOR DE USUARIO DEL SISTEMA */}
                        <div className="form-field" style={{ margin: 0 }}>
                          <label className="form-label" style={{ fontWeight: 800, color: "#581c87" }}>
                            Seleccionar Usuario / Gmail del Sistema:
                          </label>
                          <select
                            className="form-input"
                            value={usuarioExclusivoSeleccionadoId}
                            onChange={(e) => handleSeleccionarUsuarioExclusivo(e.target.value)}
                            style={{
                              borderColor: "#c084fc",
                              background: "#ffffff",
                              fontWeight: 600,
                              fontSize: 13,
                            }}
                            required
                          >
                            <option value="">-- Elija un usuario registrado ({usuarios.length} disponibles) --</option>
                            {usuarios.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.nombre} · {u.gmail}
                              </option>
                            ))}
                            <option value="OTRO">+ Ingresar otro correo Gmail manualmente</option>
                          </select>
                        </div>

                        {/* Campo de Gmail si eligió manual o para editar */}
                        {(usuarioExclusivoSeleccionadoId === "OTRO" || !usuarioExclusivoSeleccionadoId) && (
                          <div className="form-field" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontWeight: 700 }}>
                              Correo Gmail del Pasajero
                            </label>
                            <input
                              type="email"
                              required={esExclusivoNuevoViaje}
                              className="form-input"
                              placeholder="ejemplo@gmail.com"
                              value={pasajeroExclusivoGmail}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPasajeroExclusivoGmail(val);
                                const ordenPrevia = ordenes.find(
                                  (o) => o.gmail && o.gmail.toLowerCase().trim() === val.toLowerCase().trim()
                                );
                                if (ordenPrevia) {
                                  if (!pasajeroExclusivoNombre) setPasajeroExclusivoNombre(ordenPrevia.nombre);
                                  if (!pasajeroExclusivoDni) setPasajeroExclusivoDni(ordenPrevia.dni);
                                  if (!pasajeroExclusivoTelefono) setPasajeroExclusivoTelefono(ordenPrevia.telefono || "");
                                }
                              }}
                            />
                          </div>
                        )}

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                          <div className="form-field" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontWeight: 700 }}>
                              Nombre y Apellido
                            </label>
                            <input
                              type="text"
                              required={esExclusivoNuevoViaje}
                              className="form-input"
                              placeholder="Nombre del pasajero"
                              value={pasajeroExclusivoNombre}
                              onChange={(e) => setPasajeroExclusivoNombre(e.target.value)}
                            />
                          </div>

                          <div className="form-field" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontWeight: 700 }}>
                              Documento (DNI)
                            </label>
                            <input
                              type="text"
                              className="form-input"
                              placeholder="DNI del titular"
                              value={pasajeroExclusivoDni}
                              onChange={(e) => setPasajeroExclusivoDni(e.target.value)}
                            />
                          </div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                          <div className="form-field" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontWeight: 700 }}>
                              Teléfono de Contacto
                            </label>
                            <input
                              type="tel"
                              className="form-input"
                              placeholder="Ej: 3487 123456"
                              value={pasajeroExclusivoTelefono}
                              onChange={(e) => setPasajeroExclusivoTelefono(e.target.value)}
                            />
                          </div>

                          <div className="form-field" style={{ margin: 0 }}>
                            <label className="form-label" style={{ fontWeight: 700 }}>
                              Lugares Requeridos
                            </label>
                            <select
                              className="form-input"
                              value={pasajeroExclusivoAcompanante ? "2" : "1"}
                              onChange={(e) => setPasajeroExclusivoAcompanante(e.target.value === "2")}
                            >
                              <option value="1">1 Lugar (Individual)</option>
                              <option value="2">2 Lugares (Con Acompañante)</option>
                            </select>
                          </div>
                        </div>

                        {/* Opciones de notificación y solicitud de datos */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              fontSize: 12.5,
                              color: "#4c1d95",
                              cursor: "pointer",
                              fontWeight: 700,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={enviarEmailExclusivo}
                              onChange={(e) => setEnviarEmailExclusivo(e.target.checked)}
                            />
                            <span>Enviar confirmación por correo al titular</span>
                          </label>

                          {(!pasajeroExclusivoDni || pasajeroExclusivoDni === "A completar") ? (
                            <div
                              style={{
                                padding: "8px 12px",
                                background: "#fffbeb",
                                borderRadius: 8,
                                border: "1px solid #fde68a",
                                fontSize: 12,
                                color: "#92400e",
                              }}
                            >
                              <strong>DNI pendiente:</strong> Se solicitará al pasajero corroborar sus datos antes del viaje.
                            </div>
                          ) : (
                            <label
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                fontSize: 12,
                                color: "#6b21a8",
                                cursor: "pointer",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={solicitarDatosExclusivo}
                                onChange={(e) => setSolicitarDatosExclusivo(e.target.checked)}
                              />
                              <span>Solicitar al pasajero que corrobore sus datos en el correo</span>
                            </label>
                          )}
                        </div>

                        {/* Checkbox de publicación en web */}
                        <div
                          style={{
                            marginTop: 4,
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: publicoEnWebNuevoViaje ? "#ecfeff" : "#f1f5f9",
                            border: `1.5px solid ${publicoEnWebNuevoViaje ? "#06b6d4" : "#cbd5e1"}`,
                            display: "flex",
                            alignItems: "flex-start",
                            gap: 10,
                            cursor: "pointer",
                          }}
                          onClick={() => setPublicoEnWebNuevoViaje(!publicoEnWebNuevoViaje)}
                        >
                          <input
                            type="checkbox"
                            id="checkPublicoWebNuevoViaje"
                            checked={publicoEnWebNuevoViaje}
                            onChange={(e) => setPublicoEnWebNuevoViaje(e.target.checked)}
                            style={{ marginTop: 2, cursor: "pointer", width: 16, height: 16 }}
                          />
                          <div>
                            <label
                              htmlFor="checkPublicoWebNuevoViaje"
                              style={{
                                fontWeight: 700,
                                fontSize: 12.5,
                                color: publicoEnWebNuevoViaje ? "#0e7490" : "#1e293b",
                                cursor: "pointer",
                                display: "block",
                              }}
                            >
                              Publicar en /viajes para abrir cupos remanentes a otros socios
                            </label>
                            <span style={{ fontSize: 11, color: "#64748b", marginTop: 2, display: "block" }}>
                              {publicoEnWebNuevoViaje
                                ? "Visible en el portal público para recibir reservas en asientos libres."
                                : "Traslado privado exclusivo para este pasajero."}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="form-field">
                    <label className="form-label">Vehículo asignado</label>
                    <select
                      className="form-input"
                      value={transporteId}
                      onChange={(e) => setTransporteId(Number(e.target.value))}
                    >
                      {transportes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.tipo} ({t.lugaresDisp} asientos disponibles)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* LUGAR DE PARTIDA CON MENÚ DESPLEGABLE DE LUGARES FRECUENTES Y BÚSQUEDA DE DOMICILIO EN ZÁRATE */}
                  {renderSelectorPartida({
                    value: partida,
                    onChangeText: (val) => setPartida(val),
                    onSelectPoint: (nombre, coord) => {
                      setPartida(nombre);
                      setPartidaCoord(coord);
                    },
                    showDropdown: mostrarDropdownPartida,
                    setShowDropdown: setMostrarDropdownPartida,
                    buscando: buscandoDireccionPartida,
                    resultados: resultadosDireccionPartida,
                    mostrarNotaTolerancia: true,
                  })}

                  {/* PUNTO DE LLEGADA CON MENÚ DESPLEGABLE DE LUGARES FRECUENTES */}
                  {renderSelectorDestino({
                    value: destino,
                    onChangeText: (val) => setDestino(val),
                    onSelectPoint: (nombre, coord) => {
                      setDestino(nombre);
                      setDestinoCoord(coord);
                    },
                    showDropdown: mostrarDropdownDestino,
                    setShowDropdown: setMostrarDropdownDestino,
                  })}

                  <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 12 }}>
                    <div className="form-field">
                      <label className="form-label">Fecha del Viaje</label>
                      <input
                        type="date"
                        required
                        className="form-input"
                        value={fechaViaje}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => setFechaViaje(e.target.value)}
                      />
                    </div>

                    <div className="form-field">
                      <label className="form-label">Hora de Salida</label>
                      <input
                        type="time"
                        required
                        className="form-input"
                        value={horaSalida}
                        onChange={(e) => setHoraSalida(e.target.value)}
                      />
                    </div>

                    <div className="form-field">
                      <label className="form-label">Hora de Regreso</label>
                      <input
                        type="time"
                        required
                        className="form-input"
                        value={horaVuelta}
                        onChange={(e) => setHoraVuelta(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* ALERTA DE CONFLICTO DE VEHÍCULO O DISPONIBILIDAD */}
                  {conflictoSeleccionado ? (
                    <div
                      style={{
                        background: "#fef2f2",
                        border: "1.5px solid #ef4444",
                        borderRadius: 10,
                        padding: "10px 14px",
                        fontSize: 12.5,
                        color: "#991b1b",
                        marginBottom: 16,
                        lineHeight: 1.4,
                      }}
                    >
                      <strong>Conflicto detectado:</strong> Este móvil ya tiene un viaje para el día <strong>{fechaViaje}</strong> ({conflictoSeleccionado.horaSalida} a {conflictoSeleccionado.horaVuelta} hs).
                    </div>
                  ) : (
                    <div
                      style={{
                        background: "#f0fdf4",
                        border: "1px solid #bbf7d0",
                        borderRadius: 8,
                        padding: "8px 12px",
                        fontSize: 12,
                        color: "#166534",
                        marginBottom: 16,
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#16a34a", display: "inline-block" }} />
                      <span>
                        Móvil disponible para el día {fechaViaje} de {horaSalida} a {horaVuelta} hs.
                      </span>
                    </div>
                  )}

                  {/* NOTIFICACIÓN INLINE EN EL PROPIO FORMULARIO */}
                  {alerta && (
                    <div
                      style={{
                        padding: "10px 14px",
                        borderRadius: 8,
                        background: alerta.tipo === "ok" ? "#ecfdf5" : "#fef2f2",
                        border: `1px solid ${alerta.tipo === "ok" ? "#86efac" : "#fca5a5"}`,
                        color: alerta.tipo === "ok" ? "#166534" : "#991b1b",
                        marginBottom: 16,
                        fontSize: 13,
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <span>{alerta.texto}</span>
                      <button
                        type="button"
                        onClick={() => setAlerta(null)}
                        style={{
                          background: "transparent",
                          border: "none",
                          cursor: "pointer",
                          fontSize: 14,
                          color: "inherit",
                          fontWeight: 800,
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn-primary"
                    style={{
                      background: conflictoSeleccionado ? "#dc2626" : undefined,
                      cursor: "pointer",
                      width: "100%",
                      padding: "12px 20px",
                      fontSize: 14,
                      fontWeight: 700,
                    }}
                  >
                    {conflictoSeleccionado ? "Publicar Viaje (con conflicto)" : "Publicar Viaje"}
                  </button>
                </form>

                <div>
                  <MapaTrayecto
                    editable={true}
                    partidaNombre={partida || "Partida"}
                    destinoNombre={destino || "Llegada"}
                    partidaCoord={partidaCoord}
                    destinoCoord={destinoCoord}
                    altura={340}
                    onChangePartida={(coord, direccion) => {
                      setPartidaCoord(coord);
                      if (direccion) {
                        setPartida(direccion);
                      }
                    }}
                    onChangeDestino={(coord, direccion) => {
                      setDestinoCoord(coord);
                      if (direccion) {
                        setDestino(direccion);
                      }
                    }}
                  />
                </div>
              </div>
            </section>
          )}



          {/* SECCIÓN 2: VIAJES DEL DÍA - SEPARACIÓN EN SECCIONES DISTINTAS */}
          {(seccionActiva === "2" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-2"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
                background: "#ffffff",
                borderRadius: 16,
                border: "1.5px solid #e2e8f0",
                padding: "24px 22px",
                boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
              }}
            >
              {/* ENCABEZADO GENERAL DEL MÓDULO 2 */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 20,
                  paddingBottom: 16,
                  borderBottom: "1.5px solid #e2e8f0",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <h2 style={{ margin: 0, fontSize: 19, fontWeight: 800, color: "#0f172a" }}>
                      2. Servicios y Viajes Programados ({viajesDiarios.length})
                    </h2>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: "#dcfce7",
                        color: "#166534",
                        border: "1px solid #86efac",
                      }}
                    >
                      {viajesRegulares.length} programados
                    </span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: "#f3e8ff",
                        color: "#6b21a8",
                        border: "1px solid #d8b4fe",
                      }}
                    >
                      {viajesExclusivos.length} exclusivos
                    </span>
                  </div>
                  <span style={{ fontSize: 13, color: "#64748b", marginTop: 3, display: "block" }}>
                    Cronograma de viajes abiertos y traslados exclusivos a demanda (hoy y próximos 15 días).
                  </span>
                </div>

                {/* FILTROS DE VISUALIZACIÓN */}
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginRight: 2 }}>
                    Vista:
                  </span>
                  <button
                    type="button"
                    onClick={() => setFiltroTipoViaje("todos")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: filtroTipoViaje === "todos" ? "1.5px solid #0f172a" : "1px solid #cbd5e1",
                      background: filtroTipoViaje === "todos" ? "#0f172a" : "#ffffff",
                      color: filtroTipoViaje === "todos" ? "#ffffff" : "#334155",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Todos ({viajesDiarios.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroTipoViaje("programados")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: filtroTipoViaje === "programados" ? "1.5px solid #16a34a" : "1px solid #cbd5e1",
                      background: filtroTipoViaje === "programados" ? "#16a34a" : "#ffffff",
                      color: filtroTipoViaje === "programados" ? "#ffffff" : "#166534",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <IconBus size={13} color={filtroTipoViaje === "programados" ? "#ffffff" : "#166534"} />
                    <span>Programados ({viajesRegulares.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroTipoViaje("exclusivos")}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: filtroTipoViaje === "exclusivos" ? "1.5px solid #9333ea" : "1px solid #cbd5e1",
                      background: filtroTipoViaje === "exclusivos" ? "#9333ea" : "#ffffff",
                      color: filtroTipoViaje === "exclusivos" ? "#ffffff" : "#7e22ce",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <IconStar size={13} color={filtroTipoViaje === "exclusivos" ? "#ffffff" : "#7e22ce"} />
                    <span>Exclusivos ({viajesExclusivos.length})</span>
                  </button>
                </div>
              </div>

              {/* CRONOGRAMA HORARIO DE LA FLOTA EN TIEMPO REAL (OCUPACIÓN DE TAL HORA A TAL HORA) */}
              <CronogramaFlotaHoy
                transportes={transportes}
                viajesDiarios={viajesDiarios}
                ordenes={ordenes}
                onSeleccionarViaje={(viajeId) => {
                  const v = viajesDiarios.find((item) => item.id === viajeId);
                  if (v) {
                    if (v.esExclusivo && filtroTipoViaje === "programados") {
                      setFiltroTipoViaje("todos");
                    } else if (!v.esExclusivo && filtroTipoViaje === "exclusivos") {
                      setFiltroTipoViaje("todos");
                    }
                  }
                  setTimeout(() => {
                    const elem = document.getElementById(`viaje-tarjeta-${viajeId}`);
                    if (elem) {
                      elem.scrollIntoView({ behavior: "smooth", block: "center" });
                      elem.style.boxShadow = "0 0 0 3px #16a34a, 0 10px 25px rgba(22, 163, 74, 0.25)";
                      setTimeout(() => {
                        elem.style.boxShadow = "";
                      }, 2500);
                    }
                  }, 50);
                }}
              />

              {/* CONTENIDO DE VIAJES: ESTRUCTURA LIMPIA Y MINIMALISTA */}
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {/* SUBSECCIÓN 1: VIAJES PROGRAMADOS REGULARES */}
                {(filtroTipoViaje === "todos" || filtroTipoViaje === "programados") && (
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        marginBottom: 10,
                        paddingBottom: 8,
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <IconBus size={16} color="#166534" />
                        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                          Viajes Programados
                        </h3>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: 6,
                            background: "#dcfce7",
                            color: "#166534",
                          }}
                        >
                          {viajesRegulares.length} en cronograma
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSeccionActiva("1")}
                        style={{
                          padding: "5px 12px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          color: "#166534",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        + Nuevo viaje
                      </button>
                    </div>

                    {viajesRegulares.length === 0 ? (
                      <div
                        style={{
                          padding: "16px",
                          borderRadius: 8,
                          background: "#f8fafc",
                          border: "1px dashed #cbd5e1",
                          color: "#64748b",
                          fontSize: 12.5,
                          textAlign: "center",
                        }}
                      >
                        No hay viajes programados activos para hoy.
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {viajesRegulares.map((v, i) => renderTarjetaViajeModulo2(v, i))}
                      </div>
                    )}
                  </div>
                )}

                {/* SUBSECCIÓN 2: TRASLADOS EXCLUSIVOS A DEMANDA */}
                {(filtroTipoViaje === "todos" || filtroTipoViaje === "exclusivos") && (
                  <div style={{ marginTop: 6 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 10,
                        marginBottom: 10,
                        paddingBottom: 8,
                        borderBottom: "1px solid #e2e8f0",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <IconStar size={16} color="#7e22ce" />
                        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "#0f172a" }}>
                          Traslados Exclusivos
                        </h3>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: 6,
                            background: "#f3e8ff",
                            color: "#7e22ce",
                          }}
                        >
                          {viajesExclusivos.length} activos
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSeccionActiva("3")}
                        style={{
                          padding: "5px 12px",
                          borderRadius: 6,
                          border: "1px solid #cbd5e1",
                          background: "#ffffff",
                          color: "#7e22ce",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        Ver solicitudes (Módulo 3) →
                      </button>
                    </div>

                    {viajesExclusivos.length === 0 ? (
                      <div
                        style={{
                          padding: "16px",
                          borderRadius: 8,
                          background: "#f8fafc",
                          border: "1px dashed #cbd5e1",
                          color: "#64748b",
                          fontSize: 12.5,
                          textAlign: "center",
                        }}
                      >
                        No hay traslados exclusivos activos para hoy.
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {viajesExclusivos.map((v, i) => renderTarjetaViajeModulo2(v, i))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}



          {/* MÓDULO 3: SOLICITUDES DE VIAJES ENTRANTES (A DEMANDA / ESPECIALES) */}
          {(seccionActiva === "3" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-3"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
                background: "#ffffff",
                borderRadius: 14,
                border: "1px solid #e2e8f0",
                padding: "24px 22px",
                boxShadow: "0 4px 18px rgba(22, 101, 52, 0.05)",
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
                  <h2 style={{ margin: "0 0 2px", fontSize: 19, fontWeight: 800, color: "#0f172a" }}>
                    3. Solicitudes Entrantes ({solicitudesEspeciales.length})
                  </h2>
                  <span style={{ fontSize: 13, color: "#64748b" }}>
                    Solicitudes a demanda para asignar a un viaje o crear servicio exclusivo.
                  </span>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {solicitudesEspeciales.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleVaciarSolicitudes(true)}
                      title="Elimina estas solicitudes pendientes sin viaje asignado"
                      style={{
                        padding: "7px 14px",
                        borderRadius: 8,
                        border: "1px solid #fecaca",
                        background: "#fee2e2",
                        color: "#991b1b",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <IconTrash size={13} color="#991b1b" />
                      <span>Vaciar solicitudes ({solicitudesEspeciales.length})</span>
                    </button>
                  )}
                </div>
              </div>

              {solicitudesEspeciales.length === 0 ? (
                <div
                  style={{
                    padding: "32px 20px",
                    borderRadius: 12,
                    background: "#f8fafc",
                    border: "1px dashed #cbd5e1",
                    color: "#64748b",
                    textAlign: "center",
                  }}
                >
                  <strong style={{ display: "block", fontSize: 14, color: "#0f172a", marginBottom: 4 }}>
                    No hay solicitudes entrantes pendientes
                  </strong>
                  <span style={{ fontSize: 12.5 }}>
                    Las solicitudes a demanda realizadas por los usuarios aparecerán aquí para asignarles un viaje.
                  </span>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                  {solicitudesEspeciales.map((o) => {
                    const badge = badgeEstiloEstado(o.estado);
                    const cantImgs = parsearImagenesOrden(o.imagenes).length;
                    const viajeSeleccionadoAsignar = viajesAsignarStore[o.id] || "";

                    return (
                      <div
                        key={o.id}
                        className="interactive-card"
                        style={{
                          borderRadius: 14,
                          border: "1.5px solid #cbd5e1",
                          background: "#ffffff",
                          padding: "16px 18px",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                        }}
                      >
                        {/* Cabecera de la solicitud */}
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: 10,
                            paddingBottom: 12,
                            borderBottom: "1px solid #f1f5f9",
                            marginBottom: 12,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            <span
                              style={{
                                padding: "3px 8px",
                                borderRadius: 6,
                                background: "#0f172a",
                                color: "#ffffff",
                                fontSize: 11,
                                fontWeight: 800,
                              }}
                            >
                              ORDEN #{o.id}
                            </span>
                            <span style={{ fontSize: 13, color: "#64748b" }}>
                              Fecha requerida: <strong>{o.fecha || "Hoy"}</strong> · Salida: <strong>{o.horaSalida} hs</strong>
                            </span>
                            <span
                              style={{
                                padding: "3px 10px",
                                borderRadius: 999,
                                fontSize: 11,
                                fontWeight: 800,
                                background: badge.bg,
                                color: badge.color,
                                border: `1px solid ${badge.border}`,
                              }}
                            >
                              {badge.label}
                            </span>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <button
                              type="button"
                              onClick={() => setOrdenDetallada(o)}
                              style={{
                                padding: "6px 12px",
                                borderRadius: 8,
                                border: "1px solid #cbd5e1",
                                background: "#ffffff",
                                color: "#0f172a",
                                fontWeight: 700,
                                fontSize: 12,
                                cursor: "pointer",
                              }}
                            >
                              Ver ficha completa {cantImgs > 0 ? `(${cantImgs} doc)` : ""}
                            </button>
                            <button
                              type="button"
                              disabled={o.estado === "RECHAZADA"}
                              onClick={() => abrirModalRechazo(o)}
                              style={{
                                padding: "6px 12px",
                                borderRadius: 8,
                                border: "none",
                                background: o.estado === "RECHAZADA" ? "#fecaca" : "#dc2626",
                                color: o.estado === "RECHAZADA" ? "#991b1b" : "#ffffff",
                                fontWeight: 800,
                                fontSize: 12,
                                cursor: o.estado === "RECHAZADA" ? "not-allowed" : "pointer",
                              }}
                            >
                              {o.estado === "RECHAZADA" ? "Rechazada" : "Rechazar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEliminarSolicitud(o.id)}
                              title="Eliminar solicitud"
                              style={{
                                padding: "6px 10px",
                                borderRadius: 8,
                                border: "1px solid #fecaca",
                                background: "#fff1f2",
                                color: "#b91c1c",
                                fontWeight: 700,
                                fontSize: 12,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <IconTrash size={14} color="#b91c1c" />
                            </button>
                          </div>
                        </div>

                        {/* Recorrido y Pasajero */}
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                            gap: 12,
                            marginBottom: 16,
                          }}
                        >
                          <div
                            style={{
                              padding: "10px 14px",
                              borderRadius: 10,
                              background: "#f8fafc",
                              border: "1px solid #e2e8f0",
                            }}
                          >
                            <span style={{ fontSize: 11, color: "#64748b", fontWeight: 700, display: "block" }}>
                              {o.esParaFamiliar
                                ? `DATOS DEL PASAJERO (FAMILIAR · ${o.parentescoFamiliar || "Familiar"})`
                                : "DATOS DEL PASAJERO"}
                            </span>
                            <strong style={{ fontSize: 15, color: "#0f172a" }}>
                              {o.nombre || "Pasajero"}
                            </strong>
                            {o.esParaFamiliar && (
                              <span
                                style={{
                                  marginLeft: 6,
                                  padding: "2px 8px",
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 800,
                                  background: "#ede9fe",
                                  color: "#5b21b6",
                                  border: "1px solid #c4b5fd",
                                  display: "inline-block",
                                }}
                              >
                                👨‍👩‍👧 Solicitado para familiar
                              </span>
                            )}
                            {o.acompanante && (
                              <span
                                style={{
                                  marginLeft: 6,
                                  padding: "2px 7px",
                                  borderRadius: 999,
                                  fontSize: 11,
                                  fontWeight: 800,
                                  background: "#dcfce7",
                                  color: "#166534",
                                  border: "1px solid #86efac",
                                  display: "inline-block",
                                }}
                              >
                                2 lugares (con acompañante)
                              </span>
                            )}
                            {o.esParaFamiliar && (
                              <div
                                style={{
                                  marginTop: 6,
                                  padding: "6px 9px",
                                  borderRadius: 8,
                                  background: "#f5f3ff",
                                  border: "1px solid #c4b5fd",
                                  color: "#4c1d95",
                                  fontSize: 12,
                                  fontWeight: 700,
                                }}
                              >
                                ⚠ Solicitado para otra persona (no para el titular) por:{" "}
                                <strong>{o.solicitanteNombre || "Usuario registrado"}</strong>
                                {o.solicitanteDni ? ` · DNI ${o.solicitanteDni}` : ""}
                                {o.solicitanteNroUsuario ? ` · N° ${o.solicitanteNroUsuario}` : ""}
                              </div>
                            )}
                            <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>
                              DNI {o.dni} · Tel: {o.telefono} {o.gmail ? `· ${o.gmail}` : ""}
                            </div>
                            <div style={{ fontSize: 12, color: "#166534", fontWeight: 600, marginTop: 4 }}>
                              Motivo: {o.motivo}
                            </div>
                          </div>

                          <div
                            style={{
                              padding: "10px 14px",
                              borderRadius: 10,
                              background: "#f0fdf4",
                              border: "1px solid #bbf7d0",
                            }}
                          >
                            <span style={{ fontSize: 11, color: "#166534", fontWeight: 700, display: "block" }}>
                              RECORRIDO SOLICITADO
                            </span>
                            <div style={{ fontSize: 13, color: "#334155", marginTop: 2 }}>
                              <strong>Salida:</strong> {o.partida}
                            </div>
                            <div style={{ fontSize: 14, color: "#166534", fontWeight: 700, marginTop: 2 }}>
                              <strong>Destino:</strong> {o.destino}
                            </div>
                          </div>
                        </div>

                        {/* ACCIONES CLAVE: ASIGNAR A UN VIAJE O CREAR VIAJE EXCLUSIVO */}
                        <div
                          style={{
                            padding: "12px 14px",
                            borderRadius: 10,
                            background: "#f8fafc",
                            border: "1.5px dashed #cbd5e1",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: 12,
                          }}
                        >
                          {/* Opción 1: Asignar a un viaje existente */}
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", flex: "1 1 360px" }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: "#0f172a" }}>
                              Asignar a un viaje:
                            </span>
                            <select
                              className="form-input"
                              style={{ padding: "7px 10px", fontSize: 12, minWidth: 220, flex: "1 1 auto" }}
                              value={viajeSeleccionadoAsignar}
                              onChange={(e) =>
                                setViajesAsignarStore((prev) => ({ ...prev, [o.id]: e.target.value }))
                              }
                            >
                              <option value="">-- Seleccionar viaje disponible --</option>
                              {viajesDiarios.map((vOpt, iOpt) => {
                                const trOpt = obtenerTransporte(vOpt.transporteId);
                                const ocup = obtenerAprobadosDeViaje(vOpt.id).reduce(
                                  (acc, x) => acc + (x.acompanante ? 2 : 1),
                                  0
                                );
                                const cap = trOpt ? trOpt.lugaresDisp : 4;
                                const lib = Math.max(0, cap - ocup);
                                return (
                                  <option key={vOpt.id} value={vOpt.id}>
                                    Viaje #{iOpt + 1} ({trOpt?.tipo} · {lib} libres) — {vOpt.partida} a {vOpt.destino} ({vOpt.horaSalida} hs)
                                  </option>
                                );
                              })}
                            </select>
                            {(() => {
                              const estaEnProceso = procesandoReubicarId === o.id;
                              return (
                                <button
                                  type="button"
                                  disabled={!viajeSeleccionadoAsignar || estaEnProceso}
                                  onClick={() => handleReubicarSolicitud(o.id, viajeSeleccionadoAsignar, true)}
                                  style={{
                                    padding: "7px 14px",
                                    borderRadius: 8,
                                    border: "none",
                                    background: estaEnProceso
                                      ? "#0d9488"
                                      : !viajeSeleccionadoAsignar
                                      ? "#94a3b8"
                                      : "#166534",
                                    color: "#ffffff",
                                    fontWeight: 800,
                                    fontSize: 12,
                                    cursor: !viajeSeleccionadoAsignar || estaEnProceso ? "not-allowed" : "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 6,
                                    transition: "all 0.25s ease",
                                    boxShadow: estaEnProceso
                                      ? "0 0 10px rgba(13, 148, 136, 0.45)"
                                      : undefined,
                                  }}
                                >
                                  {estaEnProceso ? (
                                    <>
                                      <span
                                        style={{
                                          display: "inline-block",
                                          width: 12,
                                          height: 12,
                                          border: "2px solid #ffffff",
                                          borderRightColor: "transparent",
                                          borderRadius: "50%",
                                          animation: "spinSlow 0.7s linear infinite",
                                        }}
                                      />
                                      <span>En proceso...</span>
                                    </>
                                  ) : (
                                    "Asignar y Aprobar"
                                  )}
                                </button>
                              );
                            })()}
                          </div>

                          {/* Separador o "O BIEN" */}
                          <div style={{ fontSize: 12, color: "#94a3b8", fontWeight: 800 }}>O BIEN</div>

                          {/* Opción 2: Crear viaje exclusivo */}
                          <div>
                            <button
                              type="button"
                              onClick={() => abrirModalViajeExclusivo(o)}
                              style={{
                                padding: "8px 16px",
                                borderRadius: 8,
                                border: "none",
                                background: "#0f172a",
                                color: "#d4e137",
                                fontWeight: 800,
                                fontSize: 12,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.2)",
                              }}
                            >
                              <IconStar size={13} color="#d4e137" />
                              <span>Crear viaje exclusivo</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}



          {/* MÓDULO 4: PANEL DE APROBACIÓN POR VIAJE PUBLICADO */}
          {(seccionActiva === "4" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-4"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
                background: "#ffffff",
                borderRadius: 16,
                border: "1.5px solid #e2e8f0",
                padding: "22px 20px",
                boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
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
                  <h2 style={{ margin: "0 0 2px", fontSize: 19, fontWeight: 800, color: "#0f172a" }}>
                    4. Pasajeros por Viaje ({ordenesConViaje.length} inscriptos)
                  </h2>
                  <span style={{ fontSize: 13, color: "#64748b" }}>
                    Orden de paradas para retiros y exportación de itinerarios.
                  </span>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={exportarTodosLosViajesAExcel}
                    style={{
                      padding: "7px 14px",
                      borderRadius: 8,
                      border: "1px solid #16a34a",
                      background: "#166534",
                      color: "#ffffff",
                      fontWeight: 800,
                      fontSize: 12,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
                    }}
                    title="Descargar planilla completa en Excel (.csv)"
                  >
                    <IconDownload size={14} color="#ffffff" />
                    <span>Exportar todos a Excel</span>
                  </button>
                </div>
              </div>

              {/* PANEL DESTACADO: NOTIFICACIONES Y SOLICITUDES PENDIENTES DE APROBACIÓN */}
              {(() => {
                const pendientesConViaje = ordenes.filter((o) => o.viajeDiarioId != null && o.estado === "PENDIENTE");
                const pendientesSinViaje = ordenes.filter((o) => o.viajeDiarioId == null && o.estado === "PENDIENTE");
                const totalPendientes = pendientesConViaje.length + pendientesSinViaje.length;

                if (totalPendientes === 0) return null;

                return (
                  <div
                    style={{
                      marginBottom: 24,
                      padding: "18px 20px",
                      borderRadius: 14,
                      background: "linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)",
                      border: "2px solid #f59e0b",
                      boxShadow: "0 4px 16px rgba(245, 158, 11, 0.15)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: "50%",
                            background: "#f59e0b",
                            color: "#ffffff",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: 18,
                            fontWeight: 900,
                            boxShadow: "0 2px 8px rgba(245, 158, 11, 0.35)",
                          }}
                        >
                          🔔
                        </span>
                        <div>
                          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#92400e" }}>
                            {totalPendientes} Solicitud{totalPendientes > 1 ? "es" : ""} Pendiente{totalPendientes > 1 ? "s" : ""} de Confirmación
                          </h3>
                          <span style={{ fontSize: 12.5, color: "#b45309" }}>
                            Pasajeros esperando tu confirmación. Acepta o rechaza directamente desde aquí o en la tabla de cada viaje.
                          </span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {pendientesConViaje.map((p) => {
                        const viajeP = viajesDiarios.find((v) => v.id === p.viajeDiarioId);
                        const trP = viajeP ? obtenerTransporte(viajeP.transporteId) : null;
                        const aprobadosP = viajeP ? obtenerAprobadosDeViaje(viajeP.id) : [];
                        const capP = trP ? trP.lugaresDisp : 4;
                        const ocupP = aprobadosP.reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
                        const libresP = Math.max(0, capP - ocupP);
                        const lugaresReq = p.acompanante ? 2 : 1;
                        const noAlcanzan = libresP < lugaresReq;
                        const estaEnProceso = procesandoAceptacionId === p.id;

                        return (
                          <div
                            key={`top_pend_${p.id}`}
                            style={{
                              background: "#ffffff",
                              borderRadius: 10,
                              border: "1.5px solid #fde68a",
                              padding: "14px 16px",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 14,
                              boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
                            }}
                          >
                            <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 260, flex: "1 1 280px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <strong style={{ fontSize: 14.5, color: "#0f172a" }}>
                                  {p.nombre}
                                </strong>
                                {p.dni && (
                                  <span style={{ fontSize: 11.5, color: "#475569", background: "#f1f5f9", padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>
                                    DNI {p.dni}
                                  </span>
                                )}
                                {p.telefono && (
                                  <span style={{ fontSize: 11.5, color: "#166534", background: "#dcfce7", padding: "1px 6px", borderRadius: 4, fontWeight: 700 }}>
                                    📞 {p.telefono}
                                  </span>
                                )}
                                <span
                                  style={{
                                    fontSize: 11,
                                    fontWeight: 800,
                                    padding: "2px 7px",
                                    borderRadius: 4,
                                    background: p.acompanante ? "#fef3c7" : "#f1f5f9",
                                    color: p.acompanante ? "#92400e" : "#334155",
                                    border: "1px solid #cbd5e1",
                                  }}
                                >
                                  {p.acompanante ? "2 Lugares (Titular + Acomp.)" : "1 Lugar (Solo titular)"}
                                </span>
                              </div>

                              <div style={{ fontSize: 13, color: "#334155" }}>
                                📍 <strong>Retiro Zárate:</strong> {p.direccionRetiro || p.partida || "No especificado"}
                              </div>

                              {viajeP && (
                                <div style={{ fontSize: 12, color: "#64748b", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                  <span>🚌 <strong>Viaje:</strong> {viajeP.partida} → {viajeP.destino} ({viajeP.horaSalida} hs - {trP?.tipo || "Vehículo"})</span>
                                  <span style={{ color: noAlcanzan ? "#dc2626" : "#166534", fontWeight: 700 }}>
                                    • Cupos libres: {libresP} de {capP}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <button
                                type="button"
                                disabled={noAlcanzan || estaEnProceso}
                                onClick={() => handleCambiarEstadoSolicitud(p.id, "ACEPTADA")}
                                style={{
                                  padding: "8px 16px",
                                  borderRadius: 8,
                                  border: "none",
                                  background: estaEnProceso ? "#0d9488" : noAlcanzan ? "#cbd5e1" : "#16a34a",
                                  color: noAlcanzan ? "#64748b" : "#ffffff",
                                  fontSize: 13,
                                  fontWeight: 800,
                                  cursor: noAlcanzan || estaEnProceso ? "not-allowed" : "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 6,
                                  boxShadow: noAlcanzan ? "none" : "0 2px 6px rgba(22, 163, 74, 0.25)",
                                }}
                                title={noAlcanzan ? "No hay cupos suficientes para aceptar esta solicitud" : "Aprobar pasajero y asignarlo al recorrido"}
                              >
                                <IconCheck size={14} color={noAlcanzan ? "#64748b" : "#ffffff"} />
                                <span>{estaEnProceso ? "Aceptando..." : "Aceptar Pasajero"}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => abrirModalRechazo(p)}
                                style={{
                                  padding: "8px 14px",
                                  borderRadius: 8,
                                  border: "1.5px solid #fca5a5",
                                  background: "#fee2e2",
                                  color: "#991b1b",
                                  fontSize: 13,
                                  fontWeight: 800,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                }}
                                title="Rechazar solicitud con motivo opcional"
                              >
                                <span>✕ Rechazar</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setOrdenDetallada(p)}
                                style={{
                                  padding: "8px 12px",
                                  borderRadius: 8,
                                  border: "1px solid #cbd5e1",
                                  background: "#f8fafc",
                                  color: "#334155",
                                  fontSize: 12.5,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 5,
                                }}
                                title="Ver datos completos y documentación médica o certificados"
                              >
                                <span>Ver Documentación</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}

                      {pendientesSinViaje.length > 0 && (
                        <div
                          style={{
                            marginTop: 6,
                            padding: "10px 14px",
                            background: "#eff6ff",
                            borderRadius: 8,
                            border: "1px solid #bfdbfe",
                            fontSize: 12.5,
                            color: "#1e40af",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: 8,
                          }}
                        >
                          <span>
                            ℹ️ Tienes <strong>{pendientesSinViaje.length} solicitud(es) especial(es)</strong> entrantes sin viaje asignado.
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSeccionActiva("3");
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            style={{
                              padding: "4px 10px",
                              borderRadius: 6,
                              border: "1px solid #3b82f6",
                              background: "#2563eb",
                              color: "#ffffff",
                              fontWeight: 700,
                              fontSize: 11.5,
                              cursor: "pointer",
                            }}
                          >
                            Gestionar en Módulo 3 (Solicitudes Especiales) →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {viajesDiarios.length === 0 ? (
                <div
                  style={{
                    padding: "24px 20px",
                    borderRadius: 12,
                    background: "#f8fafc",
                    border: "1.5px dashed #cbd5e1",
                    color: "#64748b",
                    fontWeight: 600,
                    textAlign: "center",
                  }}
                >
                  No hay viajes diarios publicados hoy para gestionar pasajeros.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                  {viajesDiarios.map((viaje, idx) => {
                    const tr = obtenerTransporte(viaje.transporteId);
                    const solicitudesViaje = obtenerSolicitudesDeViaje(viaje.id);
                    const aprobadosViaje = obtenerAprobadosDeViaje(viaje.id);
                    const capacidad = tr ? tr.lugaresDisp : 4;
                    const ocupados = aprobadosViaje.reduce((acc, o) => acc + (o.acompanante ? 2 : 1), 0);
                    const libres = Math.max(0, capacidad - ocupados);
                    const estaCompleto = libres === 0;
                    const esRojo = libres <= 1;
                    const esAmarillo = libres === 2;
                    const cupo = estiloCupo(libres, capacidad);

                    const estaAnimando = viajeAnimandoId === viaje.id;

                    return (
                      <div
                        key={viaje.id}
                        className={estaAnimando ? "anim-trip-complete" : ""}
                        style={{
                          borderRadius: 14,
                          border: estaAnimando
                            ? "2px solid #16a34a"
                            : esRojo
                            ? "2px solid #ef4444"
                            : esAmarillo
                            ? "2px solid #eab308"
                            : "1.5px solid #e2e8f0",
                          overflow: "hidden",
                          background: estaAnimando
                            ? "#f0fdf4"
                            : esRojo
                            ? "#fef2f2"
                            : esAmarillo
                            ? "#fffef5"
                            : "#ffffff",
                          boxShadow: estaAnimando
                            ? "0 10px 30px rgba(22, 163, 74, 0.2)"
                            : "0 2px 8px rgba(0,0,0,0.02)",
                        }}
                      >
                        {/* Cabecera del Viaje */}
                        <div
                          style={{
                            padding: "12px 16px",
                            background: estaCompleto ? "#fef2f2" : "#f8fafc",
                            borderBottom: "1px solid #e2e8f0",
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                              {viaje.esExclusivo ? (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "2px 8px",
                                    borderRadius: 6,
                                    fontSize: 11,
                                    fontWeight: 800,
                                    background: "#f3e8ff",
                                    color: "#6b21a8",
                                    border: "1px solid #d8b4fe",
                                  }}
                                >
                                  <IconStar size={11} color="#6b21a8" />
                                  <span>EXCLUSIVO</span>
                                </span>
                              ) : (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    padding: "2px 8px",
                                    borderRadius: 6,
                                    fontSize: 11,
                                    fontWeight: 800,
                                    background: "#dcfce7",
                                    color: "#166534",
                                    border: "1px solid #86efac",
                                  }}
                                >
                                  <IconBus size={11} color="#166534" />
                                  <span>PROGRAMADO</span>
                                </span>
                              )}

                              <div
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 6,
                                  padding: "3px 8px 3px 4px",
                                  borderRadius: 8,
                                  background: "#ffffff",
                                  border: "1px solid #cbd5e1",
                                }}
                              >
                                <span
                                  style={{
                                    background: "#0f172a",
                                    color: "#ffffff",
                                    padding: "2px 6px",
                                    borderRadius: 5,
                                    fontSize: 10,
                                    fontWeight: 800,
                                    letterSpacing: "0.4px",
                                  }}
                                >
                                  #{idx + 1}
                                </span>
                                <span
                                  style={{
                                    color: "#334155",
                                    fontSize: 12,
                                    fontWeight: 700,
                                    textTransform: "capitalize",
                                  }}
                                >
                                  {tr ? tr.tipo : "Vehículo"}
                                </span>
                              </div>

                              <strong style={{ fontSize: 15, color: "#0f172a", fontWeight: 700 }}>
                                {viaje.partida} a {viaje.destino}
                              </strong>
                              <span style={{ fontSize: 13, color: "#64748b" }}>
                                ({viaje.horaSalida} hs a {viaje.horaVuelta} hs)
                              </span>
                              {(() => {
                                const pendientesDeEsteViaje = solicitudesViaje.filter((o) => o.estado === "PENDIENTE");
                                if (pendientesDeEsteViaje.length === 0) return null;
                                return (
                                  <span
                                    style={{
                                      padding: "3px 9px",
                                      borderRadius: 6,
                                      fontSize: 11,
                                      fontWeight: 800,
                                      background: "#fef3c7",
                                      color: "#92400e",
                                      border: "1.5px solid #f59e0b",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                    }}
                                  >
                                    <span>⚠️</span>
                                    <span>{pendientesDeEsteViaje.length} pendiente{pendientesDeEsteViaje.length > 1 ? "s" : ""}</span>
                                  </span>
                                );
                              })()}
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            <span
                              style={{
                                padding: "4px 10px",
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 800,
                                background: cupo.bg,
                                color: cupo.color,
                                border: `1px solid ${cupo.border}`,
                              }}
                            >
                              {estaCompleto
                                ? `COMPLETO (${ocupados}/${capacidad})`
                                : `${libres} de ${capacidad} disponibles (${ocupados} asientos ocupados)`}
                            </span>
                          </div>
                        </div>

                        {/* Lista de clientes que solicitaron este Viaje */}
                        {(() => {
                          const solicitudesViaje = obtenerSolicitudesDeViaje(viaje.id);

                          // Ordenar según paradasOrdenadas del viaje o por ordenParada de cada solicitud
                          const solicitudesAMostrar = (() => {
                            const paradas = viaje.paradasOrdenadas;
                            if (paradas && paradas.length > 0) {
                              const posMap = new Map<number, number>();
                              paradas.forEach((id, idx) => posMap.set(id, idx));

                              return [...solicitudesViaje].sort((a, b) => {
                                const posA = posMap.has(a.id) ? posMap.get(a.id)! : 9999 + (a.ordenParada ?? a.id);
                                const posB = posMap.has(b.id) ? posMap.get(b.id)! : 9999 + (b.ordenParada ?? b.id);
                                return posA - posB;
                              });
                            }

                            return [...solicitudesViaje].sort((a, b) => {
                              const ordA = a.ordenParada != null ? a.ordenParada : 9999 + a.id;
                              const ordB = b.ordenParada != null ? b.ordenParada : 9999 + b.id;
                              return ordA - ordB;
                            });
                          })();

                          if (solicitudesAMostrar.length === 0) {
                            return (
                              <div
                                style={{
                                  padding: "18px 20px",
                                  fontSize: 13,
                                  color: "#64748b",
                                }}
                              >
                                No hay solicitudes registradas para este viaje.
                              </div>
                            );
                          }

                          return (
                            <div style={{ overflowX: "auto" }}>
                              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                                <thead>
                                  <tr style={{ background: "#f8fafc", color: "#475569", textAlign: "left", borderBottom: "2px solid #e2e8f0" }}>
                                    <th style={{ padding: "10px 14px", width: 105 }}>Parada</th>
                                    <th style={{ padding: "10px 14px" }}>Dirección de Retiro (Zárate)</th>
                                    <th style={{ padding: "10px 14px" }}>Pasajero</th>
                                    <th style={{ padding: "10px 14px", width: 130 }}>Estado</th>
                                    <th style={{ padding: "10px 14px", textAlign: "right", minWidth: 220 }}>Acciones / Ficha</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {solicitudesAMostrar.map((o, idx) => {
                                    const cantImgs = parsearImagenesOrden(o.imagenes).length;
                                    const badge = badgeEstiloEstado(o.estado);
                                    const estaFichaAbierta = ordenFichaAbiertaId === o.id;

                                    const lugaresReq = o.acompanante ? 2 : 1;
                                    const noAlcanzan = libres < lugaresReq;
                                    const estaAceptada = o.estado === "ACEPTADA";
                                    const estaEnProceso = procesandoAceptacionId === o.id;

                                    return (
                                      <React.Fragment key={o.id}>
                                        <tr
                                          className="table-row-hover"
                                          draggable={solicitudesAMostrar.length > 1}
                                          onDragStart={(e) => {
                                            setDraggedOrdenId(o.id);
                                            e.dataTransfer.setData("text/plain", String(o.id));
                                            e.dataTransfer.effectAllowed = "move";
                                          }}
                                          onDragOver={(e) => {
                                            e.preventDefault();
                                            e.dataTransfer.dropEffect = "move";
                                            if (dragOverOrdenId !== o.id) {
                                              setDragOverOrdenId(o.id);
                                            }
                                          }}
                                          onDragLeave={() => {
                                            if (dragOverOrdenId === o.id) {
                                              setDragOverOrdenId(null);
                                            }
                                          }}
                                          onDrop={(e) => {
                                            e.preventDefault();
                                            const sourceId = draggedOrdenId || Number(e.dataTransfer.getData("text/plain"));
                                            setDraggedOrdenId(null);
                                            setDragOverOrdenId(null);
                                            if (!sourceId || sourceId === o.id) return;
                                            const idxSource = solicitudesAMostrar.findIndex((item) => item.id === sourceId);
                                            const idxTarget = solicitudesAMostrar.findIndex((item) => item.id === o.id);
                                            if (idxSource !== -1 && idxTarget !== -1 && idxSource !== idxTarget) {
                                              const copia = [...solicitudesAMostrar];
                                              const [moved] = copia.splice(idxSource, 1);
                                              copia.splice(idxTarget, 0, moved);
                                              handleReordenarParadas(viaje.id, copia);
                                            }
                                          }}
                                          onDragEnd={() => {
                                            setDraggedOrdenId(null);
                                            setDragOverOrdenId(null);
                                          }}
                                          style={{
                                            borderBottom: estaFichaAbierta ? "none" : "1px solid #e2e8f0",
                                            borderTop: dragOverOrdenId === o.id ? "3px solid #16a34a" : undefined,
                                            background: dragOverOrdenId === o.id
                                              ? "#f0fdf4"
                                              : o.estado === "PENDIENTE"
                                              ? "#fffbeb"
                                              : (estaFichaAbierta ? "#f0fdf4" : "transparent"),
                                            borderLeft: o.estado === "PENDIENTE" ? "4px solid #f59e0b" : "4px solid transparent",
                                            opacity: draggedOrdenId === o.id ? 0.35 : 1,
                                            transition: "background 0.2s, opacity 0.2s",
                                            cursor: solicitudesAMostrar.length > 1 ? "grab" : "default",
                                          }}
                                        >
                                          {/* Columna Parada / Orden (Arrastrar y Ubicar) */}
                                          <td style={{ padding: "11px 14px", fontWeight: 700, verticalAlign: "middle" }}>
                                            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                                              {solicitudesAMostrar.length > 1 && (
                                                <div
                                                  style={{
                                                    cursor: "grab",
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    color: "#64748b",
                                                    padding: "2px 2px",
                                                    borderRadius: 4,
                                                    userSelect: "none",
                                                  }}
                                                  title="Arrastrar y soltar para ubicar esta parada en el orden deseado"
                                                >
                                                  <IconGripVertical size={16} color="#64748b" />
                                                </div>
                                              )}
                                              <span
                                                style={{
                                                  background: o.estado === "ACEPTADA" ? "#166534" : "#0f172a",
                                                  color: "#ffffff",
                                                  minWidth: 26,
                                                  height: 24,
                                                  padding: "0 6px",
                                                  borderRadius: 999,
                                                  fontSize: 11,
                                                  fontWeight: 900,
                                                  display: "inline-flex",
                                                  alignItems: "center",
                                                  justifyContent: "center",
                                                  boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
                                                }}
                                                title={`Parada #${idx + 1} en el recorrido`}
                                              >
                                                #{idx + 1}
                                              </span>
                                            </div>
                                          </td>

                                          {/* Columna Dirección destacada para ordenar rápido */}
                                          <td style={{ padding: "11px 14px", verticalAlign: "middle" }}>
                                            <span style={{ fontSize: 13.5, fontWeight: 700, color: "#0f172a" }}>
                                              {o.direccionRetiro || o.partida || "Sin dirección especificada"}
                                            </span>
                                          </td>

                                          {/* Columna Pasajero */}
                                          <td style={{ padding: "11px 14px", verticalAlign: "middle" }}>
                                            <span style={{ fontWeight: 600, color: "#1e293b" }}>
                                              {o.nombre || "Pasajero"}
                                            </span>
                                            {o.esParaFamiliar && (
                                              <span
                                                style={{
                                                  marginLeft: 6,
                                                  padding: "2px 7px",
                                                  borderRadius: 999,
                                                  fontSize: 10.5,
                                                  fontWeight: 800,
                                                  background: "#ede9fe",
                                                  color: "#5b21b6",
                                                  border: "1px solid #c4b5fd",
                                                  display: "inline-block",
                                                }}
                                              >
                                                👨‍👩‍👧 Familiar{o.parentescoFamiliar ? ` (${o.parentescoFamiliar})` : ""}
                                              </span>
                                            )}
                                            {o.acompanante && (
                                              <span
                                                style={{
                                                  marginLeft: 6,
                                                  padding: "2px 6px",
                                                  borderRadius: 4,
                                                  fontSize: 11,
                                                  fontWeight: 700,
                                                  background: "#fef3c7",
                                                  color: "#92400e",
                                                  border: "1px solid #fde68a",
                                                }}
                                              >
                                                +1 Acomp.
                                              </span>
                                            )}
                                            {o.esParaFamiliar && (
                                              <div
                                                style={{
                                                  marginTop: 4,
                                                  fontSize: 11.5,
                                                  color: "#5b21b6",
                                                  fontWeight: 700,
                                                }}
                                              >
                                                ⚠ Solicitado para otra persona por{" "}
                                                <strong>{o.solicitanteNombre || "Usuario"}</strong>
                                                {o.solicitanteDni ? ` (DNI ${o.solicitanteDni})` : ""}
                                              </div>
                                            )}
                                          </td>

                                          {/* Columna Estado */}
                                          <td style={{ padding: "11px 14px", verticalAlign: "middle" }}>
                                            {o.estado === "PENDIENTE" ? (
                                              <span
                                                style={{
                                                  padding: "3px 9px",
                                                  borderRadius: 999,
                                                  fontSize: 11,
                                                  fontWeight: 800,
                                                  background: "#fef3c7",
                                                  color: "#92400e",
                                                  border: "1.5px solid #f59e0b",
                                                  whiteSpace: "nowrap",
                                                  display: "inline-flex",
                                                  alignItems: "center",
                                                  gap: 4,
                                                }}
                                              >
                                                <span>⏳</span>
                                                <span>Pendiente</span>
                                              </span>
                                            ) : (
                                              <span
                                                style={{
                                                  padding: "3px 8px",
                                                  borderRadius: 999,
                                                  fontSize: 11,
                                                  fontWeight: 700,
                                                  background: badge.bg,
                                                  color: badge.color,
                                                  border: `1px solid ${badge.border}`,
                                                  whiteSpace: "nowrap",
                                                }}
                                              >
                                                {badge.label}
                                              </span>
                                            )}
                                          </td>

                                          {/* Columna Acciones / Ficha */}
                                          <td style={{ padding: "8px 14px", textAlign: "right", verticalAlign: "middle" }}>
                                            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
                                              {o.estado === "PENDIENTE" && (
                                                <>
                                                  <button
                                                    type="button"
                                                    disabled={noAlcanzan || estaEnProceso}
                                                    title={
                                                      noAlcanzan
                                                        ? `No quedan lugares suficientes (${libres} libres, se requieren ${lugaresReq})`
                                                        : "Aceptar pasajero e inscribirlo al recorrido"
                                                    }
                                                    onClick={() => handleCambiarEstadoSolicitud(o.id, "ACEPTADA")}
                                                    style={{
                                                      padding: "5px 12px",
                                                      borderRadius: 6,
                                                      border: "none",
                                                      background: estaEnProceso ? "#0d9488" : noAlcanzan ? "#cbd5e1" : "#16a34a",
                                                      color: noAlcanzan ? "#64748b" : "#ffffff",
                                                      fontSize: 12,
                                                      fontWeight: 800,
                                                      cursor: noAlcanzan || estaEnProceso ? "not-allowed" : "pointer",
                                                      display: "inline-flex",
                                                      alignItems: "center",
                                                      gap: 4,
                                                      boxShadow: noAlcanzan ? "none" : "0 1px 4px rgba(22, 163, 74, 0.25)",
                                                    }}
                                                  >
                                                    <IconCheck size={13} color={noAlcanzan ? "#64748b" : "#ffffff"} />
                                                    <span>{estaEnProceso ? "..." : "Aceptar"}</span>
                                                  </button>

                                                  <button
                                                    type="button"
                                                    onClick={() => abrirModalRechazo(o)}
                                                    style={{
                                                      padding: "5px 10px",
                                                      borderRadius: 6,
                                                      border: "1px solid #fca5a5",
                                                      background: "#fee2e2",
                                                      color: "#991b1b",
                                                      fontSize: 12,
                                                      fontWeight: 800,
                                                      cursor: "pointer",
                                                      display: "inline-flex",
                                                      alignItems: "center",
                                                      gap: 3,
                                                    }}
                                                    title="Rechazar solicitud con motivo opcional"
                                                  >
                                                    <span>✕ Rechazar</span>
                                                  </button>
                                                </>
                                              )}

                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setOrdenFichaAbiertaId(estaFichaAbierta ? null : o.id)
                                                }
                                                style={{
                                                  padding: "5px 10px",
                                                  borderRadius: 6,
                                                  border: estaFichaAbierta
                                                    ? "1px solid #166534"
                                                    : "1px solid #cbd5e1",
                                                  background: estaFichaAbierta ? "#166534" : "#ffffff",
                                                  color: estaFichaAbierta ? "#ffffff" : "#334155",
                                                  fontSize: 12,
                                                  fontWeight: 700,
                                                  cursor: "pointer",
                                                  display: "inline-flex",
                                                  alignItems: "center",
                                                  gap: 4,
                                                  transition: "all 0.15s ease",
                                                }}
                                                title="Ver u ocultar detalles de contacto y motivo"
                                              >
                                                <span>{estaFichaAbierta ? "Cerrar" : "Ficha"}</span>
                                                <span style={{ fontSize: 10 }}>{estaFichaAbierta ? "▴" : "▾"}</span>
                                              </button>
                                            </div>
                                          </td>
                                        </tr>

                                        {/* Menú desplegable / Ficha con los detalles del pasajero */}
                                        {estaFichaAbierta && (
                                          <tr style={{ background: "#f8fafc", borderBottom: "1px solid #cbd5e1" }}>
                                            <td colSpan={5} style={{ padding: "14px 18px" }}>
                                              <div
                                                style={{
                                                  background: "#ffffff",
                                                  border: "1px solid #e2e8f0",
                                                  borderRadius: 10,
                                                  padding: 16,
                                                  boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                                                  display: "flex",
                                                  flexDirection: "column",
                                                  gap: 14,
                                                }}
                                              >
                                                {/* Datos personales y motivo */}
                                                <div
                                                  style={{
                                                    display: "grid",
                                                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                                                    gap: 12,
                                                    fontSize: 12.5,
                                                  }}
                                                >
                                                  <div>
                                                    <span style={{ color: "#64748b", fontWeight: 600, display: "block" }}>
                                                      DNI / Identificación:
                                                    </span>
                                                    <strong style={{ color: "#0f172a" }}>{o.dni || "No especificado"}</strong>
                                                  </div>
                                                  <div>
                                                    <span style={{ color: "#64748b", fontWeight: 600, display: "block" }}>
                                                      Teléfono de contacto:
                                                    </span>
                                                    <strong style={{ color: "#0f172a" }}>{o.telefono || "No especificado"}</strong>
                                                  </div>
                                                  <div>
                                                    <span style={{ color: "#64748b", fontWeight: 600, display: "block" }}>
                                                      Motivo / Servicio:
                                                    </span>
                                                    <strong style={{ color: "#0f172a" }}>{o.motivo || "No especificado"}</strong>
                                                  </div>
                                                  <div>
                                                    <span style={{ color: "#64748b", fontWeight: 600, display: "block" }}>
                                                      Lugares requeridos:
                                                    </span>
                                                    <strong style={{ color: "#0f172a" }}>
                                                      {lugaresReq} ({o.acompanante ? "Titular + Acompañante" : "Solo titular"})
                                                    </strong>
                                                  </div>
                                                </div>

                                                {/* Reubicación y Documentos adjuntos */}
                                                <div
                                                  style={{
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "space-between",
                                                    flexWrap: "wrap",
                                                    gap: 12,
                                                    paddingTop: 10,
                                                    borderTop: "1px solid #f1f5f9",
                                                  }}
                                                >
                                                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                                    <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>
                                                      Reubicar a otro viaje:
                                                    </span>
                                                    <select
                                                      className="form-input"
                                                      style={{ padding: "5px 10px", fontSize: 12, minWidth: 220 }}
                                                      value={o.viajeDiarioId ?? ""}
                                                      onChange={(e) => handleReubicarSolicitud(o.id, e.target.value)}
                                                    >
                                                      <option value="">-- Sin viaje asignado --</option>
                                                      {viajesDiarios.map((vOpt, iOpt) => {
                                                        const trOpt = obtenerTransporte(vOpt.transporteId);
                                                        return (
                                                          <option key={vOpt.id} value={vOpt.id}>
                                                            Viaje #{iOpt + 1} ({trOpt?.tipo}) - {vOpt.horaSalida} hs
                                                          </option>
                                                        );
                                                      })}
                                                    </select>
                                                  </div>

                                                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                                    <button
                                                      type="button"
                                                      onClick={() => descargarFichaTecnica(o, viaje, tr)}
                                                      style={{
                                                        padding: "6px 12px",
                                                        borderRadius: 6,
                                                        border: "1px solid #16a34a",
                                                        background: "#f0fdf4",
                                                        color: "#166534",
                                                        fontWeight: 700,
                                                        fontSize: 12,
                                                        cursor: "pointer",
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: 6,
                                                      }}
                                                      title="Descargar o imprimir comprobante técnico"
                                                    >
                                                      <IconDownload size={13} color="#166534" />
                                                      <span>Descargar Ficha</span>
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() => setOrdenDetallada(o)}
                                                      style={{
                                                        padding: "6px 12px",
                                                        borderRadius: 6,
                                                        border: "1px solid #cbd5e1",
                                                        background: "#f8fafc",
                                                        color: "#0f172a",
                                                        fontWeight: 700,
                                                        fontSize: 12,
                                                        cursor: "pointer",
                                                        display: "inline-flex",
                                                        alignItems: "center",
                                                        gap: 6,
                                                      }}
                                                    >
                                                      Ver documentación {cantImgs > 0 ? `(${cantImgs} doc)` : "(sin archivos)"}
                                                    </button>
                                                  </div>
                                                </div>

                                                {/* Botones de acción */}
                                                <div
                                                  style={{
                                                    display: "flex",
                                                    alignItems: "center",
                                                    justifyContent: "flex-end",
                                                    gap: 8,
                                                    paddingTop: 10,
                                                    borderTop: "1px solid #f1f5f9",
                                                    flexWrap: "wrap",
                                                  }}
                                                >
                                                  <button
                                                    type="button"
                                                    disabled={estaAceptada || noAlcanzan || estaEnProceso}
                                                    title={
                                                      noAlcanzan && !estaAceptada
                                                        ? `No quedan lugares suficientes (${libres} libres, se requieren ${lugaresReq})`
                                                        : undefined
                                                    }
                                                    onClick={() => handleCambiarEstadoSolicitud(o.id, "ACEPTADA")}
                                                    style={{
                                                      padding: "6px 14px",
                                                      borderRadius: 6,
                                                      border: "none",
                                                      background: estaEnProceso
                                                        ? "#0d9488"
                                                        : estaAceptada
                                                        ? "#bbf7d0"
                                                        : noAlcanzan
                                                        ? "#cbd5e1"
                                                        : "#16a34a",
                                                      color: estaEnProceso
                                                        ? "#ffffff"
                                                        : estaAceptada
                                                        ? "#166534"
                                                        : noAlcanzan
                                                        ? "#64748b"
                                                        : "#ffffff",
                                                      fontWeight: 800,
                                                      fontSize: 12,
                                                      cursor:
                                                        estaAceptada || noAlcanzan || estaEnProceso
                                                          ? "not-allowed"
                                                          : "pointer",
                                                      display: "inline-flex",
                                                      alignItems: "center",
                                                      gap: 6,
                                                    }}
                                                  >
                                                    {estaEnProceso
                                                      ? "Procesando..."
                                                      : estaAceptada
                                                      ? `✓ Aceptado (${lugaresReq === 2 ? "2 lugares" : "1 lugar"})`
                                                      : `Aceptar (${lugaresReq === 2 ? "2 lugares" : "1 lugar"})`}
                                                  </button>

                                                  <button
                                                    type="button"
                                                    disabled={o.estado === "RECHAZADA"}
                                                    onClick={() => abrirModalRechazo(o)}
                                                    style={{
                                                      padding: "6px 12px",
                                                      borderRadius: 6,
                                                      border: "none",
                                                      background: o.estado === "RECHAZADA" ? "#fecaca" : "#dc2626",
                                                      color: o.estado === "RECHAZADA" ? "#991b1b" : "#ffffff",
                                                      fontWeight: 800,
                                                      fontSize: 12,
                                                      cursor: o.estado === "RECHAZADA" ? "not-allowed" : "pointer",
                                                    }}
                                                  >
                                                    {o.estado === "RECHAZADA" ? "Rechazada" : "Rechazar"}
                                                  </button>

                                                  <button
                                                    type="button"
                                                    onClick={() => handleEliminarSolicitud(o.id)}
                                                    title="Eliminar solicitud definitivamente"
                                                    style={{
                                                      padding: "6px 12px",
                                                      borderRadius: 6,
                                                      border: "1px solid #fecaca",
                                                      background: "#fff1f2",
                                                      color: "#b91c1c",
                                                      fontWeight: 700,
                                                      fontSize: 12,
                                                      cursor: "pointer",
                                                      display: "inline-flex",
                                                      alignItems: "center",
                                                      gap: 5,
                                                    }}
                                                  >
                                                    <IconTrash size={13} color="#b91c1c" />
                                                    <span>Eliminar</span>
                                                  </button>
                                                </div>
                                              </div>
                                            </td>
                                          </tr>
                                        )}
                                      </React.Fragment>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}

                </div>
              )}
            </section>
          )}



          {/* MÓDULO 5: REGISTRO HISTÓRICO DE VIAJES REALIZADOS */}
          {(seccionActiva === "5" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-5"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
                background: "#ffffff",
                borderRadius: 16,
                border: "1.5px solid #e2e8f0",
                padding: "22px 20px",
                boxShadow: "0 4px 16px rgba(0,0,0,0.03)",
              }}
            >
              <div style={{ marginBottom: 16 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 12,
                  }}
                >
                  <div>
                    <h2 style={{ margin: "0 0 2px", fontSize: 19, fontWeight: 800, color: "#0f172a" }}>
                      5. Historial de Viajes (
                      {busquedaHistorial || fechaFiltroHistorial
                        ? `${viajesRealizadosFiltrados.length} de ${viajesRealizados.length}`
                        : viajesRealizados.length}
                      )
                    </h2>
                    <span style={{ fontSize: 13, color: "#64748b" }}>
                      Registro de viajes concluidos y archivados.
                    </span>
                  </div>
                </div>

                {/* BARRA DE BÚSQUEDA Y FILTRO */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 10,
                    alignItems: "center",
                    marginTop: 14,
                    padding: "12px 14px",
                    borderRadius: 12,
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                  }}
                >
                  {/* Búsqueda por salida o destino */}
                  <div style={{ flex: "1 1 240px", position: "relative", display: "flex", alignItems: "center" }}>
                    <input
                      type="text"
                      placeholder="Buscar por salida o destino..."
                      value={busquedaHistorial}
                      onChange={(e) => {
                        setBusquedaHistorial(e.target.value);
                        setPaginaHistorial(1);
                      }}
                      style={{
                        width: "100%",
                        padding: "8px 30px 8px 12px",
                        borderRadius: 8,
                        border: "1.5px solid #cbd5e1",
                        fontSize: 13,
                        color: "#0f172a",
                        background: "#ffffff",
                      }}
                    />
                    {busquedaHistorial && (
                      <button
                        type="button"
                        onClick={() => {
                          setBusquedaHistorial("");
                          setPaginaHistorial(1);
                        }}
                        style={{
                          position: "absolute",
                          right: 10,
                          background: "transparent",
                          border: "none",
                          color: "#94a3b8",
                          cursor: "pointer",
                          fontSize: 13,
                          fontWeight: 800,
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Filtro por fecha */}
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <label style={{ fontSize: 12, fontWeight: 700, color: "#475569", whiteSpace: "nowrap" }}>
                      Fecha:
                    </label>
                    <input
                      type="date"
                      value={fechaFiltroHistorial}
                      onChange={(e) => {
                        setFechaFiltroHistorial(e.target.value);
                        setPaginaHistorial(1);
                      }}
                      style={{
                        padding: "7px 10px",
                        borderRadius: 8,
                        border: "1.5px solid #cbd5e1",
                        fontSize: 13,
                        color: "#0f172a",
                        background: "#ffffff",
                        cursor: "pointer",
                      }}
                    />
                    {fechaFiltroHistorial && (
                      <button
                        type="button"
                        onClick={() => {
                          setFechaFiltroHistorial("");
                          setPaginaHistorial(1);
                        }}
                        style={{
                          background: "#e2e8f0",
                          border: "none",
                          borderRadius: 6,
                          padding: "4px 8px",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#334155",
                          cursor: "pointer",
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Restablecer filtros */}
                  {(busquedaHistorial || fechaFiltroHistorial) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBusquedaHistorial("");
                        setFechaFiltroHistorial("");
                        setPaginaHistorial(1);
                      }}
                      style={{
                        padding: "7px 12px",
                        borderRadius: 8,
                        border: "1px solid #cbd5e1",
                        background: "#ffffff",
                        color: "#475569",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Restablecer filtros
                    </button>
                  )}
                </div>
              </div>

              {viajesRealizados.length === 0 ? (
                <div
                  style={{
                    padding: "24px 20px",
                    borderRadius: 12,
                    background: "#f8fafc",
                    border: "1.5px dashed #cbd5e1",
                    color: "#64748b",
                    fontSize: 14,
                    textAlign: "center",
                  }}
                >
                  No hay viajes archivados aún. Al concluir un viaje activo, utilice <strong>Marcar realizado</strong> para archivarlo.
                </div>
              ) : viajesRealizadosFiltrados.length === 0 ? (
                <div
                  style={{
                    padding: "24px 20px",
                    borderRadius: 12,
                    background: "#f8fafc",
                    border: "1.5px dashed #cbd5e1",
                    color: "#64748b",
                    fontSize: 14,
                    textAlign: "center",
                  }}
                >
                  No se encontraron viajes con los filtros indicados.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setBusquedaHistorial("");
                      setFechaFiltroHistorial("");
                      setPaginaHistorial(1);
                    }}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#0f172a",
                      fontWeight: 800,
                      textDecoration: "underline",
                      cursor: "pointer",
                    }}
                  >
                    Restablecer búsqueda
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                      <thead>
                        <tr style={{ background: "#f8fafc", color: "#334155", textAlign: "left" }}>
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>
                            ID
                          </th>
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>
                            Fecha
                          </th>
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>
                            Vehículo
                          </th>
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>
                            Recorrido y Horario
                          </th>
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>
                            Pasajeros
                          </th>
                          <th style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0" }}>
                            Acción
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {viajesRealizadosPaginados.map((vr) => (
                          <tr key={vr.id} className="table-row-hover" style={{ borderBottom: "1px solid #edf3ef" }}>
                            <td style={{ padding: "12px 14px", fontWeight: 800 }}>#{vr.id}</td>
                            <td style={{ padding: "12px 14px", color: "#475569" }}>{vr.fechaRealizacion}</td>
                            <td style={{ padding: "12px 14px", fontWeight: 700, color: "#0f172a" }}>{vr.transporteTipo}</td>
                            <td style={{ padding: "12px 14px" }}>
                              <strong>{vr.partida} → {vr.destino}</strong>
                              <br />
                              <span style={{ fontSize: 12, color: "#64748b" }}>
                                Salida: {vr.horaSalida} hs · Regreso: {vr.horaVuelta} hs
                              </span>
                            </td>
                            <td style={{ padding: "12px 14px" }}>
                              <span
                                style={{
                                  padding: "4px 10px",
                                  borderRadius: 999,
                                  background: "#ecfdf5",
                                  color: "#065f46",
                                  border: "1px solid #a7f3d0",
                                  fontWeight: 800,
                                  fontSize: 12,
                                }}
                              >
                                {vr.totalPasajeros} pasajeros
                              </span>
                            </td>
                            <td style={{ padding: "12px 14px" }}>
                              <button
                                type="button"
                                onClick={() => setViajeRealizadoDetalle(vr)}
                                style={{
                                  padding: "6px 14px",
                                  borderRadius: 8,
                                  border: "1.5px solid #cbd5e1",
                                  background: "#ffffff",
                                  color: "#0f172a",
                                  fontWeight: 700,
                                  fontSize: 12,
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

                  {/* CONTROLES DE PAGINACIÓN (MOSTRANDO DE A 10) */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 12,
                      marginTop: 16,
                      paddingTop: 12,
                      borderTop: "1px solid #e2e8f0",
                    }}
                  >
                    <span style={{ fontSize: 13, color: "#64748b" }}>
                      Mostrando <strong>{inicioHistorialIdx + 1}</strong> -{" "}
                      <strong>
                        {Math.min(
                          inicioHistorialIdx + ELEMENTOS_POR_PAGINA,
                          viajesRealizadosFiltrados.length
                        )}
                      </strong>{" "}
                      de <strong>{viajesRealizadosFiltrados.length}</strong> concluidos
                    </span>

                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <button
                        type="button"
                        disabled={paginaActualHistorial <= 1}
                        onClick={() => setPaginaHistorial((p) => Math.max(1, p - 1))}
                        style={{
                          padding: "6px 12px",
                          borderRadius: 8,
                          border: "1px solid #cbd5e1",
                          background: paginaActualHistorial <= 1 ? "#f8fafc" : "#ffffff",
                          color: paginaActualHistorial <= 1 ? "#94a3b8" : "#0f172a",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: paginaActualHistorial <= 1 ? "not-allowed" : "pointer",
                        }}
                      >
                        ← Anterior
                      </button>

                      <span style={{ fontSize: 13, fontWeight: 700, color: "#334155", padding: "0 4px" }}>
                        Página {paginaActualHistorial} de {totalPaginasHistorial}
                      </span>

                      <button
                        type="button"
                        disabled={paginaActualHistorial >= totalPaginasHistorial}
                        onClick={() =>
                          setPaginaHistorial((p) => Math.min(totalPaginasHistorial, p + 1))
                        }
                        style={{
                          padding: "6px 12px",
                          borderRadius: 8,
                          border: "1px solid #cbd5e1",
                          background:
                            paginaActualHistorial >= totalPaginasHistorial
                              ? "#f8fafc"
                              : "#ffffff",
                          color:
                            paginaActualHistorial >= totalPaginasHistorial
                              ? "#94a3b8"
                              : "#0f172a",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor:
                            paginaActualHistorial >= totalPaginasHistorial
                              ? "not-allowed"
                              : "pointer",
                        }}
                      >
                        Siguiente →
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}



          {/* MÓDULO 6: CONTROL DE FLOTA & VIAJES POR VEHÍCULO */}
          {(seccionActiva === "6" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-6"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
                background: "#ffffff",
                borderRadius: 16,
                border: "1.5px solid #e2e8f0",
                padding: "24px 22px",
                boxShadow: "0 4px 18px rgba(0,0,0,0.03)",
              }}
            >
              {/* ENCABEZADO DE SECCIÓN */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 16,
                  flexWrap: "wrap",
                  marginBottom: 20,
                  paddingBottom: 16,
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <div>
                  <h2 style={{ margin: "0 0 2px", fontSize: 19, fontWeight: 800, color: "#0f172a" }}>
                    6. Control de Flota ({transportes.length} vehículos)
                  </h2>
                  <p style={{ margin: 0, fontSize: 13, color: "#64748b" }}>
                    Vehículos registrados, matrículas, viajes activos y consulta de historial.
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {(() => {
                    const cantViejosFlota = obtenerViajesPendientesViejos().length;
                    return (
                      <button
                        type="button"
                        disabled={limpiandoViajesViejos}
                        onClick={() => handleLimpiarViajesPendientesViejos()}
                        style={{
                          padding: "8px 14px",
                          borderRadius: 8,
                          border: "1.5px solid #fecaca",
                          background: "#fff5f5",
                          color: "#b91c1c",
                          fontWeight: 700,
                          fontSize: 13,
                          cursor: limpiandoViajesViejos ? "not-allowed" : "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          opacity: limpiandoViajesViejos ? 0.65 : 1,
                        }}
                        title="Elimina viajes de fechas pasadas o que quedaron pendientes de programaciones eliminadas (sin borrar viajes futuros con pasajeros confirmados)"
                      >
                        <IconTrash size={14} color="#b91c1c" />
                        <span>
                          {limpiandoViajesViejos
                            ? "Limpiando..."
                            : cantViejosFlota > 0
                              ? `Limpiar viajes viejos (${cantViejosFlota})`
                              : "Limpiar viajes viejos"}
                        </span>
                      </button>
                    );
                  })()}

                  <button
                    type="button"
                    onClick={() => {
                      const nuevoEstado = !formularioFlotaAbierto;
                      setFormularioFlotaAbierto(nuevoEstado);
                      if (!nuevoEstado) {
                        setEditandoTransporteId(null);
                        setTipoTransporteInput("");
                        setMatriculaTransporteInput("");
                        setCapacidadTransporteInput(4);
                      }
                    }}
                    style={{
                      padding: "8px 18px",
                      borderRadius: 8,
                      border: "none",
                      background: formularioFlotaAbierto ? "#64748b" : "#166534",
                      color: "#ffffff",
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
                    }}
                  >
                    <span>{formularioFlotaAbierto ? "Cancelar" : "+ Nuevo Vehículo"}</span>
                  </button>
                </div>
              </div>

              {/* FORMULARIO INLINE DE ALTA / EDICIÓN DE VEHÍCULO */}
              {(formularioFlotaAbierto || editandoTransporteId) && (
                <form
                  onSubmit={async (e) => {
                    await handleGuardarTransporte(e);
                    setFormularioFlotaAbierto(false);
                  }}
                  style={{
                    background: "#f8fbf9",
                    border: "1.5px solid #bbf7d0",
                    borderRadius: 14,
                    padding: "18px 20px",
                    marginBottom: 24,
                    boxShadow: "0 4px 12px rgba(24, 78, 44, 0.05)",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <h4 style={{ margin: 0, fontSize: 15, color: "#184e2c", fontWeight: 800 }}>
                      {editandoTransporteId ? "Modificar Vehículo" : "Nuevo Vehículo en Flota"}
                    </h4>
                    <button
                      type="button"
                      onClick={() => {
                        setFormularioFlotaAbierto(false);
                        setEditandoTransporteId(null);
                        setTipoTransporteInput("");
                        setMatriculaTransporteInput("");
                        setCapacidadTransporteInput(4);
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#64748b",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Cerrar ✕
                    </button>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label className="form-label">Modelo / Denominación del Auto</label>
                      <input
                        type="text"
                        required
                        className="form-input"
                        placeholder="Ej: Chevrolet Spin, Renault Kangoo, Trafic Mercedes"
                        value={tipoTransporteInput}
                        onChange={(e) => setTipoTransporteInput(e.target.value)}
                      />
                    </div>
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label className="form-label">Matrícula / Patente</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Ej: AB 123 CD ó AF 456 GH"
                        style={{ textTransform: "uppercase" }}
                        value={matriculaTransporteInput}
                        onChange={(e) => setMatriculaTransporteInput(e.target.value.toUpperCase())}
                      />
                    </div>
                    <div className="form-field" style={{ marginBottom: 0 }}>
                      <label className="form-label">Capacidad de Asientos Disponibles</label>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        required
                        className="form-input"
                        value={capacidadTransporteInput}
                        onChange={(e) => setCapacidadTransporteInput(Number(e.target.value))}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setFormularioFlotaAbierto(false);
                        setEditandoTransporteId(null);
                        setTipoTransporteInput("");
                        setMatriculaTransporteInput("");
                        setCapacidadTransporteInput(4);
                      }}
                      style={{
                        padding: "8px 16px",
                        borderRadius: 8,
                        border: "1px solid #cbd5e1",
                        background: "#ffffff",
                        fontSize: 13,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={guardandoFlota}
                      style={{
                        padding: "8px 22px",
                        borderRadius: 8,
                        border: "none",
                        background: "#166534",
                        color: "#ffffff",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: guardandoFlota ? "not-allowed" : "pointer",
                        boxShadow: "0 2px 6px rgba(22, 101, 52, 0.2)",
                      }}
                    >
                      {guardandoFlota
                        ? "Guardando..."
                        : editandoTransporteId
                        ? "Actualizar Vehículo"
                        : "Guardar en Flota"}
                    </button>
                  </div>
                </form>
              )}

              {/* LISTADO DE VEHÍCULOS DE LA FLOTA EN CARDS */}
              {transportes.length === 0 ? (
                <div
                  style={{
                    padding: 36,
                    textAlign: "center",
                    background: "#f8fafc",
                    border: "1.5px dashed #cbd5e1",
                    borderRadius: 14,
                    color: "#64748b",
                    fontSize: 14,
                  }}
                >
                  No hay vehículos registrados en la flota actualmente. Agrega uno con el botón superior.
                </div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                    gap: 18,
                  }}
                >
                  {transportes.map((t) => {
                    const esRemis = t.tipo.toLowerCase().includes("remis") || t.lugaresDisp <= 4;
                    const viajesActivosUnidad = viajesDiarios.filter((v) => v.transporteId === t.id);
                    const viajesHistoricosUnidad = viajesRealizados.filter(
                      (vr) => vr.transporteTipo?.toLowerCase() === t.tipo.toLowerCase() || vr.viajeDiarioId === t.id
                    );

                    return (
                      <div
                        key={t.id}
                        className="interactive-card"
                        style={{
                          background: "#ffffff",
                          border: viajesActivosUnidad.length > 0 ? "1.5px solid #86efac" : "1.5px solid #e2e8f0",
                          borderRadius: 14,
                          padding: "18px 20px",
                          boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: 16,
                          transition: "all 0.2s ease",
                        }}
                      >
                        {/* PARTE SUPERIOR: AUTO, ASIENTOS Y ACCIONES */}
                        <div>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 12 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <div
                                style={{
                                  width: 44,
                                  height: 44,
                                  borderRadius: 12,
                                  background: "#f0fdf4",
                                  border: "1px solid #bbf7d0",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  flexShrink: 0,
                                  boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                                }}
                              >
                                {esRemis ? <IconCar size={26} color="#166534" /> : <IconBus size={26} color="#166534" />}
                              </div>
                              <div>
                                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0f172a" }}>
                                  {t.tipo}
                                </h3>
                                <span style={{ fontSize: 11.5, color: "#64748b", fontWeight: 600 }}>
                                  {t.lugaresDisp} asientos disponibles
                                </span>
                              </div>
                            </div>

                            {/* ACCIONES: EDITAR Y ELIMINAR */}
                            <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditandoTransporteId(t.id);
                                  setTipoTransporteInput(t.tipo);
                                  setMatriculaTransporteInput(t.matricula || "");
                                  setCapacidadTransporteInput(t.lugaresDisp);
                                  setFormularioFlotaAbierto(true);
                                  window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                                style={{
                                  padding: "5px 10px",
                                  borderRadius: 6,
                                  border: "1px solid #cbd5e1",
                                  background: "#ffffff",
                                  color: "#334155",
                                  fontSize: 12,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                }}
                                title="Editar denominación, matrícula o capacidad"
                              >
                                <IconEdit size={12} color="#475569" />
                                <span>Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleEliminarTransporte(t.id)}
                                style={{
                                  padding: "5px 8px",
                                  borderRadius: 6,
                                  border: "1px solid #fecaca",
                                  background: "#fff5f5",
                                  color: "#dc2626",
                                  fontSize: 12,
                                  cursor: "pointer",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                                title="Eliminar vehículo de la flota"
                              >
                                <IconTrash size={13} color="#dc2626" />
                              </button>
                            </div>
                          </div>

                          {/* MATRÍCULA DESTACADA */}
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>
                              Matrícula:
                            </span>
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding: "3px 10px",
                                borderRadius: 6,
                                background: "#0f172a",
                                color: "#ffffff",
                                border: "1.5px solid #334155",
                                fontFamily: "monospace",
                                fontSize: 13,
                                fontWeight: 800,
                                letterSpacing: "1px",
                              }}
                            >
                              <span style={{ fontSize: 8.5, color: "#94a3b8", fontWeight: 700 }}>ARG</span>
                              <span>{t.matricula ? t.matricula.toUpperCase() : "SIN PATENTE"}</span>
                            </div>
                          </div>
                        </div>

                        {/* PARTE INFERIOR: CONTADOR DE VIAJES ACTIVOS Y BOTÓN DE HISTORIAL */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 12, borderTop: "1px solid #f1f5f9" }}>
                          {/* CONTADOR DE VIAJES ACTIVOS */}
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              padding: "8px 12px",
                              borderRadius: 8,
                              background: viajesActivosUnidad.length > 0 ? "#f0fdf4" : "#f8fafc",
                              border: viajesActivosUnidad.length > 0 ? "1px solid #bbf7d0" : "1px solid #e2e8f0",
                            }}
                          >
                            <span style={{ fontSize: 12.5, fontWeight: 700, color: viajesActivosUnidad.length > 0 ? "#166534" : "#64748b" }}>
                              Viajes pendientes
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                              {(() => {
                                const viejosUnidad = obtenerViajesPendientesViejos(t.id).length;
                                if (viejosUnidad === 0) return null;
                                return (
                                  <button
                                    type="button"
                                    disabled={limpiandoViajesViejos}
                                    onClick={() => handleLimpiarViajesPendientesViejos(t)}
                                    style={{
                                      padding: "2px 8px",
                                      borderRadius: 6,
                                      border: "1px solid #fecaca",
                                      background: "#fff5f5",
                                      color: "#dc2626",
                                      fontSize: 11,
                                      fontWeight: 700,
                                      cursor: limpiandoViajesViejos ? "not-allowed" : "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: 4,
                                    }}
                                    title={`Eliminar ${viejosUnidad} viaje(s) pendiente(s) viejo(s) o sin regla de ${t.tipo}`}
                                  >
                                    <IconTrash size={11} color="#dc2626" />
                                    <span>Limpiar ({viejosUnidad})</span>
                                  </button>
                                );
                              })()}
                              <span
                                style={{
                                  padding: "2px 8px",
                                  borderRadius: 999,
                                  fontSize: 12,
                                  fontWeight: 800,
                                  background: viajesActivosUnidad.length > 0 ? "#16a34a" : "#cbd5e1",
                                  color: "#ffffff",
                                }}
                              >
                                {viajesActivosUnidad.length}
                              </span>
                            </div>
                          </div>

                          {/* RESUMEN DE VIAJES DIARIOS PROGRAMADOS PARA ESTA UNIDAD */}
                          {(() => {
                            const reglasActivasUnidad = viajesRecurrentes.filter(
                              (r) => r.transporteId === t.id && r.activo
                            );
                            if (reglasActivasUnidad.length === 0) return null;
                            return (
                              <div
                                style={{
                                  padding: "7px 10px",
                                  borderRadius: 8,
                                  background: "#ecfdf5",
                                  border: "1px solid #a7f3d0",
                                  fontSize: 11.5,
                                  color: "#065f46",
                                  fontWeight: 700,
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: 3,
                                }}
                              >
                                {reglasActivasUnidad.map((regla) => (
                                  <div key={regla.id} style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                      ↻ {regla.horaSalida} hs · {regla.destino}
                                    </span>
                                    <span style={{ flexShrink: 0, color: "#15803d" }}>
                                      {formatearDiasRecurrentes(regla.diasSemana)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            );
                          })()}

                          {/* BOTÓN ESTABLECER VIAJE DIARIO */}
                          <button
                            type="button"
                            onClick={() => abrirModalViajeDiario(t)}
                            style={{
                              width: "100%",
                              padding: "9px 14px",
                              borderRadius: 8,
                              border: "1.5px solid #166534",
                              background: "#f0fdf4",
                              color: "#166534",
                              fontSize: 12.5,
                              fontWeight: 800,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              transition: "all 0.15s ease",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = "#166534";
                              e.currentTarget.style.color = "#ffffff";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = "#f0fdf4";
                              e.currentTarget.style.color = "#166534";
                            }}
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span>Establecer un viaje diario</span>
                          </button>

                          {/* BOTÓN HISTORIAL DE VIAJES */}
                          <button
                            type="button"
                            onClick={() => setVehiculoHistorialModal(t)}
                            style={{
                              width: "100%",
                              padding: "9px 14px",
                              borderRadius: 8,
                              border: "1.5px solid #cbd5e1",
                              background: "#ffffff",
                              color: "#0f172a",
                              fontSize: 12.5,
                              fontWeight: 700,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 6,
                              transition: "all 0.15s ease",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = "#166534";
                              e.currentTarget.style.color = "#166534";
                              e.currentTarget.style.background = "#f0fdf4";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = "#cbd5e1";
                              e.currentTarget.style.color = "#0f172a";
                              e.currentTarget.style.background = "#ffffff";
                            }}
                          >
                            <span>🕒</span>
                            <span>Historial de viajes ({viajesHistoricosUnidad.length})</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}



          {/* MÓDULO 8: GESTIÓN DE DIRECCIONES RÁPIDAS Y DESTINOS FRECUENTES DESDE GOOGLE MAPS */}
          {(seccionActiva === "8" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-8"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
                background: "#ffffff",
                borderRadius: 16,
                border: "1.5px solid #e2e8f0",
                padding: "24px",
                boxShadow: "0 2px 12px rgba(0,0,0,0.04)",
              }}
            >
              {/* CABECERA DE MÓDULO 8 */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 16,
                  flexWrap: "wrap",
                  marginBottom: 20,
                  paddingBottom: 16,
                  borderBottom: "1.5px solid #f1f5f9",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        padding: "2px 8px",
                        borderRadius: 6,
                        background: "#f0fdf4",
                        color: "#166534",
                        border: "1px solid #bbf7d0",
                      }}
                    >
                      MÓDULO 08
                    </span>
                    <span style={{ fontSize: 12, color: "#64748b" }}>
                      {direccionesRapidas.length} destinos guardados
                    </span>
                  </div>
                  <h2 style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 800, color: "#0f172a" }}>
                    Direcciones Rápidas & Hospitales desde Google Maps
                  </h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "#64748b" }}>
                    Guardá cualquier centro médico, sanatorio o punto frecuente pegando su link de Google Maps. Aparecerán al instante al programar viajes y calcularán el recorrido por calles.
                  </p>
                </div>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={handleRestaurarDireccionesSugeridas}
                    className="btn-alive-outline"
                    style={{
                      padding: "9px 15px",
                      fontSize: 12.5,
                      fontWeight: 700,
                    }}
                    title="Restablecer la lista inicial sugerida de centros de salud"
                  >
                    <span>↺ Restaurar Sugerencias</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInputMapsUrlRapida("");
                      setNombreDireccionRapida("");
                      setDetalleDireccionRapida("");
                      setLatDireccionRapida(null);
                      setLngDireccionRapida(null);
                      setErrorDireccionRapida(null);
                      setModalNuevaDireccionRapida(true);
                    }}
                    className="btn-alive-primary"
                    style={{
                      padding: "10px 18px",
                      fontSize: 13,
                      fontWeight: 800,
                      gap: 8,
                      background: "#166534",
                      borderColor: "#166534",
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <span>+ Guardar Dirección con Link de Maps</span>
                  </button>
                </div>
              </div>

              {/* BUSCADOR DE DESTINOS GUARDADOS */}
              <div style={{ marginBottom: 20, maxWidth: 440 }}>
                <input
                  type="text"
                  value={filtroBusquedaRapida}
                  onChange={(e) => setFiltroBusquedaRapida(e.target.value)}
                  placeholder="🔍 Filtrar por nombre, dirección o categoría..."
                  style={{
                    width: "100%",
                    padding: "9px 14px",
                    borderRadius: 10,
                    border: "1.5px solid #cbd5e1",
                    fontSize: 13,
                    outline: "none",
                    background: "#f8fafc",
                  }}
                />
              </div>

              {/* GRILLA DE TARJETAS DE DIRECCIONES RÁPIDAS */}
              {(() => {
                const q = filtroBusquedaRapida.trim().toLowerCase();
                const filtradas = direccionesRapidas.filter((dr) => {
                  if (!q) return true;
                  return (
                    dr.nombre.toLowerCase().includes(q) ||
                    (dr.direccion && dr.direccion.toLowerCase().includes(q)) ||
                    (dr.categoria && dr.categoria.toLowerCase().includes(q))
                  );
                });

                if (filtradas.length === 0) {
                  return (
                    <div
                      style={{
                        padding: "36px 20px",
                        textAlign: "center",
                        borderRadius: 14,
                        background: "#f8fafc",
                        border: "1.5px dashed #cbd5e1",
                        color: "#64748b",
                      }}
                    >
                      <div style={{ fontSize: 26, marginBottom: 8 }}>📍</div>
                      <strong style={{ fontSize: 14, color: "#334155", display: "block" }}>
                        No se encontraron direcciones rápidas
                      </strong>
                      <span style={{ fontSize: 12.5, color: "#64748b" }}>
                        Hacé clic en &quot;+ Guardar Dirección con Link de Maps&quot; para agregar un hospital o destino.
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                      gap: 16,
                    }}
                  >
                    {filtradas.map((dr) => (
                      <div
                        key={dr.id}
                        className="card-alive"
                        style={{
                          background: "#ffffff",
                          borderRadius: 14,
                          border: "1.5px solid #e2e8f0",
                          padding: "16px 18px",
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: 12,
                          boxShadow: "0 2px 8px rgba(0,0,0,0.03)",
                          transition: "all 0.18s ease",
                        }}
                      >
                        <div>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 8,
                              marginBottom: 8,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 800,
                                padding: "2px 8px",
                                borderRadius: 6,
                                background: "#e0f2fe",
                                color: "#0369a1",
                              }}
                            >
                              {dr.categoria || "Destino de Salud"}
                            </span>
                            <span style={{ fontSize: 11, color: "#94a3b8" }}>#{dr.id}</span>
                          </div>

                          <h3 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 800, color: "#0f172a" }}>
                            {dr.nombre}
                          </h3>

                          {dr.direccion && (
                            <p style={{ margin: "0 0 8px", fontSize: 12, color: "#475569", lineHeight: 1.4 }}>
                              {dr.direccion}
                            </p>
                          )}

                          <div
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              background: "#f8fafc",
                              border: "1px solid #f1f5f9",
                              fontSize: 11,
                              color: "#64748b",
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <span>📍 Coordenadas:</span>
                            <strong style={{ color: "#0f172a" }}>
                              {dr.lat.toFixed(4)}, {dr.lng.toFixed(4)}
                            </strong>
                          </div>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 8,
                            paddingTop: 12,
                            borderTop: "1px solid #f1f5f9",
                          }}
                        >
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              onClick={() => {
                                setDestino(dr.nombre);
                                setDestinoCoord({ lat: dr.lat, lng: dr.lng });
                                setSeccionActiva("1");
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }}
                              className="btn-alive-primary"
                              style={{
                                padding: "6px 12px",
                                fontSize: 11.5,
                                fontWeight: 800,
                                background: "#166534",
                                borderColor: "#166534",
                              }}
                              title="Usar como destino para crear un nuevo viaje en Módulo 1"
                            >
                              Crear Viaje Aquí
                            </button>

                            <a
                              href={dr.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-alive-outline"
                              style={{
                                padding: "6px 10px",
                                fontSize: 11.5,
                                textDecoration: "none",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                              }}
                              title="Abrir destino en Google Maps"
                            >
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                                <path
                                  d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
                                  fill="#ea4335"
                                />
                                <circle cx="12" cy="9" r="3" fill="#ffffff" />
                              </svg>
                              <span>Maps ↗</span>
                            </a>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleEliminarDireccionRapida(dr.id)}
                            style={{
                              padding: "6px 9px",
                              borderRadius: 6,
                              border: "1px solid #fecaca",
                              background: "#fef2f2",
                              color: "#dc2626",
                              fontSize: 12,
                              cursor: "pointer",
                            }}
                            title="Eliminar dirección rápida"
                          >
                            <IconTrash size={14} color="#dc2626" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </section>
          )}

          {/* MÓDULO 9: HOJA DE RUTA Y MAPA DE RECORRIDOS (OPTIMIZACIÓN DE RUTA DESDE CEZ) */}
          {(seccionActiva === "9" || seccionActiva === "todas") && (
            <section
              id="modulo-seccion-9"
              className="section-fade"
              style={{
                width: "100%",
                maxWidth: "100%",
                boxSizing: "border-box",
                transform: "none",
                margin: "0",
              }}
            >
              <ModuloHojaDeRuta
                viajesDiarios={viajesDiarios}
                ordenes={ordenes}
                transportes={transportes}
                viajeSeleccionadoIdInicial={viajeHojaDeRutaId}
                onGuardarOrden={handleReordenarParadas}
                onActualizarCoordenadas={handleActualizarCoordenadasOrden}
              />
            </section>
          )}




              </div>
            </div>
          </div>
      )}

      {/* INDICADOR FLOTANTE DE ACCIÓN EN PROCESO */}
      {(procesandoAceptacionId !== null || procesandoReubicarId !== null) && (
        <div
          style={{
            position: "fixed",
            bottom: 24,
            right: 24,
            zIndex: 99999,
            background: "#0f172a",
            color: "#ffffff",
            padding: "14px 22px",
            borderRadius: 14,
            boxShadow: "0 10px 35px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.1)",
            display: "flex",
            alignItems: "center",
            gap: 14,
            animation: "floatIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div
            style={{
              width: 22,
              height: 22,
              border: "3px solid #d4e137",
              borderRightColor: "transparent",
              borderRadius: "50%",
              animation: "spinSlow 0.7s linear infinite",
              flexShrink: 0,
            }}
          />
          <div>
            <div style={{ fontWeight: 800, fontSize: 13, color: "#ffffff", display: "flex", alignItems: "center", gap: 6 }}>
              <span>En proceso...</span>
              <span style={{ fontSize: 11, background: "#166534", color: "#d4e137", padding: "1px 7px", borderRadius: 999 }}>
                Solicitud #{procesandoAceptacionId || procesandoReubicarId}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 2 }}>
              Confirmando cupos en el vehículo y despachando notificación formal por Gmail.
            </div>
          </div>
        </div>
      )}
          </>
        )}
        </>
        )}
    </main>
  );
}
