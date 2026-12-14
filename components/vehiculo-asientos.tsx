"use client";

import React, { useId } from "react";

interface VehiculoAsientosProps {
  tipo: string;
  lugaresDisp: number;
  ocupados: number;
}

export default function VehiculoAsientos({
  tipo,
  lugaresDisp,
  ocupados,
}: VehiculoAsientosProps) {
  const uid = useId().replace(/:/g, "");
  const esRemis = tipo.toLowerCase().includes("remis") || lugaresDisp <= 4;
  const total = Math.max(1, lugaresDisp);
  const libres = Math.max(0, total - ocupados);

  const estaCompleto = libres === 0;
  const esRojo = libres <= 1; // Rojo cuando queda 1 asiento (o 0 completo)
  const esAmarillo = libres === 2; // Amarillo cuando queden 2 asientos
  const esVerde = libres >= 3; // Verde cuando queden 3 o más

  // Colores dinámicos del auto: Rojo (1 o 0), Amarillo (2), Verde (3+)
  const colorPrimario = esRojo
    ? "#dc2626"
    : esAmarillo
      ? "#eab308"
      : "#238b45";
  const colorSecundario = esRojo
    ? "#991b1b"
    : esAmarillo
      ? "#b45309"
      : "#144927";
  const colorBordeAuto = esRojo
    ? "#7f1d1d"
    : esAmarillo
      ? "#78350f"
      : "#123f22";
  const colorFranja = esRojo
    ? "#fecaca"
    : esAmarillo
      ? "#fef08a"
      : "#d4e137";
  const colorCentroRueda = esRojo
    ? "#991b1b"
    : esAmarillo
      ? "#b45309"
      : "#184e2c";

  const bgContenedor = esRojo
    ? "linear-gradient(180deg, #fff1f2 0%, #fee2e2 100%)"
    : esAmarillo
      ? "linear-gradient(180deg, #fefce8 0%, #fef3c7 100%)"
      : "linear-gradient(180deg, #f6faf7 0%, #edf5f0 100%)";

  const borderContenedor = esRojo
    ? "1.5px solid #ef4444"
    : esAmarillo
      ? "1.5px solid #eab308"
      : "1px solid #d5e5da";

  return (
    <div
      style={{
        background: bgContenedor,
        border: borderContenedor,
        borderRadius: 16,
        padding: "14px 14px 16px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
        opacity: estaCompleto ? 0.86 : 1,
        filter: estaCompleto ? "saturate(0.9)" : "none",
        transition: "all 0.25s ease",
      }}
    >
      {esRemis ? (
        /* Auto Sedán Normal y Clásico: Proporciones armónicas y limpias */
        <svg viewBox="0 0 290 110" width="100%" height="88" aria-label="Ilustración Remis">
          <defs>
            <linearGradient id={`remisBody-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={colorPrimario} />
              <stop offset="100%" stopColor={colorSecundario} />
            </linearGradient>
            <linearGradient id={`glassGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={estaCompleto ? "#fee2e2" : "#e0f7fa"} />
              <stop offset="100%" stopColor={estaCompleto ? "#fca5a5" : "#a7f3d0"} />
            </linearGradient>
          </defs>

          {/* Sombra suave */}
          <ellipse cx="145" cy="94" rx="122" ry="6" fill="rgba(22, 48, 32, 0.16)" />

          {/* Carrocería Sedán Normal: Baúl equilibrado a la izquierda, techo curvo, capó largo y proporcionado a la derecha */}
          <path
            d="M 28 78
               L 28 62
               C 28 54, 34 50, 46 50
               L 78 50
               C 92 34, 108 22, 130 22
               L 180 22
               C 198 22, 212 34, 224 50
               L 256 50
               C 266 52, 272 58, 272 66
               C 272 72, 268 78, 260 78
               L 238 78
               A 24 24 0 0 0 190 78
               L 96 78
               A 24 24 0 0 0 48 78
               L 34 78
               C 30 78, 28 75, 28 78 Z"
            fill={`url(#remisBody-${uid})`}
            stroke={colorBordeAuto}
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Moldura de cintura cromada fluida */}
          <path
            d="M 32 58 Q 145 56 268 59"
            stroke={colorFranja}
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Ventanillas normales */}
          {/* Ventanilla trasera */}
          <path
            d="M 88 47 L 122 27 L 146 27 L 146 47 Z"
            fill={`url(#glassGrad-${uid})`}
          />
          {/* Ventanilla delantera */}
          <path
            d="M 152 27 L 176 27 C 190 27, 202 36, 212 47 L 152 47 Z"
            fill={`url(#glassGrad-${uid})`}
          />

          {/* Pilar B divisorio */}
          <line x1="149" y1="25" x2="149" y2="48" stroke={colorBordeAuto} strokeWidth="3" />

          {/* Espejo retrovisor */}
          <rect x="206" y="42" width="8" height="6" rx="2.5" fill={colorFranja} />

          {/* Manijas de puertas */}
          <rect x="120" y="52" width="12" height="3" rx="1.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.5" />
          <rect x="162" y="52" width="12" height="3" rx="1.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.5" />

          {/* Óptica delantera (adelante/derecha): Faro ámbar clásico */}
          <path d="M 256 54 C 266 56, 270 60, 270 65 L 254 65 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.8" />

          {/* Óptica trasera (atrás/izquierda): Faro rojo clásico */}
          <path d="M 28 54 C 34 54, 38 56, 38 64 L 28 64 Z" fill="#ef4444" stroke="#991b1b" strokeWidth="0.8" />

          {/* Ruedas estándar alineadas idénticas a la van */}
          {/* Rueda Trasera */}
          <circle cx="72" cy="78" r="18" fill="#1e293b" />
          <circle cx="72" cy="78" r="11.5" fill="#e2e8f0" />
          <circle cx="72" cy="78" r="5" fill={colorCentroRueda} />

          {/* Rueda Delantera */}
          <circle cx="214" cy="78" r="18" fill="#1e293b" />
          <circle cx="214" cy="78" r="11.5" fill="#e2e8f0" />
          <circle cx="214" cy="78" r="5" fill={colorCentroRueda} />
        </svg>
      ) : (
        /* Silueta 2D aerodinámica de una Trafic / Minibús moderno */
        <svg viewBox="0 0 290 112" width="100%" height="90" aria-label="Ilustración Trafic">
          <defs>
            <linearGradient id={`traficBody-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={colorPrimario} />
              <stop offset="100%" stopColor={colorSecundario} />
            </linearGradient>
            <linearGradient id={`vanGlass-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={estaCompleto ? "#fee2e2" : "#e0f7fa"} />
              <stop offset="100%" stopColor={estaCompleto ? "#fca5a5" : "#a7f3d0"} />
            </linearGradient>
          </defs>

          {/* Sombra sobre el asfalto */}
          <ellipse cx="145" cy="98" rx="124" ry="6.5" fill="rgba(22, 48, 32, 0.16)" />

          {/* Carrocería curva tipo Sprinter / Renault Master moderna */}
          <path
            d="M 18 72
               L 18 32
               C 18 20, 27 14, 44 14
               L 184 14
               C 206 14, 222 22, 236 39
               L 254 52
               C 266 56, 272 63, 272 74
               C 272 80, 268 83, 260 83
               L 242 83
               A 24 24 0 0 0 194 83
               L 96 83
               A 24 24 0 0 0 48 83
               L 28 83
               C 21 83, 18 79, 18 72 Z"
            fill={`url(#traficBody-${uid})`}
            stroke={colorBordeAuto}
            strokeWidth="2"
          />

          {/* Franja curva */}
          <path
            d="M 20 62 Q 145 58 268 65"
            stroke={colorFranja}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Ventanillas panorámicas redondeadas */}
          <rect x="30" y="23" width="44" height="27" rx="7" fill={`url(#vanGlass-${uid})`} />
          <rect x="80" y="23" width="44" height="27" rx="7" fill={`url(#vanGlass-${uid})`} />
          <rect x="130" y="23" width="44" height="27" rx="7" fill={`url(#vanGlass-${uid})`} />

          {/* Ventanilla cabina + parabrisas inclinado */}
          <path
            d="M 180 23 L 196 23 C 211 23, 223 31, 233 45 L 233 50 L 180 50 Z"
            fill={`url(#vanGlass-${uid})`}
          />

          {/* Espejo retrovisor y faro delantero */}
          <rect x="224" y="42" width="8" height="10" rx="3" fill={colorFranja} />
          <path d="M 259 58 C 267 60, 270 64, 270 70 L 257 70 Z" fill="#fef08a" />
          <rect x="18" y="52" width="5" height="14" rx="2" fill="#f87171" />

          {/* Rueda Trasera */}
          <circle cx="72" cy="83" r="18" fill="#1e293b" />
          <circle cx="72" cy="83" r="11.5" fill="#e2e8f0" />
          <circle cx="72" cy="83" r="5" fill={colorCentroRueda} />

          {/* Rueda Delantera */}
          <circle cx="218" cy="83" r="18" fill="#1e293b" />
          <circle cx="218" cy="83" r="11.5" fill="#e2e8f0" />
          <circle cx="218" cy="83" r="5" fill={colorCentroRueda} />
        </svg>
      )}

      {/* Indicador de cantidad de asientos disponibles con alerta Roja (1 o 0), Amarilla (2) o Verde (3+) */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          padding: "6px 14px",
          borderRadius: 999,
          background: esRojo
            ? "#dc2626"
            : esAmarillo
              ? "#facc15"
              : "#184e2c",
          color: esRojo
            ? "#ffffff"
            : esAmarillo
              ? "#713f12"
              : "#d4e137",
          border: esAmarillo ? "1px solid #ca8a04" : "none",
          fontWeight: 800,
          fontSize: 12,
          textAlign: "center",
        }}
      >
        {libres === 0 ? (
          <span>VEHÍCULO COMPLETO · 0 disponibles (de {total})</span>
        ) : libres === 1 ? (
          <span>¡ÚLTIMO LUGAR! · 1 disponible (de {total})</span>
        ) : libres === 2 ? (
          <span>ÚLTIMOS 2 LUGARES · 2 disponibles (de {total})</span>
        ) : (
          <span>
            {libres} asientos disponibles (de {total})
          </span>
        )}
      </div>
    </div>
  );
}
